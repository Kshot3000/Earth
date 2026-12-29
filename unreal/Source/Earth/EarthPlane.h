#pragma once
#include "EarthParts.h"
#include "GameFramework/Pawn.h"
#include "EarthPlane.generated.h"

/** A light plane that the player flies, or an aircraft that crosses the sky by itself. The actor's origin is where the wheels touch, and it faces +X. */
UCLASS()
class EARTH_API AEarthPlane : public APawn
{
	GENERATED_BODY()
public:
	AEarthPlane();
	virtual void Tick(float Seconds) override;

	/** Makes `Model`, light_plane or airliner, already in the air. */
	static AEarthPlane* Make(UWorld* World, const FString& Model, const FVector& Where, float Yaw, float Paint);

	void SetCruise(float MetresASecond) { Speed = MetresASecond; }
	float SpeedKmh() const { return Speed * 3.6f; }
	bool InAir() const { return bInAir; }
	/** Metres above the ground. */
	float Above() const { return High; }
	/** A short line for the screen, such as a stall warning. */
	FString Note() const;

	UPROPERTY() TObjectPtr<class AEarthPlayer> Pilot;
	float Boarded = 0;
	bool bTraffic = false;
	UPROPERTY() TObjectPtr<class USpringArmComponent> Arm;
	UPROPERTY() TObjectPtr<class UCameraComponent> Camera;

private:
	void Fly(const struct FEarthControls& C, float Seconds);
	void Look(const struct FEarthControls& C, float Seconds);
	void Again(const FString& Why);

	FEarthParts Parts;
	float Speed = 46.f, Throttle = .7f, Pitch = .03f, Roll = 0, Heading = 0, High = 0, Spin = 0, Idle = 9.f, NoteFor = 0;   // metres a second and radians
	bool bInAir = true, bStall = false, bFirstPerson = false;
	FString Said;
};

/** Now and then sends an airliner or a light plane over the city. */
UCLASS()
class EARTH_API AEarthAir : public AActor
{
	GENERATED_BODY()
public:
	AEarthAir();
	virtual void Tick(float Seconds) override;
private:
	TArray<TWeakObjectPtr<AEarthPlane>> Planes;
	float Wait = 3.f;
};
