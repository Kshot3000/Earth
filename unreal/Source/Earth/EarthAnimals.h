#pragma once
#include "EarthParts.h"
#include "EarthTile.h"
#include "GameFramework/Actor.h"
#include "EarthAnimals.generated.h"

/** What one kind of animal is like. */
struct FEarthAnimalKind
{
	const TCHAR* Name;
	float Seen;                  // metres: closer than this they are there
	float Walk, Run;             // metres a second
	float Shy;                   // metres they keep from someone on foot
	float Stride;                // metres one stride takes, for birds: wing beats a second
	float Hop;                   // metres it leaves the ground while running
	float Dip;                   // radians the neck goes down to eat
	float Day, Dusk, Dark;       // how many of the homes have someone out at that hour, 0 to 1
	float Cold;                  // below so many degrees Celsius they stay in the barn or the nest
	bool bBird, bSwims, bSoars, bClimbs;
};

/**
 * The animals round the player. The tiles say where each kind lives; hour, cold and rain say who is out.
 * They eat, wander and rest, keep away from people and cars, and nothing can hurt them. Metres inside, unless it says centimetres.
 * A kind without a model stays away. -EarthAnimals=all brings out every home within sight at any hour, up to the animal cap.
 */
UCLASS()
class EARTH_API AEarthAnimals : public AActor
{
	GENERATED_BODY()
public:
	AEarthAnimals();
	virtual void BeginPlay() override;
	virtual void Tick(float Seconds) override;

private:
	enum class EDo : uint8 { Eat, Go, Flee, Fly, Land, Leave, Climb };

	struct FAnimal
	{
		TWeakObjectPtr<AActor> Holder;
		FEarthParts Body;
		EDo Do = EDo::Eat;
		FVector2D Spot = FVector2D::ZeroVector, Goal = FVector2D::ZeroVector;
		float Ground = 0, Under = 0;   // centimetres: the ground it is shown on, and the ground found last
		float Up = 0, High = 12;       // metres above it, and how high it likes to fly
		float Yaw = 0, Roll = 0, V = 0, Phase = 0, Head = 0, Wait = 0, Air = 0, Look = 0;   // Air: seconds in the air so far
		float Turns = 1;               // which way it circles
		bool bWings = false;
	};
	struct FDen
	{
		FEarthHome Home;
		const FEarthAnimalKind* Kind = nullptr;
		FVector2D At = FVector2D::ZeroVector;
		float Reach = 5, Luck = 0;     // Luck: 0 to 1, always the same for this home
		int32 Due = 0;                 // still to come
		double Rest = 0;               // nobody comes back before this time
		bool bOut = false;
		TArray<FAnimal> Animals;
	};

	void Follow(const class AEarthCity& City);
	void Look(const FVector2D& Me);
	void Empty(FDen& D);
	void Bring(FDen& D, const class AEarthCity& City);
	void Move(FDen& D, float Dt, const FVector2D& Me, const class AEarthCity& City);
	void Startle(FDen& D, FAnimal& A, const FVector2D& Me, const class AEarthCity& City);
	void Wings(FAnimal& A, bool bOpen) const;
	void Pose(const FEarthAnimalKind& K, FAnimal& A, float Dt, float Far) const;
	/** Nothing stands here, and it is neither water nor a cliff seen from Height. */
	static bool Open(const class AEarthCity& City, const FVector2D& P, float Height);
	static FVector2D Within(const FDen& D);
	static FVector2D Wander(const FDen& D, const FAnimal& A, const class AEarthCity& City);

	TMap<FString, TArray<FDen>> Dens;   // by tile
	TSet<FString> Known;                // kinds with a model
	int32 Followed = -1, Count = 0;
	float Scan = 0, Danger = 1;         // Danger: how much farther than usual they keep away right now
	bool bAll = false, bCalm = false;   // bCalm: a camera frightens nobody
	UPROPERTY() TArray<TObjectPtr<UObject>> Ready;
};
