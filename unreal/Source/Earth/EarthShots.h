#pragma once
#include "GameFramework/Actor.h"
#include "InputCoreTypes.h"
#include "EarthShots.generated.h"

/**
 * Takes pictures and measures speed without a person at the keyboard. Started by scripts/shots.sh:
 *   -EarthShots="street 0,0,170 0,-90; harbour 9000,-60000,3000 -10,45"
 * Each entry: a name, X,Y,height above the ground in cm, then pitch,yaw. Pictures land in Saved/Shots.
 *   -EarthSnap=6,18,35   pictures of the game as it runs, at those seconds
 *   -EarthKeys=5:MouseX,6:Escape,8:Enter,9:W+   keys pressed at those seconds, + holds the key; each is logged with where the player looks and stands
 */
UCLASS()
class EARTH_API AEarthShots : public AActor
{
	GENERATED_BODY()
public:
	AEarthShots();
	static bool Wanted();
	static bool Snaps();
	virtual void BeginPlay() override;
	virtual void Tick(float Seconds) override;

private:
	struct FShot { FString Name; FVector At; FRotator Look; };
	TArray<FShot> Shots;
	TArray<float> Frames, Times;
	FVector3d Work = FVector3d::ZeroVector;   // game, draw and GPU milliseconds since the last picture
	void Snap(float Seconds);
	struct FPress { float At; FKey Key; bool bHold; };
	TArray<FPress> Keys;
	TArray<FKey> Release;
	void Press();
	int32 Now = -1;
	float Clock = 0;
	bool bTaken = true;
};
