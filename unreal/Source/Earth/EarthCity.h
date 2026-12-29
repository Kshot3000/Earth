#pragma once
#include "GameFramework/Actor.h"
#include "EarthCity.generated.h"

struct FEarthRoad;
class AEarthTile;

/** The map: which tiles there are, and which of them are there now. They come and go as the player moves. See docs/STREAMING.md. */
UCLASS()
class EARTH_API AEarthCity : public AActor
{
	GENERATED_BODY()
public:
	AEarthCity();
	virtual void Tick(float Seconds) override;
	/** Reads Content/City/city.json and loads the tiles round the start. */
	bool Load();
	/** Loads the tiles round a point at once. The game waits. For the start and for jumps. */
	void Need(const FVector2D& At);
	/** Height of the ground, or of whatever stands there when bGroundOnly is false. Only where tiles are loaded. */
	float GroundAt(const FVector2D& At, bool bGroundOnly = true) const;

	/** Every tile that is completely there now, and every street of those. */
	void EachTile(TFunctionRef<void(const AEarthTile&)> Do) const;
	void EachRoad(TFunctionRef<void(const FEarthRoad&)> Do) const;
	/** The tile with this name, if it is completely there. */
	const AEarthTile* Tile(const FString& Id) const;
	int32 Changes = 0;   // goes up when a tile is ready or starts to leave

	FVector Spawn = FVector::ZeroVector;
	float WaterLevel = 0;
	FBox2D Area = FBox2D(ForceInit);   // the whole map, loaded or not
	FString Doing, Before;             // work on tiles in this frame and in the last one, for the log

private:
	/** Stand: a flat square that is there while nothing else is. Distant: the light mesh of the tile and its leaves. */
	struct FSquare
	{
		FString Id;
		FBox2D Box;
		bool bLake = false, bAsked = false;
		class UStaticMeshComponent* Stand = nullptr;
		class UStaticMeshComponent* Distant[2] = { nullptr, nullptr };
		TSharedPtr<struct FStreamableHandle> Loading;
	};

	void Horizon();
	class UStaticMeshComponent* Flat(const TCHAR* Material, const FBox2D& Box, double Z);
	AEarthTile* Open(const FSquare& S);
	void Arrived(FSquare& S, AEarthTile& T);
	/** Brings or takes the light mesh of a tile. True when it did something that takes time. */
	bool Distance(FSquare& S, double D);
	/** Shows the best there is: the tile, its light mesh or a flat square. */
	void Show(FSquare& S);

	TArray<FSquare> Squares;
	UPROPERTY() TMap<FString, TObjectPtr<AEarthTile>> Tiles;
};
