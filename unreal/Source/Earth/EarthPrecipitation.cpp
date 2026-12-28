#include "EarthPrecipitation.h"
#include "Camera/PlayerCameraManager.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "EarthGameMode.h"
#include "EarthWeather.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "Materials/MaterialInstanceDynamic.h"

// The drops form a pattern that repeats every Cell. Only the whole pattern moves, so thousands of drops cost one move a frame.
static const FVector RainCell(1000, 1000, 2400), RainReach(1000, 1000, 800);

AEarthPrecipitation::AEarthPrecipitation()
{
	PrimaryActorTick.bCanEverTick = true;
	RootComponent = CreateDefaultSubobject<USceneComponent>("Root");
	RootComponent->SetMobility(EComponentMobility::Movable);
}

void AEarthPrecipitation::Fill(bool bSnow, const FVector& Fall)
{
	if (!Sheets.Num())
	{
		UStaticMesh* Cube = LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Cube.Cube"));
		UMaterialInterface* Plain = LoadObject<UMaterialInterface>(nullptr, TEXT("/Game/Materials/M_Rain.M_Rain"), nullptr, LOAD_NoWarn | LOAD_Quiet);
		if (!Plain) Plain = LoadObject<UMaterialInterface>(nullptr, TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
		if (Plain) Look = UMaterialInstanceDynamic::Create(Plain, this);
		for (int32 I = 0; I < 3; ++I)
		{
			UInstancedStaticMeshComponent* C = NewObject<UInstancedStaticMeshComponent>(this);
			C->SetupAttachment(RootComponent);
			C->SetMobility(EComponentMobility::Movable);
			C->SetStaticMesh(Cube);
			if (Look) C->SetMaterial(0, Look);
			C->SetCollisionEnabled(ECollisionEnabled::NoCollision);
			C->SetCastShadow(false);
			C->bAffectDistanceFieldLighting = false;
			C->bAffectDynamicIndirectLighting = false;
			C->RegisterComponent();
			AddInstanceComponent(C);
			Sheets.Add(C);
		}
	}
	if (Look)
	{
		Look->SetVectorParameterValue(TEXT("Color"), bSnow ? FLinearColor(.95f, .96f, .98f) : FLinearColor(.85f, .9f, .95f));
		Look->SetScalarParameterValue(TEXT("Opacity"), bSnow ? .95f : .5f);
	}
	const FQuat Lean = FRotationMatrix::MakeFromZ(-Fall.GetSafeNormal()).ToQuat();
	for (UInstancedStaticMeshComponent* C : Sheets)
	{
		C->ClearInstances();
		TArray<FTransform> All;
		for (int32 N = 0; N < (bSnow ? 900 : 700); ++N)
		{
			const FVector P(FMath::FRand() * RainCell.X, FMath::FRand() * RainCell.Y, FMath::FRand() * RainCell.Z);
			const float S = .7f + FMath::FRand() * .7f;
			const FTransform T(bSnow ? FQuat(FRotator(FMath::FRand() * 90, FMath::FRand() * 90, 0)) : Lean, FVector::ZeroVector, bSnow ? FVector(.022f * S) : FVector(.006f, .006f, .55f * S));
			// Every copy that can come within reach of the camera while the pattern moves by up to one cell.
			for (double X = P.X - RainCell.X * 2; X < RainReach.X; X += RainCell.X) for (double Y = P.Y - RainCell.Y * 2; Y < RainReach.Y; Y += RainCell.Y) for (double Z = P.Z - RainCell.Z * 2; Z < RainReach.Z; Z += RainCell.Z)
				if (Z > -RainReach.Z - RainCell.Z) { FTransform Q = T; Q.SetLocation(FVector(X, Y, Z)); All.Add(Q); }
		}
		C->AddInstances(All, false);
	}
}

void AEarthPrecipitation::Tick(float Seconds)
{
	Super::Tick(Seconds);
	const AEarthGameMode* G = GetWorld()->GetAuthGameMode<AEarthGameMode>();
	const APlayerController* PC = GetWorld()->GetFirstPlayerController();
	if (!G || !G->Weather || !PC || !PC->PlayerCameraManager) return;
	const AEarthWeather& W = *G->Weather;
	const FVector Eye = PC->PlayerCameraManager->GetCameraLocation();
	const bool bSnow = W.Snow > 0;
	const float Heavy = FMath::Max(W.Rain, W.Snow);
	if (Heavy > 0 && (Scan -= Seconds) < 0)
	{
		Scan = .3f;
		FHitResult H;
		bRoof = GetWorld()->LineTraceSingleByObjectType(H, Eye + FVector(0, 0, 50), Eye + FVector(0, 0, 3000), FCollisionObjectQueryParams(ECC_WorldStatic));
	}
	const int32 Want = Heavy <= 0 || bRoof ? 0 : Heavy > .7f ? 3 : Heavy > .3f ? 2 : 1;
	if (Want)
	{
		const float From = FMath::DegreesToRadians(W.WindFrom), Blow = W.WindKmh / 3.6f * (bSnow ? .55f : .6f) * 100.f;
		const FVector Fall(-FMath::Sin(From) * Blow, FMath::Cos(From) * Blow, bSnow ? -170.f : -1250.f);
		if (!Sheets.Num() || bSnow != bWasSnow || !Fall.Equals(Falls, 60.f)) { Fill(bSnow, Fall); Falls = Fall; bWasSnow = bSnow; Shown = -1; }
		Clock += Seconds;
	}
	for (int32 I = 0; I < Sheets.Num(); ++I)
	{
		if (Shown != Want) Sheets[I]->SetVisibility(I < Want);
		if (I >= Want) continue;
		const float Pace = 1.f + I * .13f, Sway = bSnow ? 32.f : 0.f;
		const FVector P = Falls * (Clock * Pace) + FVector(FMath::Sin(Clock * 1.3f + I * 2) * Sway, FMath::Cos(Clock * 1.1f + I * 2) * Sway, 0) - Eye;
		auto Wrap = [](double V, double Cell) { const double R = FMath::Fmod(V, Cell); return R < 0 ? R + Cell : R; };
		Sheets[I]->SetWorldLocation(Eye + FVector(Wrap(P.X, RainCell.X), Wrap(P.Y, RainCell.Y), Wrap(P.Z, RainCell.Z)));
	}
	if (Sheets.Num()) Shown = Want;
}
