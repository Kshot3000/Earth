#pragma once
#include "GameFramework/GameModeBase.h"
#include "EarthGameMode.generated.h"

/** Starts the game on an empty map: light, city, player. */
UCLASS()
class EARTH_API AEarthGameMode : public AGameModeBase
{
	GENERATED_BODY()
public:
	AEarthGameMode();
	virtual void InitGame(const FString& MapName, const FString& Options, FString& ErrorMessage) override;
	virtual void StartPlay() override;
	virtual APawn* SpawnDefaultPawnFor_Implementation(AController* NewPlayer, AActor* StartSpot) override;

	UPROPERTY() TObjectPtr<class AEarthSky> Sky;
	UPROPERTY() TObjectPtr<class AEarthCity> City;
	UPROPERTY() TObjectPtr<class AEarthWeather> Weather;
	UPROPERTY() TObjectPtr<class AEarthStreets> Streets;
};
