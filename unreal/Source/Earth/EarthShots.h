#pragma once
#include "GameFramework/Actor.h"
#include "EarthShots.generated.h"

/**
 * Takes pictures and measures speed without a person at the keyboard. Started by scripts/shots.sh:
 *   -EarthShots="street 0,0,170 0,-90; harbour 9000,-60000,3000 -10,45"
 * Each entry: a name, X,Y,height above the ground in cm, then pitch,yaw. Pictures land in Saved/Shots.
 */
UCLASS()
class EARTH_API AEarthShots : public AActor
{
	GENERATED_BODY()
public:
	AEarthShots();
	static bool Wanted();
	virtual void BeginPlay() override;
	virtual void Tick(float Seconds) override;

private:
	struct FShot { FString Name; FVector At; FRotator Look; };
	TArray<FShot> Shots;
	TArray<float> Frames;
	int32 Now = -1;
	float Clock = 0;
	bool bTaken = true;
};
