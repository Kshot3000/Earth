#include "EarthPlane.h"
#include "Camera/CameraComponent.h"
#include "EarthCity.h"
#include "EarthControls.h"
#include "EarthGameMode.h"
#include "EarthPlayer.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/SpringArmComponent.h"

AEarthPlane::AEarthPlane()
{
	PrimaryActorTick.bCanEverTick = true;
	AutoPossessAI = EAutoPossessAI::Disabled;
	bUseControllerRotationYaw = false;
	RootComponent = CreateDefaultSubobject<USceneComponent>("Root");
	RootComponent->SetMobility(EComponentMobility::Movable);
	Arm = CreateDefaultSubobject<USpringArmComponent>("Arm");
	Arm->SetupAttachment(RootComponent);
	Arm->SetUsingAbsoluteRotation(true);
	Arm->SetRelativeLocation(FVector(0, 0, 260));
	Arm->TargetArmLength = 1350.f;
	Arm->bUsePawnControlRotation = true;
	Camera = CreateDefaultSubobject<UCameraComponent>("Camera");
	Camera->SetupAttachment(Arm, USpringArmComponent::SocketName);
	Camera->SetFieldOfView(80.f);
}

AEarthPlane* AEarthPlane::Make(UWorld* World, const FString& Model, const FVector& Where, float Yaw, float Paint)
{
	FActorSpawnParameters P;
	P.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	AEarthPlane* A = World->SpawnActor<AEarthPlane>(Where, FRotator(0, Yaw, 0), P);
	if (!A) return nullptr;
	A->Parts = FEarthParts::Build(A, A->RootComponent, Model, Paint);
	A->Heading = FMath::DegreesToRadians(Yaw);
	A->Arm->SetComponentTickEnabled(false);
	return A;
}

FString AEarthPlane::Note() const
{
	if (NoteFor > 0) return Said;
	return bStall ? TEXT("Too slow: nose down and more power") : FString();
}

/** Nobody gets hurt: after a bump the plane is simply up in the air again. */
void AEarthPlane::Again(const FString& Why)
{
	const AEarthGameMode* G = GetWorld()->GetAuthGameMode<AEarthGameMode>();
	FVector P = GetActorLocation();
	const float Ground = G && G->City ? FMath::Max(G->City->GroundAt(FVector2D(P)), G->City->WaterLevel) : P.Z;
	P.Z = Ground + 16000.f;
	SetActorLocation(P);
	Speed = 48; Pitch = .05f; Roll = 0; Throttle = .75f; bInAir = true;
	Said = Why; NoteFor = 5;
}

void AEarthPlane::Tick(float Seconds)
{
	Super::Tick(Seconds);
	Seconds = FMath::Min(Seconds, .05f);
	NoteFor -= Seconds;
	Spin = FMath::Fmod(Spin + Seconds * (8.f + Throttle * 70.f), 2.f * PI);
	if (USceneComponent* Prop = Parts.Find(TEXT("prop"))) Prop->SetRelativeRotation(FQuat(FVector(0, 1, 0), Spin));
	if (bTraffic) { SetActorLocation(GetActorLocation() + GetActorForwardVector() * Speed * Seconds * 100.f); return; }
	APlayerController* PC = Cast<APlayerController>(GetController());
	if (!PC) return;
	const FEarthControls C = FEarthControls::Read(PC, Seconds);
	if (!Arm->IsComponentTickEnabled()) Arm->SetComponentTickEnabled(true);
	Fly(C, Seconds);
	Look(C, Seconds);
	if (Pilot && GetWorld()->GetTimeSeconds() > Boarded + .3f && (C.bPlane || (C.bUse && !bInAir && Speed < 3.f))) Pilot->LeavePlane(this);
}

void AEarthPlane::Fly(const FEarthControls& C, float Dt)
{
	const AEarthGameMode* G = GetWorld()->GetAuthGameMode<AEarthGameMode>();
	if (!G || !G->City) return;
	const AEarthCity* Town = G->City;
	const bool bOn = !bInAir;
	if (C.Forward > .05f || C.bRun) Throttle = FMath::Min(1.f, Throttle + Dt * .5f);
	if (C.bBrake) Throttle = FMath::Max(0.f, Throttle - Dt * .7f);
	if (bOn && C.Forward < -.05f && Speed < 20.f) Throttle = FMath::Max(0.f, Throttle - Dt * .7f);

	// On the ground W is power. In the air W and S push and pull like a stick, and A and D bank.
	const float Pull = bOn ? FMath::Max(0.f, -C.Forward) : -C.Forward, Hold = FMath::Clamp(Speed / 34.f, 0.f, 1.15f);
	if (bOn)
	{
		Pitch = FMath::Lerp(Pitch, Pull > .05f && Speed > 23.f ? .16f : 0.f, FMath::Min(1.f, Dt * 2.5f));
		Roll = FMath::Lerp(Roll, 0.f, FMath::Min(1.f, Dt * 6.f));
		Heading += C.Right * Dt * FMath::Clamp(Speed / 6.f, 0.f, 1.f) * .75f / (1.f + Speed * .05f);
	}
	else
	{
		Pitch = FMath::Clamp(Pitch + Pull * Dt * .75f * Hold, -.9f, .75f);
		if (FMath::Abs(C.Forward) < .05f) Pitch = FMath::Lerp(Pitch, .02f, Dt * .35f);
		Roll = FMath::Clamp(Roll + C.Right * Dt * 1.9f * Hold, -1.15f, 1.15f);
		if (FMath::Abs(C.Right) < .05f) Roll = FMath::Lerp(Roll, 0.f, Dt * .9f);
		Heading += 9.8f * FMath::Tan(Roll) / FMath::Max(24.f, Speed) * Dt * .9f;
	}
	const float Drag = bOn ? (C.bBrake ? 5.f : .15f) * FMath::Min(1.f, Speed) : FMath::Sin(Pitch) * 7.5f + FMath::Abs(FMath::Sin(Roll)) * .8f;
	Speed = FMath::Max(bOn ? 0.f : 12.f, Speed + (Throttle * 7.2f - .0021f * Speed * Speed - Drag) * Dt);

	const float Lost = Speed < 24.f ? (24.f - Speed) / 24.f : 0.f;
	float Climb = FMath::Sin(Pitch) * Speed;
	if (!bOn || Pitch > .05f) Climb -= Lost * 16.f;
	if (bOn && Speed < 25.f) Climb = 0;
	bStall = !bOn && Lost > .08f;
	if (bStall) Pitch = FMath::Lerp(Pitch, -.3f, FMath::Min(1.f, Dt * Lost * 3.f));

	const FVector From = GetActorLocation(), Way(FMath::Cos(Heading), FMath::Sin(Heading), 0);
	FVector To = From + (Way * FMath::Cos(Pitch) * Speed + FVector(0, 0, Climb)) * Dt * 100.f;
	TArray<FHitResult> Hits;
	const FVector Up(0, 0, 190);
	GetWorld()->SweepMultiByObjectType(Hits, From + Up, To + Up, FQuat::Identity, FCollisionObjectQueryParams(ECC_WorldStatic), FCollisionShape::MakeSphere(150.f), FCollisionQueryParams(SCENE_QUERY_STAT(EarthFly), false, this));
	for (const FHitResult& H : Hits) if (!H.bStartPenetrating && H.GetComponent() && !H.GetComponent()->ComponentHasTag(TEXT("Ground"))) { Again(TEXT("That was close. You are back in the air, nice and level.")); return; }

	const float Land = Town->GroundAt(FVector2D(To)), Floor = FMath::Max(Land, Town->WaterLevel);
	if (To.Z < Floor)
	{
		if (Land < Town->WaterLevel - 30.f) { Again(TEXT("This plane has no floats. Back up you go.")); return; }
		if (bInAir && (Climb < -7.f || FMath::Abs(Roll) > .6f)) { Again(TEXT("Too hard for a landing. Slow down, wings level, come down gently.")); return; }
		To.Z = Floor; Pitch = FMath::Max(0.f, Pitch);
	}
	else if (bOn && Climb <= 0.f) To.Z = Floor;
	bInAir = To.Z > Floor + 50.f || (bInAir && To.Z > Floor + 1.f);
	High = (To.Z - Floor) / 100.f;
	SetActorLocationAndRotation(To, FRotator(FMath::RadiansToDegrees(Pitch), FMath::RadiansToDegrees(Heading), FMath::RadiansToDegrees(Roll)));
}

void AEarthPlane::Look(const FEarthControls& C, float Seconds)
{
	if (!Controller) return;
	FRotator Eye = Controller->GetControlRotation();
	Eye.Pitch = FMath::Clamp(FRotator::NormalizeAxis(Eye.Pitch) + C.LookY, -80.f, 45.f);
	Eye.Yaw += C.LookX;
	Idle = C.LookX != 0 || C.LookY != 0 ? 0.f : Idle + Seconds;
	if (Idle > 1.6f)
	{
		Eye.Yaw += FRotator::NormalizeAxis(FMath::RadiansToDegrees(Heading) - Eye.Yaw) * FMath::Min(1.f, Seconds * 2.6f);
		Eye.Pitch = FMath::Lerp(Eye.Pitch, FMath::RadiansToDegrees(Pitch) * .6f - 6.f, FMath::Min(1.f, Seconds * 1.6f));
	}
	if (C.bView)
	{
		bFirstPerson = !bFirstPerson;
		Arm->TargetArmLength = bFirstPerson ? 0.f : 1350.f;
		Arm->SetRelativeLocation(bFirstPerson ? FVector(70, 0, 205) : FVector(0, 0, 260));
	}
	Eye.Roll = bFirstPerson ? FMath::RadiansToDegrees(Roll) * .8f : 0.f;
	Controller->SetControlRotation(Eye);
}

AEarthAir::AEarthAir() { PrimaryActorTick.bCanEverTick = true; }

void AEarthAir::Tick(float Seconds)
{
	Super::Tick(Seconds);
	const APlayerController* PC = GetWorld()->GetFirstPlayerController();
	const APawn* Me = PC ? PC->GetPawn() : nullptr;
	if (!Me) return;
	const FVector At = Me->GetActorLocation();
	for (int32 I = Planes.Num() - 1; I >= 0; --I)
	{
		AEarthPlane* A = Planes[I].Get();
		if (A && FVector::Dist2D(A->GetActorLocation(), At) < 780000.f) continue;
		if (A) A->Destroy();
		Planes.RemoveAtSwap(I);
	}
	if ((Wait -= Seconds) > 0 || Planes.Num() > 2) return;
	Wait = 20.f + FMath::FRand() * 40.f;
	const bool bBig = FMath::FRand() < .55f;
	const float A = FMath::FRand() * 2.f * PI, Far = bBig ? 520000.f : 230000.f;
	const AEarthGameMode* G = GetWorld()->GetAuthGameMode<AEarthGameMode>();
	const float Ground = G && G->City ? G->City->WaterLevel : 0.f;
	const FVector Where(At.X + FMath::Cos(A) * Far, At.Y + FMath::Sin(A) * Far, Ground + (bBig ? 70000.f + FMath::FRand() * 150000.f : 24000.f + FMath::FRand() * 26000.f));
	AEarthPlane* P = AEarthPlane::Make(GetWorld(), bBig ? TEXT("airliner") : TEXT("light_plane"), Where, FMath::RadiansToDegrees(A) + 180.f + (FMath::FRand() - .5f) * 50.f, FMath::FRand());
	if (!P) return;
	P->bTraffic = true;
	P->SetCruise(bBig ? 118.f : 52.f);
	Planes.Add(P);
}
