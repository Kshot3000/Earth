#pragma once
#include "GameFramework/Actor.h"
#include "EarthCity.generated.h"

struct FEarthRoad;

/** Ground, buildings and everything placed on it, in tiles, from the files that tools/unreal/export.mjs made. */
UCLASS()
class EARTH_API AEarthCity : public AActor
{
	GENERATED_BODY()
public:
	AEarthCity();
	/** Reads Content/City/city.json and all its tiles. */
	bool Load();
	/** Height of the ground, or of whatever stands there when bGroundOnly is false. */
	float GroundAt(const FVector2D& At, bool bGroundOnly = true) const;

	FVector Spawn = FVector::ZeroVector;
	float WaterLevel = 0;
	/** Every street of the tiles that are there now. */
	void EachRoad(TFunctionRef<void(const FEarthRoad&)> Do) const;
	FBox2D Area = FBox2D(ForceInit);   // what the tiles cover

private:
	void Horizon();
	UPROPERTY() TMap<FString, TObjectPtr<class AEarthTile>> Tiles;
};
