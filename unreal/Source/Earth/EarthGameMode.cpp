#include "EarthGameMode.h"
#include "EarthAnimals.h"
#include "EarthCity.h"
#include "EarthHUD.h"
#include "EarthNight.h"
#include "EarthPlane.h"
#include "EarthPlayer.h"
#include "EarthPrecipitation.h"
#include "EarthShots.h"
#include "EarthSky.h"
#include "EarthSound.h"
#include "EarthStreets.h"
#include "EarthTile.h"
#include "EarthTour.h"
#include "EarthWeather.h"
#include "Engine/World.h"
#include "GameFramework/DefaultPawn.h"

AEarthGameMode::AEarthGameMode()
{
	// Pictures use a free camera that flies through everything.
	DefaultPawnClass = AEarthShots::Wanted() || AEarthTour::Wanted() ? ADefaultPawn::StaticClass() : AEarthPlayer::StaticClass();
	HUDClass = AEarthHUD::StaticClass();
}

void AEarthGameMode::InitGame(const FString& MapName, const FString& Options, FString& ErrorMessage)
{
	Super::InitGame(MapName, Options, ErrorMessage);
	Sky = GetWorld()->SpawnActor<AEarthSky>();
	Weather = GetWorld()->SpawnActor<AEarthWeather>();
	City = GetWorld()->SpawnActor<AEarthCity>();
	City->Load();   // Before the player arrives, so that there is ground to stand on.
	Streets = GetWorld()->SpawnActor<AEarthStreets>();
	Night = GetWorld()->SpawnActor<AEarthNight>();
	Animals = GetWorld()->SpawnActor<AEarthAnimals>();
	GetWorld()->SpawnActor<AEarthPrecipitation>();
	if (!AEarthShots::Wanted() && !AEarthTour::Wanted()) { GetWorld()->SpawnActor<AEarthAir>(); GetWorld()->SpawnActor<AEarthSound>(); }
}

void AEarthGameMode::StartPlay()
{
	Super::StartPlay();
	if (AEarthShots::Wanted() || AEarthShots::Snaps()) GetWorld()->SpawnActor<AEarthShots>();
	if (AEarthTour::Wanted()) GetWorld()->SpawnActor<AEarthTour>();
}

APawn* AEarthGameMode::SpawnDefaultPawnFor_Implementation(AController* NewPlayer, AActor* StartSpot)
{
	FActorSpawnParameters P;
	P.Instigator = GetInstigator();
	P.ObjectFlags |= RF_Transient;
	P.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	FVector Spot = City->Spawn;
	float Yaw = -90.f;
	if (!AEarthShots::Wanted()) FindStart(Spot, Yaw);
	APawn* Pawn = GetWorld()->SpawnActor<APawn>(GetDefaultPawnClassForController(NewPlayer), Spot + FVector(0, 0, 200), FRotator(0, Yaw, 0), P);
	if (AEarthPlayer* Player = Cast<AEarthPlayer>(Pawn)) Player->Facing = Yaw;
	return Pawn;
}

bool AEarthGameMode::FindStart(FVector& Spot, float& Yaw) const
{
	static const TSet<FString> Kinds = { TEXT("primary"), TEXT("secondary"), TEXT("tertiary"), TEXT("residential"), TEXT("unclassified") };
	struct FTry { FVector2D From, Way; double Far; };
	TArray<FTry> Tries;
	const FVector2D Near(Spot);
	City->EachRoad([&](const FEarthRoad& R) { if (R.Level == 0 && Kinds.Contains(R.Class)) for (int32 I = 1; I < R.Line.Num(); ++I)
	{
		const FVector2D A = R.Line[I - 1], B = R.Line[I], Way = (B - A).GetSafeNormal(), Right(-Way.Y, Way.X);
		const double Long = FVector2D::Distance(A, B), Side = R.Width / 2 + 265;   // the middle of the sidewalk, as in AEarthStreets
		if (Long < 7000) continue;
		for (const double S : { 1.0, -1.0 })
		{
			const FVector2D P = A + Way * (Long * .25) + Right * (Side * S), Q = B - Way * (Long * .25) + Right * (Side * S);
			Tries.Add({ P, Way, (P - Near).Size() });
			Tries.Add({ Q, -Way, (Q - Near).Size() });
		}
	} });
	Tries.Sort([](const FTry& A, const FTry& B) { return A.Far < B.Far; });
	const FCollisionObjectQueryParams Still(ECC_WorldStatic);
	for (int32 I = 0; I < FMath::Min(60, Tries.Num()); ++I)
	{
		const FTry& T = Tries[I];
		const FVector2D End = T.From + T.Way * 3000.0;
		const FVector A(T.From, City->GroundAt(T.From) + 130), B(End, City->GroundAt(End) + 130);
		FHitResult Hit;
		if (I < 59 && I < Tries.Num() - 1 && GetWorld()->SweepSingleByObjectType(Hit, A, B, FQuat::Identity, Still, FCollisionShape::MakeSphere(45.f))) continue;
		Spot = A - FVector(0, 0, 130);
		Yaw = FMath::RadiansToDegrees(FMath::Atan2(T.Way.Y, T.Way.X));
		return true;
	}
	return false;
}
