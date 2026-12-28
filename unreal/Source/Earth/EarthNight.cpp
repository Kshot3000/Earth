#include "EarthNight.h"
#include "Components/SpotLightComponent.h"
#include "EarthCity.h"
#include "EarthGameMode.h"
#include "EarthTile.h"
#include "EarthWeather.h"
#include "Engine/World.h"
#include "GameFramework/Pawn.h"
#include "GameFramework/PlayerController.h"

static constexpr int32 MaxLights = 28;

AEarthNight::AEarthNight()
{
	PrimaryActorTick.bCanEverTick = true;
	RootComponent = CreateDefaultSubobject<USceneComponent>("Root");
	RootComponent->SetMobility(EComponentMobility::Movable);
}

void AEarthNight::BeginPlay()
{
	Super::BeginPlay();
	for (int32 I = 0; I < MaxLights; ++I)
	{
		USpotLightComponent* L = NewObject<USpotLightComponent>(this);
		L->SetupAttachment(RootComponent);
		L->SetMobility(EComponentMobility::Movable);
		L->SetIntensityUnits(ELightUnits::Lumens);
		L->SetIntensity(0);
		L->SetLightColor(FLinearColor(1.f, .74f, .45f));
		L->SetAttenuationRadius(2600.f);
		L->SetInnerConeAngle(30.f);
		L->SetOuterConeAngle(72.f);
		L->SetCastShadows(false);
		L->SetVisibility(false);
		L->RegisterComponent();
		AddInstanceComponent(L);
		L->SetWorldRotation(FRotator(-90, 0, 0));
		Lights.Add(L);
		Holds.Add(INDEX_NONE);
	}
}

void AEarthNight::Tick(float Seconds)
{
	Super::Tick(Seconds);
	if ((Scan -= Seconds) > 0) return;
	Scan = .4f;
	const AEarthGameMode* G = GetWorld()->GetAuthGameMode<AEarthGameMode>();
	const APlayerController* PC = GetWorld()->GetFirstPlayerController();
	const APawn* Me = PC ? PC->GetPawn() : nullptr;
	if (!G || !G->Weather || !Me) return;
	const float Dark = G->Weather->Night;
	if (Dark < .3f) { for (USpotLightComponent* L : Lights) L->SetVisibility(false); return; }

	if (G->City && G->City->Changes != Followed)
	{
		Followed = G->City->Changes;
		Lamps.Reset();
		// The arm of the modelled lamp reaches 2.35 m towards +Y, the head hangs at 8.6 m.
		G->City->EachTile([this](const AEarthTile& T) { for (const FTransform& L : T.Info().Lamps) Lamps.Add(L.TransformPosition(FVector(0, 235, 855))); });
		for (int32& H : Holds) H = INDEX_NONE;
	}

	// The lamps closest to a point a little ahead of the player.
	const FVector2D At = FVector2D(Me->GetActorLocation() + PC->GetControlRotation().Vector() * 2500.f);
	TArray<TPair<double, int32>> Near;
	for (int32 I = 0; I < Lamps.Num(); ++I) { const double D = FVector2D::Distance(FVector2D(Lamps[I]), At); if (D < 16000) Near.Add(TPair<double, int32>(D, I)); }
	Near.Sort([](const TPair<double, int32>& A, const TPair<double, int32>& B) { return A.Key < B.Key; });
	if (Near.Num() > Lights.Num()) Near.SetNum(Lights.Num());
	TSet<int32> Wanted;
	for (const auto& N : Near) Wanted.Add(N.Value);
	// Lights that already stand at a wanted lamp stay there; the others move.
	for (int32& H : Holds) if (!Wanted.Remove(H)) H = INDEX_NONE;
	for (int32 I = 0; I < Lights.Num(); ++I)
	{
		if (Holds[I] == INDEX_NONE && Wanted.Num())
		{
			auto First = Wanted.CreateIterator();
			Holds[I] = *First;
			First.RemoveCurrent();
			Lights[I]->SetWorldLocation(Lamps[Holds[I]]);
		}
		Lights[I]->SetVisibility(Holds[I] != INDEX_NONE);
		Lights[I]->SetIntensity(2600.f * Dark);
	}
}
