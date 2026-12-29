#pragma once
#include "GameFramework/Actor.h"
#include "EarthNight.generated.h"

/** Lights under the street lamps closest to the player, after dark. A few real lights move from lamp to lamp. */
UCLASS()
class EARTH_API AEarthNight : public AActor
{
	GENERATED_BODY()
public:
	AEarthNight();
	virtual void BeginPlay() override;
	virtual void Tick(float Seconds) override;
private:
	TArray<FVector> Lamps;
	TArray<int32> Holds;                  // which lamp each light stands at
	UPROPERTY() TArray<TObjectPtr<class USpotLightComponent>> Lights;
	int32 Followed = -1;
	float Scan = 0;
};
