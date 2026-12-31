#include "EarthAnimals.h"
#include "Components/SceneComponent.h"
#include "EarthCity.h"
#include "EarthGameMode.h"
#include "EarthPlane.h"
#include "EarthShots.h"
#include "EarthTour.h"
#include "EarthVehicle.h"
#include "EarthWeather.h"
#include "Engine/World.h"
#include "GameFramework/Pawn.h"
#include "GameFramework/PlayerController.h"
#include "Misc/CommandLine.h"
#include "Misc/Parse.h"

DEFINE_LOG_CATEGORY_STATIC(LogEarthAnimals, Log, All);

static constexpr int32 MostAnimals = 64;

//                                   seen  walk  run  shy stride hop  dip   day dusk dark  cold  bird  swims soars climbs
static const FEarthAnimalKind AnimalKinds[] = {
	{ TEXT("gull"),     220.f, .5f, 10.f,  7.f, 2.8f, 0.f,  .7f, 1.f, .7f, .1f, -40.f, true,  false, false, false },
	{ TEXT("goose"),    220.f, .5f, 13.f,  5.f, 4.2f, 0.f, 1.85f, 1.f, 1.f, .5f, -40.f, true,  false, false, false },
	{ TEXT("mallard"),  160.f, .4f, 13.f,  6.f, 7.0f, 0.f,  .9f, 1.f, 1.f, .5f, -15.f, true,  true,  false, false },
	{ TEXT("pigeon"),   120.f, .5f, 11.f,  3.f, 7.0f, 0.f,  .9f, 1.f, .4f, 0.f, -40.f, true,  false, false, false },
	{ TEXT("crow"),     170.f, .5f, 10.f, 14.f, 4.0f, 0.f,  .9f, 1.f, .5f, 0.f, -40.f, true,  false, false, false },
	{ TEXT("hawk"),     700.f, .5f, 11.f,  0.f, 2.5f, 0.f,  .0f, 1.f, .1f, 0.f, -40.f, true,  false, true,  false },
	{ TEXT("squirrel"),  75.f, .9f, 5.0f,  5.f,  .5f, .09f, .4f, 1.f, .4f, 0.f, -14.f, false, false, false, true },
	{ TEXT("rabbit"),    85.f, .6f, 8.0f,  7.f,  .9f, .16f, .5f, .3f, 1.f, .7f, -25.f, false, false, false, false },
	{ TEXT("deer"),     240.f, .8f, 11.f, 36.f, 3.2f, .28f, 1.4f, .25f, 1.f, .8f, -40.f, false, false, false, false },
	{ TEXT("cow"),      300.f, .5f, 2.6f, 1.8f, 1.5f, 0.f, 1.0f, 1.f, .9f, .3f,  -9.f, false, false, false, false },
	{ TEXT("horse"),    300.f, .8f, 6.5f, 1.5f, 2.6f, .08f, 1.2f, 1.f, .8f, .3f, -14.f, false, false, false, false },
	{ TEXT("cat"),       75.f, .7f, 6.0f,  4.f, 1.0f, .05f, .5f, .6f, .9f, .7f, -10.f, false, false, false, false },
};

static float AnimalYaw(const FVector2D& D) { return FMath::RadiansToDegrees(FMath::Atan2(D.Y, D.X)); }
static FVector2D AnimalWay(float Yaw) { const float R = FMath::DegreesToRadians(Yaw); return FVector2D(FMath::Cos(R), FMath::Sin(R)); }

AEarthAnimals::AEarthAnimals()
{
	PrimaryActorTick.bCanEverTick = true;
	RootComponent = CreateDefaultSubobject<USceneComponent>("Root");
}

void AEarthAnimals::BeginPlay()
{
	Super::BeginPlay();
	FString Which;
	bAll = FParse::Value(FCommandLine::Get(), TEXT("EarthAnimals="), Which) && Which == TEXT("all");
	bCalm = (AEarthShots::Wanted() || AEarthTour::Wanted()) && !FParse::Param(FCommandLine::Get(), TEXT("EarthScare"));   // -EarthScare: they flee from the camera too
	FString Names;
	for (const FEarthAnimalKind& K : AnimalKinds)
	{
		const int32 Had = Ready.Num();
		FEarthParts::Load(K.Name, Ready);
		if (Ready.Num() > Had) { Known.Add(K.Name); Names += FString(TEXT(" ")) + K.Name; }
	}
	UE_LOG(LogEarthAnimals, Display, TEXT("EARTHLOG animals with a model:%s"), Names.IsEmpty() ? TEXT(" none yet") : *Names);
}

void AEarthAnimals::Follow(const AEarthCity& City)
{
	if (City.Changes == Followed) return;
	Followed = City.Changes;
	TArray<FString> Old;
	for (const auto& Pair : Dens) if (!City.Tile(Pair.Key)) Old.Add(Pair.Key);
	for (const FString& Id : Old) { for (FDen& D : Dens[Id]) Empty(D); Dens.Remove(Id); }
	City.EachTile([this](const AEarthTile& T)
	{
		if (Dens.Contains(T.Id)) return;
		TArray<FDen>& List = Dens.Add(T.Id);
		for (const FEarthHome& H : T.Info().Homes)
		{
			if (!Known.Contains(H.Kind)) continue;
			FDen& D = List.AddDefaulted_GetRef();
			D.Home = H;
			for (const FEarthAnimalKind& K : AnimalKinds) if (H.Kind == K.Name) D.Kind = &K;
			D.At = FVector2D(H.At) / 100.0;
			D.Reach = FMath::Max(1.f, H.Reach / 100.f);
			D.Luck = (GetTypeHash(FIntPoint(int32(H.At.X), int32(H.At.Y))) % 1000) / 1000.f;
		}
	});
	if (Followed <= 1 || bAll)   // where to look for each kind when taking pictures
	{
		TMap<FString, FVector2D> First;
		for (const auto& Pair : Dens) for (const FDen& D : Pair.Value) if (!First.Contains(D.Home.Kind)) First.Add(D.Home.Kind, D.At);
		for (const auto& Pair : First) UE_LOG(LogEarthAnimals, Display, TEXT("EARTHLOG a home of %s at %.0f,%.0f m"), *Pair.Key, Pair.Value.X, Pair.Value.Y);
	}
}

void AEarthAnimals::Tick(float Seconds)
{
	Super::Tick(Seconds);
	const AEarthGameMode* G = GetWorld()->GetAuthGameMode<AEarthGameMode>();
	const APlayerController* PC = GetWorld()->GetFirstPlayerController();
	const APawn* Pawn = PC ? PC->GetPawn() : nullptr;
	if (!G || !G->City || !G->Weather || !Pawn || !Known.Num()) return;
	const float Dt = FMath::Min(Seconds, .1f);
	const FVector Where = Pawn->GetActorLocation();
	const FVector2D Me = FVector2D(Where) / 100.0;

	const float Speed = Cast<AEarthVehicle>(Pawn) ? FMath::Abs(Cast<AEarthVehicle>(Pawn)->SpeedKmh()) / 3.6f : Pawn->GetVelocity().Size2D() / 100.f;
	Danger = bCalm ? 0.f : Cast<AEarthPlane>(Pawn) ? 4.f : 1.f + FMath::Min(Speed, 25.f) * .14f;

	Follow(*G->City);
	if ((Scan -= Dt) < 0) { Scan = .5f; Look(Me); }
	bool bBrought = false;
	for (auto& Pair : Dens) for (FDen& D : Pair.Value)
	{
		if (!D.bOut) continue;
		if (D.Due > 0 && !bBrought) { Bring(D, *G->City); bBrought = true; }   // one in each frame
		Move(D, Dt, Me, *G->City);
	}
}

/** Who comes and who goes. */
void AEarthAnimals::Look(const FVector2D& Me)
{
	const AEarthWeather& W = *GetWorld()->GetAuthGameMode<AEarthGameMode>()->Weather;
	const double Time = GetWorld()->GetTimeSeconds();
	const bool bStart = Time < 6;
	Count = 0;
	TArray<TPair<double, FDen*>> Wanted;
	for (auto& Pair : Dens) for (FDen& D : Pair.Value)
	{
		const double Far = FVector2D::Distance(D.At, Me);
		const FEarthAnimalKind& K = *D.Kind;
		if (D.bOut && Far > K.Seen * 1.25 + D.Reach) { Empty(D); continue; }
		if (D.bOut) { Count += D.Due + D.Animals.Num(); if (!D.Due && !D.Animals.Num()) { D.bOut = false; D.Rest = Time + 150; } continue; }
		if (Far > K.Seen || (!bAll && (Time < D.Rest || (!bStart && Far < K.Seen * .45)))) continue;
		// The hour, the cold and the rain.
		float Share = W.Night <= 0 ? K.Day : W.Night >= 1 ? K.Dark : K.Dusk;
		if (W.Rain > 0 || W.Snow > .5f) Share *= K.bSoars ? 0.f : K.bSwims ? 1.f : .5f;
		if (W.bLive && W.Celsius < K.Cold) Share = 0;
		if (bAll || D.Luck < Share) Wanted.Add(TPair<double, FDen*>(Far, &D));
	}
	Wanted.Sort([](const TPair<double, FDen*>& A, const TPair<double, FDen*>& B) { return A.Key < B.Key; });
	for (const auto& One : Wanted)
	{
		FDen& D = *One.Value;
		if (Count + D.Home.Count > MostAnimals) continue;   // a smaller den farther off may still fit
		D.bOut = true;
		D.Due = D.Home.Count;
		Count += D.Due;
	}
}

void AEarthAnimals::Empty(FDen& D)
{
	for (FAnimal& A : D.Animals) if (AActor* H = A.Holder.Get()) H->Destroy();
	D.Animals.Reset();
	D.Due = 0;
	D.bOut = false;
}

FVector2D AEarthAnimals::Within(const FDen& D)
{
	return D.At + AnimalWay(FMath::FRand() * 360.f) * (D.Reach * .9f * FMath::Sqrt(FMath::FRand()));
}

/** Somewhere in the home it can actually stand (or float): not in a building, not across the water, not up the bank. */
FVector2D AEarthAnimals::Wander(const FDen& D, const FAnimal& A, const AEarthCity& City)
{
	for (int32 Try = 0; Try < 8; ++Try)
	{
		const FVector2D P = Within(D);
		if (D.Kind->bSwims ? City.GroundAt(P * 100.0) <= D.Home.At.Z + 15.f : Open(City, P, A.Under)) return P;
	}
	return A.Spot;   // nowhere checked to go: stay where it is
}

void AEarthAnimals::Bring(FDen& D, const AEarthCity& City)
{
	--D.Due;
	const FEarthAnimalKind& K = *D.Kind;
	AActor* H = GetWorld()->SpawnActor<AActor>();
	if (!H) return;
	USceneComponent* Root = NewObject<USceneComponent>(H, TEXT("Root"));
	Root->SetMobility(EComponentMobility::Movable);
	H->SetRootComponent(Root);
	Root->RegisterComponent();
	FAnimal& A = D.Animals.AddDefaulted_GetRef();
	A.Holder = H;
	A.Body = FEarthParts::Build(H, Root, K.Name, FMath::FRand());
	A.Spot = D.At;
	A.Under = K.bSwims ? D.Home.At.Z : City.GroundAt(D.At * 100.0);
	A.Spot = Wander(D, A, City);
	A.Goal = A.Spot;
	A.Yaw = FMath::FRand() * 360.f;
	A.Phase = FMath::FRand() * 6.f;
	A.Wait = FMath::FRand() * 8.f;
	A.Turns = FMath::RandBool() ? 1.f : -1.f;
	A.High = K.bSoars ? FMath::FRandRange(45.f, 90.f) : FMath::FRandRange(13.f, 24.f);
	A.Ground = A.Under = K.bSwims ? D.Home.At.Z : City.GroundAt(A.Spot * 100.0);
	Root->SetWorldScale3D(FVector(FMath::FRandRange(.92f, 1.06f)));
	if (K.bSoars) { A.Do = EDo::Fly; A.Up = A.High; A.V = K.Run; }
	Wings(A, K.bSoars);
	H->SetActorLocationAndRotation(FVector(A.Spot * 100.0, A.Ground + A.Up * 100.f), FRotator(0, A.Yaw, 0));
}

void AEarthAnimals::Wings(FAnimal& A, bool bOpen) const
{
	A.bWings = bOpen;
	A.Body.Show(TEXT("wing_L"), bOpen);
	A.Body.Show(TEXT("wing_R"), bOpen);
	A.Body.Show(TEXT("folded"), !bOpen);
}

bool AEarthAnimals::Open(const AEarthCity& City, const FVector2D& P, float Height)
{
	const FVector2D Q = P * 100.0;
	const float Low = City.GroundAt(Q), Top = City.GroundAt(Q, false);
	return Top - Low < 40.f && Low > City.WaterLevel + 15.f && FMath::Abs(Low - Height) < 250.f;
}

void AEarthAnimals::Startle(FDen& D, FAnimal& A, const FVector2D& Me, const AEarthCity& City)
{
	const FEarthAnimalKind& K = *D.Kind;
	A.Head = 0;
	if (K.bBird) { A.Do = EDo::Fly; A.Air = 0; A.Wait = FMath::FRand() * .7f; return; }
	if (K.bClimbs) { A.Do = EDo::Climb; A.Air = 0; A.Goal = D.At; return; }
	A.Do = EDo::Flee;
	A.Wait = FMath::FRand() * .35f;
	const float Away = AnimalYaw(A.Spot - Me), Far = FMath::Clamp(K.Shy * 1.6f, 6.f, 45.f);
	static constexpr float Tries[] = { 0.f, 30.f, -30.f, 60.f, -60.f, 95.f, -95.f };
	for (const float Side : Tries)
	{
		const FVector2D Way = AnimalWay(Away + Side + FMath::FRandRange(-12.f, 12.f));
		bool bFree = true;
		for (float S = 3.f; bFree && S < Far; S += 3.f) bFree = Open(City, A.Spot + Way * S, A.Under);
		if (bFree) bFree = Open(City, A.Spot + Way * Far, A.Under);   // the goal itself, not just the way there
		if (bFree) { A.Goal = A.Spot + Way * Far; return; }
	}
	A.Goal = Wander(D, A, City);   // nowhere to flee to but round the home itself
}

void AEarthAnimals::Move(FDen& D, float Dt, const FVector2D& Me, const AEarthCity& City)
{
	const FEarthAnimalKind& K = *D.Kind;
	const double HomeFar = FVector2D::Distance(D.At, Me);
	for (int32 I = D.Animals.Num() - 1; I >= 0; --I)
	{
		FAnimal& A = D.Animals[I];
		AActor* H = A.Holder.Get();
		if (!H) { D.Animals.RemoveAtSwap(I); continue; }
		const double Far = FVector2D::Distance(A.Spot, Me);
		const bool bGrounded = A.Do == EDo::Eat || A.Do == EDo::Go;
		if (bGrounded && Danger > 0 && Far < K.Shy * Danger)
		{
			// One bird that leaves takes the flock with it.
			if (K.bBird) { for (FAnimal& B : D.Animals) if (B.Do == EDo::Eat || B.Do == EDo::Go) Startle(D, B, Me, City); }
			else Startle(D, A, Me, City);
		}

		float Want = 0, Turn = 170.f, Rise = 0;   // metres a second, degrees a second, metres above the ground
		FVector2D To = A.Goal - A.Spot;
		A.Wait -= Dt;
		switch (A.Do)
		{
		case EDo::Eat:
			if (A.Wait > 0) break;
			A.Do = EDo::Go;
			A.Goal = Wander(D, A, City);
			if (!K.bSwims && FMath::FRand() < .75f) A.Goal = A.Spot + (A.Goal - A.Spot).GetClampedToMaxSize(FMath::Max(1.2f, K.Walk * 4.f));   // mostly a few steps to the next bite
			break;
		case EDo::Go:
			Want = K.Walk;
			if (To.Size() < .35f + K.Walk * .3f) { A.Do = EDo::Eat; A.Wait = FMath::FRandRange(2.f, 13.f); }
			break;
		case EDo::Flee:
			if (A.Wait > 0) break;
			Want = K.Run; Turn = 320.f;
			if (To.Size() < 1.5f + K.Run * .15f)
			{
				if (Danger > 0 && Far < K.Shy * Danger * 1.2f) Startle(D, A, Me, City);
				else { A.Do = EDo::Go; A.Goal = Wander(D, A, City); }   // and slowly back home
			}
			break;
		case EDo::Climb:
			if (To.Size() > .45f && A.Up <= .05f) { Want = K.Run; Turn = 500.f; break; }
			// Up the trunk, and down again when it is quiet.
			A.Air += Dt;
			Rise = Far > K.Shy * 2.5f && A.Air > 12.f ? 0.f : 6.5f;
			if (Rise <= 0 && A.Up < .05f) { A.Do = EDo::Go; A.Air = 0; A.Goal = Wander(D, A, City); }
			break;
		case EDo::Fly:
		{
			if (A.Wait > 0 && !A.bWings) break;
			if (!A.bWings) { Wings(A, true); A.V = 3.f; }
			A.Air += Dt;
			// Round the home, with a gentle pull back to the circle.
			const FVector2D Out = A.Spot - D.At;
			const float Round = K.bSoars ? D.Reach : 32.f, Off = FMath::Clamp((Out.Size() - Round) / Round, -1.f, 1.f);
			To = FVector2D(-Out.Y, Out.X).GetSafeNormal() * A.Turns - Out.GetSafeNormal() * Off;
			if (Out.Size() < 1) To = AnimalWay(A.Yaw);
			Want = K.Run; Turn = K.bSoars ? 22.f : 75.f; Rise = A.High;
			if (K.bSoars) break;
			const bool bSafe = Danger <= 0 || HomeFar > D.Reach + K.Shy * Danger * 1.4f;
			if (A.Air > 9.f + 6.f * D.Luck && bSafe) { A.Do = EDo::Land; A.Goal = Wander(D, A, City); }
			else if (A.Air > 40.f) { A.Do = EDo::Leave; A.Goal = A.Spot + (A.Spot - Me).GetSafeNormal() * 2000.0; }
			break;
		}
		case EDo::Land:
			Turn = 130.f;
			Want = FMath::Clamp(float(To.Size()) * .45f, 1.6f, K.Run);
			Rise = FMath::Min(A.High, FMath::Max(0.f, float(To.Size()) - 1.f) * .4f);
			if (Danger > 0 && HomeFar < D.Reach + K.Shy * Danger) { A.Do = EDo::Fly; A.Air = 5.f; }
			else if (To.Size() < 1.6f) { A.Up = FMath::Max(0.f, A.Up - Dt * 2.f); if (A.Up < .08f) { A.Up = 0; A.Do = EDo::Eat; A.Wait = FMath::FRandRange(1.f, 5.f); Wings(A, false); } }
			break;
		case EDo::Leave:
			Want = K.Run; Turn = 60.f; Rise = A.High + 15.f;
			if (Far > K.Seen) { H->Destroy(); D.Animals.RemoveAtSwap(I); continue; }
			break;
		}

		const bool bAir = A.bWings, bTrunk = A.Do == EDo::Climb && Want <= 0;
		if (!To.IsNearlyZero() && Want > 0)
		{
			const float Off = FRotator::NormalizeAxis(AnimalYaw(To) - A.Yaw), Step = FMath::Clamp(Off, -Turn * Dt, Turn * Dt);
			A.Yaw = FRotator::NormalizeAxis(A.Yaw + Step);
			if (bAir) A.Roll = FMath::FInterpTo(A.Roll, FMath::Clamp(Off, -30.f, 30.f), Dt, 2.f);
			else Want *= FMath::Max(.12f, FMath::Cos(FMath::DegreesToRadians(FMath::Min(90.f, FMath::Abs(Off)))));   // slow in a turn, so that nobody runs round the goal in circles
		}
		if (!bAir) A.Roll = 0;
		A.V = FMath::FInterpTo(A.V, Want, Dt, bAir ? 1.6f : 5.f);
		if (Want <= 0 && A.V < .03f) A.V = 0;
		A.Spot += AnimalWay(A.Yaw) * (A.V * Dt);
		if (bAir) A.Up = FMath::FInterpConstantTo(A.Up, Rise, Dt, A.Up < Rise ? 3.2f : 4.f);
		else if (A.Do == EDo::Climb) A.Up = FMath::FInterpConstantTo(A.Up, Rise, Dt, 2.6f);

		// The ground, a few times a second. Water stays where it is.
		if ((A.V > .02f || bAir) && (!K.bSwims || !bAir) && (A.Look -= Dt) < 0) { A.Look = .12f + FMath::FRand() * .08f; A.Under = FMath::Max(City.GroundAt(A.Spot * 100.0), float(K.bSwims ? D.Home.At.Z : City.WaterLevel)); }
		A.Ground = FMath::FInterpTo(A.Ground, A.Under, Dt, bAir ? 1.f : 10.f);

		const float Hop = !bAir && K.Hop > 0 && A.V > K.Walk * 1.6f ? K.Hop * FMath::Abs(FMath::Sin(A.Phase * .5f)) : 0.f;
		const float Bob = K.bSwims && !bAir ? FMath::Sin(GetWorld()->GetTimeSeconds() * 1.7f + I) * 1.2f - 4.f : 0.f;   // the belly of a duck is z = 0, a little under water
		const float Pitch = bTrunk && A.Up > .05f ? (Rise > 0 ? 88.f : -88.f) : bAir ? FMath::Clamp((Rise - A.Up) * 4.f, -14.f, 18.f) : 0.f;
		H->SetActorLocationAndRotation(FVector(A.Spot * 100.0, A.Ground + (A.Up + Hop) * 100.f + Bob), FRotator(Pitch, A.Yaw, A.Roll));
		Pose(K, A, Dt, Far);
	}
}

void AEarthAnimals::Pose(const FEarthAnimalKind& K, FAnimal& A, float Dt, float Far) const
{
	if (!K.bBird) A.Body.Seen(Far, FMath::Max(35.f, K.Seen * .35f));   // the one-piece mesh of a bird has open and folded wings at once
	const float Time = GetWorld()->GetTimeSeconds();
	if (A.bWings)
	{
		A.Phase = FMath::Fmod(A.Phase + Dt * 2 * PI * K.Stride, 2 * PI);
		const bool bGlide = K.bSoars || (A.Do == EDo::Land && A.Up > 2.f) || (A.Do == EDo::Fly && A.Up > A.High * .9f && FMath::Sin(Time * .9f + A.High) > .45f);
		A.Body.Flap(bGlide ? .14f + .02f * FMath::Sin(Time * 2.f + A.High) : .12f + .62f * FMath::Sin(A.Phase));
		A.Body.Swing(TEXT("neck"), K.Dip > 1.4f ? .85f : .15f);   // a goose stretches its long neck forward
		for (const TCHAR* Leg : { TEXT("leg_L"), TEXT("leg_R") }) A.Body.Swing(Leg, A.Do == EDo::Land && A.Up < 2.5f ? -.3f : 1.35f);
		return;
	}
	const bool bRuns = A.V > K.Walk * 1.8f;
	// Phase and head keep moving at any range: Move reads the hop from Phase, so a frozen phase is a frozen hop.
	A.Phase = FMath::Fmod(A.Phase + Dt * 2 * PI * (A.Do == EDo::Climb && A.V < .1f ? 4.f : A.V / (K.bBird ? .32f : K.Stride * (bRuns ? 1.f : .55f))), 4 * PI);
	const bool bEats = A.Do == EDo::Eat && FMath::Sin(Time * .37f + A.High * 7.f) < .55f;
	A.Head = FMath::FInterpTo(A.Head, bEats ? 1.f : 0.f, Dt, 2.5f);
	if (Far > K.Seen * .8f) return;
	const float Reach = FMath::Clamp(A.V / K.Walk, 0.f, 1.f) * (bRuns ? .72f : .36f);
	if (K.bBird) { if (!K.bSwims) { A.Body.Swing(TEXT("leg_L"), -FMath::Sin(A.Phase) * Reach); A.Body.Swing(TEXT("leg_R"), FMath::Sin(A.Phase) * Reach); } }
	else A.Body.Trot(A.Phase, Reach, bRuns);

	// Head down to eat, up now and then to look round.
	A.Body.Swing(TEXT("neck"), K.Dip * A.Head + (bEats && K.bBird ? .12f * FMath::Sin(Time * 9.f + A.High) : bEats ? .04f * FMath::Sin(Time * 3.f + A.High) : 0.f));
	if (USceneComponent* Tail = A.Body.Find(TEXT("tail"))) Tail->SetRelativeRotation(FQuat(FVector(0, 0, 1), .22f * FMath::Sin(Time * 2.3f + A.High)));
}
