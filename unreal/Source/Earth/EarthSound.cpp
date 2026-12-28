#include "EarthSound.h"
#include "Camera/PlayerCameraManager.h"
#include "Components/AudioComponent.h"
#include "EarthCity.h"
#include "EarthGameMode.h"
#include "EarthPlane.h"
#include "EarthPlayer.h"
#include "EarthVehicle.h"
#include "EarthWeather.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/PlayerController.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundWave.h"

DEFINE_LOG_CATEGORY_STATIC(LogEarthSound, Log, All);

bool AEarthSound::bOn = true;
static constexpr int32 MaxHeard = 4;

AEarthSound::AEarthSound()
{
	PrimaryActorTick.bCanEverTick = true;
	RootComponent = CreateDefaultSubobject<USceneComponent>("Root");
	RootComponent->SetMobility(EComponentMobility::Movable);
}

USoundWave* AEarthSound::Wave(const FString& Name, bool bLoop)
{
	USoundWave* W = LoadObject<USoundWave>(nullptr, *FString::Printf(TEXT("/Game/Sounds/S_%s.S_%s"), *Name, *Name), nullptr, LOAD_NoWarn | LOAD_Quiet);
	if (W) { W->bLooping = bLoop; Waves.AddUnique(W); }
	return W;
}

UAudioComponent* AEarthSound::Player(USoundWave* Sound, float Reach)
{
	if (!Sound) return nullptr;
	UAudioComponent* C = NewObject<UAudioComponent>(this);
	C->SetupAttachment(RootComponent);
	C->bAutoActivate = false;
	C->bAutoDestroy = false;
	C->bAllowSpatialization = Reach > 0;
	if (Reach > 0)
	{
		C->bOverrideAttenuation = true;
		C->AttenuationOverrides.bAttenuate = true;
		C->AttenuationOverrides.bSpatialize = true;
		C->AttenuationOverrides.AttenuationShape = EAttenuationShape::Sphere;
		C->AttenuationOverrides.AttenuationShapeExtents = FVector(300.f);
		C->AttenuationOverrides.FalloffDistance = Reach;
		C->AttenuationOverrides.DistanceAlgorithm = EAttenuationDistanceModel::NaturalSound;
	}
	C->SetSound(Sound);
	C->SetVolumeMultiplier(0.f);
	C->RegisterComponent();
	AddInstanceComponent(C);
	return C;
}

void AEarthSound::BeginPlay()
{
	Super::BeginPlay();
	for (const TCHAR* Name : { TEXT("wind"), TEXT("rain"), TEXT("city"), TEXT("waves"), TEXT("birds"), TEXT("tires"), TEXT("engine_low"), TEXT("engine_high"), TEXT("propeller") })
		if (UAudioComponent* C = Player(Wave(Name, true), 0)) Loops.Add(Name, C);
	for (const TCHAR* Name : { TEXT("step_1"), TEXT("step_2"), TEXT("step_3"), TEXT("step_4"), TEXT("door_1") })
		if (USoundWave* W = Wave(Name, false)) Shots.Add(Name, W);
	USoundWave* Passing = Wave(TEXT("tires"), true);
	for (int32 I = 0; I < MaxHeard && Passing; ++I) { Engines.Add(Player(Passing, 6000.f)); Heard.Add(nullptr); }
	UE_LOG(LogEarthSound, Display, TEXT("EARTHLOG %d of 14 sounds ready"), Waves.Num());
}

void AEarthSound::Turn(UAudioComponent* C, float Loud, float Pitch, float Seconds)
{
	const float Now = FMath::FInterpTo(C->VolumeMultiplier, bOn ? Loud : 0.f, Seconds, 6.f);
	if (Now < .006f && (Loud <= 0 || !bOn))
	{
		if (C->IsPlaying()) { C->Stop(); C->SetVolumeMultiplier(0.f); }
		return;
	}
	C->SetVolumeMultiplier(FMath::Max(.004f, Now));
	C->SetPitchMultiplier(FMath::Clamp(Pitch, .5f, 2.f));   // the engine allows no more than this
	if (!C->IsPlaying()) C->Play(FMath::FRand() * 2.f);
}

void AEarthSound::Set(const FString& Name, float Loud, float Pitch)
{
	if (const TObjectPtr<UAudioComponent>* C = Loops.Find(Name)) Turn(*C, Loud, Pitch, Dt);
}

void AEarthSound::Once(const FString& Name, float Loud, float Pitch)
{
	USoundWave* const* W = Shots.Find(Name);
	if (!W || !bOn) return;
	UAudioComponent* C = NewObject<UAudioComponent>(this);
	C->SetupAttachment(RootComponent);
	C->bAllowSpatialization = false;
	C->bAutoDestroy = true;
	C->SetSound(*W);
	C->SetVolumeMultiplier(Loud);
	C->SetPitchMultiplier(Pitch);
	C->RegisterComponent();
	C->Play();
}

float AEarthSound::Shore(const FVector& Eye) const
{
	const AEarthGameMode* G = GetWorld()->GetAuthGameMode<AEarthGameMode>();
	if (!G || !G->City) return 0;
	for (const float Reach : { 0.f, 2000.f, 5000.f, 10000.f, 16000.f })
		for (int32 I = 0; I < (Reach > 0 ? 12 : 1); ++I)
		{
			const float A = I * PI / 6.f;
			if (G->City->GroundAt(FVector2D(Eye) + FVector2D(FMath::Cos(A), FMath::Sin(A)) * Reach) < G->City->WaterLevel - 60.f) return 1.f - Reach / 20000.f;
		}
	return 0;
}

void AEarthSound::Tick(float Seconds)
{
	Super::Tick(Seconds);
	Dt = FMath::Min(Seconds, .1f);
	const AEarthGameMode* G = GetWorld()->GetAuthGameMode<AEarthGameMode>();
	const APlayerController* PC = GetWorld()->GetFirstPlayerController();
	APawn* Me = PC ? PC->GetPawn() : nullptr;
	if (!G || !G->City || !G->Weather || !Me || !PC->PlayerCameraManager) return;
	const AEarthWeather& W = *G->Weather;
	const FVector Eye = PC->PlayerCameraManager->GetCameraLocation(), At = Me->GetActorLocation();
	const AEarthVehicle* Car = Cast<AEarthVehicle>(Me);
	const AEarthPlane* Plane = Cast<AEarthPlane>(Me);
	const AEarthPlayer* Walker = Cast<AEarthPlayer>(Me);
	const bool bInside = Car && !Car->bBike;
	const float High = FMath::Clamp((Eye.Z - G->City->GroundAt(FVector2D(Eye))) / 20000.f, 0.f, 1.f), Muffle = bInside ? .45f : 1.f, Low = 1.f - High;

	if (Before.Get() != Me)
	{
		if (Before.IsValid() && (bInside || (Cast<AEarthVehicle>(Before.Get()) && !Cast<AEarthVehicle>(Before.Get())->bBike))) Once(TEXT("door_1"), .8f);
		Before = Me; Was = At; Speed = Pull = 0; Gear = 0;
	}
	if ((Scan -= Dt) < 0) { Scan = .7f; Water = Shore(Eye); }

	// The world round you.
	const float Moving = Car ? FMath::Abs(Car->Speed()) : Plane ? Plane->SpeedKmh() / 3.6f : 0.f, Fresh = bInside ? .5f : 1.f;
	Set(TEXT("wind"), (FMath::Clamp(W.WindKmh / 55.f, .08f, 1.f) * Muffle + FMath::Square(FMath::Min(1.f, Moving / 45.f)) * Fresh) * (.7f + High * .5f), .9f + FMath::Min(.5f, Moving / 90.f));
	Set(TEXT("rain"), W.Rain > 0 ? (.35f + .65f * W.Rain) * (bInside ? .6f : 1.f) * Low : 0.f, bInside ? .75f : 1.f);
	Set(TEXT("city"), .5f * Muffle * Low * (1.f - .45f * W.Night) * (W.SnowOnGround > .3f ? .6f : 1.f));
	Set(TEXT("waves"), Water * (.45f + FMath::Min(.5f, W.WindKmh / 80.f)) * Muffle * Low);
	Set(TEXT("birds"), W.Night < .2f && W.Rain <= 0 && W.Snow <= 0 ? FMath::GetMappedRangeValueClamped(FVector2f(-5.f, 12.f), FVector2f(.12f, .9f), W.Celsius) * Muffle * Low : 0.f);

	// Your own steps, one for each stride on the ground.
	if (Walker)
	{
		const float Went = FVector::Dist2D(At, Was) / 100.f, Pace = Dt > 0 ? Went / Dt : 0.f;
		if (Walker->GetCharacterMovement()->IsMovingOnGround() && Went < 2.f) Step += Went;
		if (Step > (Pace > 3.5f ? 1.35f : .78f)) { Step = 0; Once(FString::Printf(TEXT("step_%d"), FMath::RandRange(1, 4)), (Pace > 3.5f ? .8f : .5f) * (W.SnowOnGround > .3f ? .5f : 1.f), FMath::FRandRange(.92f, 1.08f)); }
	}
	Was = At;

	// Your car: five gears, and more voice when it pulls.
	float Firing = 0, Voice = 0;
	if (bInside || (Car && Car->bMotor))
	{
		static constexpr float Tops[] = { 8.f, 15.f, 23.f, 33.f, 60.f };
		const float V = FMath::Abs(Car->Speed());
		if (Dt > 0) Pull = FMath::FInterpTo(Pull, FMath::Clamp((V - Speed) / Dt / 4.f, -.3f, 1.f), Dt, 5.f);
		Speed = V;
		if (Gear < 4 && V > Tops[Gear]) ++Gear;
		else if (Gear > 0 && V < Tops[Gear - 1] * .72f) --Gear;
		Firing = FMath::Clamp(27.f + 128.f * V / Tops[Gear], 27.f, 175.f);   // explosions a second
		if (Car->bMotor) Firing = FMath::Min(195.f, Firing * 1.3f);
		Voice = .3f + .3f * FMath::Max(0.f, Pull) + .15f * V / Tops[Gear];
	}
	const float Upper = FMath::SmoothStep(55.f, 80.f, Firing);
	Set(TEXT("engine_low"), Voice * (1.f - Upper), Firing / 40.f);
	Set(TEXT("engine_high"), Voice * Upper, Firing / 100.f);
	Set(TEXT("tires"), Car ? FMath::Min(1.f, Moving / 28.f) * (Car->bBike ? .25f : .7f) * (1.f + .4f * FMath::Max(0.f, W.Rain)) : 0.f, .7f + Moving / 45.f);
	Set(TEXT("propeller"), Plane ? .75f : 0.f, Plane ? .72f + FMath::Min(.5f, Moving / 130.f) : 1.f);

	// The closest cars that move. Each keeps its voice until it is out of earshot.
	if (!Engines.Num()) return;
	TArray<TPair<double, AEarthVehicle*>> Near;
	for (TActorIterator<AEarthVehicle> It(GetWorld()); It; ++It) if (It->bTraffic) { const double D = FVector::Dist(It->GetActorLocation(), Eye); if (D < 6500) Near.Add(TPair<double, AEarthVehicle*>(D, *It)); }
	Near.Sort([](const TPair<double, AEarthVehicle*>& A, const TPair<double, AEarthVehicle*>& B) { return A.Key < B.Key; });
	if (Near.Num() > MaxHeard) Near.SetNum(MaxHeard);
	for (int32 I = 0; I < Engines.Num(); ++I)
	{
		const int32 Kept = Near.IndexOfByPredicate([&](const TPair<double, AEarthVehicle*>& N) { return N.Value == Heard[I].Get(); });
		if (Kept != INDEX_NONE) Near.RemoveAt(Kept); else Heard[I] = nullptr;
	}
	for (int32 I = 0; I < Engines.Num(); ++I)
	{
		if (!Heard[I].IsValid() && Near.Num() && !Engines[I]->IsPlaying()) { Heard[I] = Near[0].Value; Near.RemoveAt(0); }
		const AEarthVehicle* V = Heard[I].Get();
		if (V) Engines[I]->SetWorldLocation(V->GetActorLocation());
		const float Pace = V ? V->Rolling : 0.f;
		Turn(Engines[I], V ? (.12f + FMath::Min(1.f, Pace / 14.f)) * Muffle : 0.f, .6f + Pace / 25.f, Dt);
	}
}
