#pragma once
#include "Async/Future.h"
#include "GameFramework/Actor.h"
#include "EarthTile.generated.h"

class FJsonObject;
class FJsonValue;

/** A street from a tile file. Centimetres, X east, Y south, Z up. */
struct FEarthRoad
{
	FString Class, Name, From, To;
	float Width = 0, Back[2] = { 0, 0 };   // Back: how far a lane stops short of the junction at each end
	int32 OneWay = 0, Kmh = 0, Level = 0;
	int32 Control[2] = { 0, 0 };   // 0 none, 1 signal, 2 stop, at each end
	int32 Node[2] = { 0, 0 };
	bool bWalk = false;
	TArray<FVector2D> Line;
};

struct FEarthSignal { FVector At; float Yaw = 0; int32 Node = 0, Axis = 0; float Arm = 0; };

/** A place where animals live: the middle, how far they stray in centimetres, and how many. See tools/unreal/animals.mjs. */
struct FEarthHome { FString Kind; FVector At = FVector::ZeroVector; float Reach = 0; int32 Count = 1; };

/** What a tile file says. Read on another thread. */
struct FEarthTileData
{
	struct FPlaced { TArray<FTransform> At; TArray<float> Seeds; };
	FVector Origin = FVector::ZeroVector;
	TMap<FString, FPlaced> Placed;   // by model
	TArray<FEarthRoad> Roads;
	TArray<FEarthSignal> Signals;
	TArray<FTransform> Lamps;
	TArray<FEarthHome> Homes;
};

/**
 * One square of the map, 1.8 km wide: its ground, its buildings and everything that stands on it.
 * It comes and goes in small steps, so that the game never waits: read the file, load the meshes, show the ground, show the rest.
 */
UCLASS()
class EARTH_API AEarthTile : public AActor
{
	GENERATED_BODY()
public:
	AEarthTile();
	/** Starts reading. Nothing shows until Step is called. */
	void Begin(const FString& Name);
	/** Does the next small piece of work. False when there is nothing to do at the moment. */
	bool Step();
	/** Everything at once. The game waits. */
	void Finish();
	/** Starts taking it away, also in steps. */
	void Leave();

	bool IsReady() const { return Stage == EStage::Ready; }
	bool IsLeaving() const { return Stage == EStage::Leaving || Stage == EStage::Gone; }
	bool IsGone() const { return Stage == EStage::Gone; }
	const FEarthTileData& Info() const { return *Data; }   // only when ready

	/** Content/City/<Name>.json, or nothing. */
	static TSharedPtr<FJsonObject> Read(const FString& Name);
	static FVector Vec(const TArray<TSharedPtr<FJsonValue>>& A);
	/** On everything you can stand on. */
	static const TCHAR* GroundTag;

	FString Id, Doing;             // Doing: the last piece of work, for the log
	TArray<FString> Missing;       // models that are not imported
	int32 Placed = 0;
	double Began = 0, Longest = 0; // seconds
	FString LongestWas;

private:
	enum class EStage : uint8 { Read, List, Load, Ground, Things, Ready, Leaving, Gone };

	static TSharedPtr<FEarthTileData> ReadData(const FString& Name);
	void List();
	bool Look();
	void ShowPart(const FString& Part);
	void ShowThings();
	void Keep(class UPrimitiveComponent* C);

	EStage Stage = EStage::Gone;
	TFuture<TSharedPtr<FEarthTileData>> Reading;
	TSharedPtr<FEarthTileData> Data;
	TSharedPtr<struct FStreamableHandle> Meshes;
	TArray<FString> Parts, Models;       // what there are meshes for
	TArray<FSoftObjectPath> Wanted;
	int32 Next = 0, Done = 0;
	bool bAtOnce = false;
	UPROPERTY() TArray<TObjectPtr<class UPrimitiveComponent>> Shown;
	UPROPERTY() TObjectPtr<class UInstancedStaticMeshComponent> Set;
};
