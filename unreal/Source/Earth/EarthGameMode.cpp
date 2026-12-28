#include "EarthGameMode.h"
#include "EarthCity.h"
#include "EarthShots.h"
#include "EarthSky.h"
#include "Engine/World.h"
#include "GameFramework/DefaultPawn.h"

AEarthGameMode::AEarthGameMode()
{
	DefaultPawnClass = ADefaultPawn::StaticClass();   // Flies through everything. The walking player replaces it.
}

void AEarthGameMode::InitGame(const FString& MapName, const FString& Options, FString& ErrorMessage)
{
	Super::InitGame(MapName, Options, ErrorMessage);
	Sky = GetWorld()->SpawnActor<AEarthSky>();
	City = GetWorld()->SpawnActor<AEarthCity>();
	City->Load();   // Before the player arrives, so that there is ground to stand on.
}

void AEarthGameMode::StartPlay()
{
	Super::StartPlay();
	if (AEarthShots::Wanted()) GetWorld()->SpawnActor<AEarthShots>();
}

APawn* AEarthGameMode::SpawnDefaultPawnFor_Implementation(AController* NewPlayer, AActor* StartSpot)
{
	FActorSpawnParameters P;
	P.Instigator = GetInstigator();
	P.ObjectFlags |= RF_Transient;
	P.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	return GetWorld()->SpawnActor<APawn>(GetDefaultPawnClassForController(NewPlayer), City->Spawn + FVector(0, 0, 200), FRotator(0, -90, 0), P);
}
