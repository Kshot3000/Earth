#pragma once
#include "GameFramework/Actor.h"
#include "EarthTour.generated.h"

/**
 * -EarthTour=90,120 on the command line: a camera goes once round the whole map at 90 m/s, 120 m above the ground,
 * so that every tile has to come and go. With -EarthTourTo=-11500,500 it goes straight to that point instead, metres east and south of the start.
 * Writes EARTHLOG lines about slow frames and quits.
 */
UCLASS()
class EARTH_API AEarthTour : public AActor
{
	GENERATED_BODY()
public:
	AEarthTour();
	static bool Wanted();
	virtual void BeginPlay() override;
	virtual void Tick(float Seconds) override;
private:
	TArray<FVector2D> Stops;
	FVector2D Spot = FVector2D::ZeroVector;
	float Speed = 90, High = 120, Clock = 0, Z = 0, Yaw = 0;   // metres a second, metres
	int32 Next = 0;
	TArray<float> Frames;
};
