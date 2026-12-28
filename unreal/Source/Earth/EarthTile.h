#pragma once
#include "GameFramework/Actor.h"
#include "EarthTile.generated.h"

class FJsonObject;
class FJsonValue;

/** A street from a tile file. Centimetres, X east, Y south, Z up. */
struct FEarthRoad
{
	FString Class, Name, From, To;
	float Width = 0;
	int32 OneWay = 0, Kmh = 0, Level = 0;
	int32 Control[2] = { 0, 0 };   // 0 none, 1 signal, 2 stop, at each end
	TArray<FVector2D> Line;
};

/** One square of the map, 1.8 km wide: its ground, its buildings and everything that stands on it. It can come and go on its own. */
UCLASS()
class EARTH_API AEarthTile : public AActor
{
	GENERATED_BODY()
public:
	AEarthTile();
	/** Reads Content/City/<Name>.json and shows it. Models that are not imported go into Missing. */
	bool Load(const FString& Name, TSet<FString>& Missing);
	/** Content/City/<Name>.json, or nothing. */
	static TSharedPtr<FJsonObject> Read(const FString& Name);
	static FVector Vec(const TArray<TSharedPtr<FJsonValue>>& A);
	/** On everything you can stand on. */
	static const TCHAR* GroundTag;

	FString Id;
	FBox2D Area = FBox2D(ForceInit);
	TArray<FEarthRoad> Roads;
	int32 Placed = 0;

private:
	void Place(const FString& Model, const FVector& At, float Yaw, const FVector& Scale, uint32 Seed);
	void ShowPlaced(TSet<FString>& Missing);
	class UInstancedStaticMeshComponent* Set(const FString& Model);

	TMap<FString, TArray<FTransform>> Waiting;
	TMap<FString, TArray<float>> Seeds;
};
