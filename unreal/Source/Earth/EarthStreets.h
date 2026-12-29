#pragma once
#include "EarthParts.h"
#include "GameFramework/Actor.h"
#include "EarthStreets.generated.h"

/** Traffic, people on the sidewalks and working signals round the player. Nobody here gets hurt: drivers stop and people step aside. Metres inside. */
UCLASS()
class EARTH_API AEarthStreets : public AActor
{
	GENERATED_BODY()
public:
	AEarthStreets();
	virtual void BeginPlay() override;
	virtual void Tick(float Seconds) override;

	/** Is somebody close enough to talk to? */
	bool Someone(const FVector& Near) const { return Closest(Near) != INDEX_NONE; }
	/** Greets the closest person. False when nobody is there. */
	bool Talk(const FVector& Near);
	FString Saying() const { return SayFor > 0 ? Words : FString(); }
	int32 CarCount() const { return Cars.Num(); }
	int32 PeopleCount() const { return People.Num(); }

	/** Starts a route in the closest lane. Gives a spot on it, on the ground, and the way traffic runs there. */
	bool BeginRoute(const FVector& Near, FVector& Spot, float& Yaw);
	/** The point of the route so many metres past Me. The route goes on through junctions. */
	FVector2D RouteAhead(const FVector& Me, float Metres);

private:
	struct FStreet
	{
		TArray<FVector2D> Line;
		TArray<double> Along;                 // distance from the start to each point
		FString Ends[2];
		float Width = 8, Kmh = 0, Back[2] = { 0, 0 };
		int32 OneWay = 0, Control[2] = { 0, 0 }, Node[2] = { 0, 0 };
		bool bCars = false, bWalk = false, bMotorway = false, bLink = false, bParking = false;   // bParking: cars stand along the curb
		double Length() const { return Along.Last(); }
	};
	struct FEnd { int32 Street; int32 End; };
	struct FCar
	{
		TWeakObjectPtr<class AEarthVehicle> Body;
		int32 Street = 0, Way = 1;
		TArray<FVector2D> Path;
		TArray<double> Along;
		FVector2D Spot = FVector2D::ZeroVector;
		float S = 0, V = 6, Wait = 0, Turn = 0, Yaw = 0, Steer = 0, Z = 0, Z0 = 0, Z1 = 0, Pitch = 0;   // Z0 and Z1: the road under the back and the front
		float Jam = 0, Free = 0;   // seconds stuck behind a car that comes from elsewhere, seconds of not waiting for such cars
		float Half = 2.4f, Held = 0, Reverse = 0, Aside = 0, Goal = 0, Shift = 0;   // getting round the player's car: seconds held up, metres to back up, seconds to keep to the side, metres to the right
		bool bCleared = false, bGone = false;
	};
	struct FWalker
	{
		TWeakObjectPtr<AActor> Holder;
		FEarthParts Body;
		int32 Street = 0, Way = 1, Side = 1;
		FVector2D Spot = FVector2D::ZeroVector, Dodge = FVector2D::ZeroVector;
		float S = 0, V = 1.3f, Yaw = 0, Z = 0, Phase = 0, Stride = 1, Scare = 0, Chat = 0;
		bool bJogs = false;
		FEarthParts Dog;         // on the left, on a leash
		float DogStep = 0;
	};
	struct FSignal { FVector Base; float Yaw; int32 Node, Axis; float Arm; int32 Shown = -1; UPrimitiveComponent* Bulbs[2] = { nullptr, nullptr }; };

	/** What came with one tile. */
	struct FQuarter { TArray<int32> Streets; TArray<FSignal> Signals; TArray<TWeakObjectPtr<UPrimitiveComponent>> Shown; };

	bool Follow();
	void Add(const class AEarthTile& Tile);
	void Forget(const FString& Tile);
	void MakeSignals(FQuarter& Q);
	void ShowSignals();
	static int32 SignalState(int32 Node, int32 Axis, float Time);   // 0 green, 1 amber, 2 red
	static TArray<float> Lanes(const FStreet& R);
	static double Nearest(const FCar& C, const FVector2D& P, double From, double To);
	static TArray<double> Measure(const TArray<FVector2D>& P);
	static FVector2D On(const TArray<FVector2D>& P, const TArray<double>& Along, double S, FVector2D* Heading = nullptr);
	TArray<FVector2D> LanePath(const FStreet& R, int32 Way, float Off) const;
	void AddCar(const FVector2D& Me, float Min);
	bool NextStreet(FCar& C);
	void MoveCars(float Dt, const FVector2D& Me);
	void AddWalker(const FVector2D& Me, float Min);
	void MovePeople(float Dt, const FVector2D& Me);
	FVector2D WalkTarget(const FWalker& W) const;
	int32 Closest(const FVector& Near) const;
	float Floor(const FVector2D& P, float NearZ) const;

	TSparseArray<FStreet> Streets;   // numbers stay the same when others go
	TMap<FString, FQuarter> Quarters;
	int32 Followed = -1;
	TMap<FString, TArray<FEnd>> Nodes;
	TArray<int32> CarPool, WalkPool;
	TArray<FCar> Cars;
	FCar Route;
	TArray<FWalker> People;
	UPROPERTY() TArray<TObjectPtr<class UMaterialInstanceDynamic>> Glow;
	UPROPERTY() TArray<TObjectPtr<UObject>> Ready;   // keeps the models of cars and people in memory
	FString Words;
	bool bModelled = false;
	float SayFor = 0, Scan = 0, Clock = 0;
};
