#pragma once
#include "GameFramework/Actor.h"
#include "EarthCity.generated.h"

/** One placed thing from a tile file. Centimetres, X east, Y south, Z up. */
struct FEarthRoad
{
	FString Class, Name, From, To;
	float Width = 0;
	int32 OneWay = 0, Kmh = 0, Level = 0;
	int32 Control[2] = { 0, 0 };   // 0 none, 1 signal, 2 stop, at each end
	TArray<FVector2D> Line;
};

/** Ground, buildings and everything placed on it, from the files that tools/unreal/export.mjs made. */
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
	TArray<FEarthRoad> Roads;
	FBox2D Area = FBox2D(ForceInit);   // what the tiles cover

private:
	void Horizon();
	void LoadTile(const FString& Id);
	class UInstancedStaticMeshComponent* Set(const FString& Model);
	void Place(const FString& Model, const FVector& At, float Yaw, const FVector& Scale, uint32 Seed);

	UPROPERTY() TMap<FString, TObjectPtr<class UInstancedStaticMeshComponent>> Sets;
	TMap<FString, TArray<FTransform>> Waiting;
	TMap<FString, TArray<float>> Seeds;
	TSet<FString> Missing;
};
