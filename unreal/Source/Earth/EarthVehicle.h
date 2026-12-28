#pragma once
#include "EarthParts.h"
#include "GameFramework/Pawn.h"
#include "EarthVehicle.generated.h"

/** A car or a bike: the browser game's handling, moved by sweeping its box through the world. The actor stands on the ground and faces +X. */
UCLASS()
class EARTH_API AEarthVehicle : public APawn
{
	GENERATED_BODY()
public:
	AEarthVehicle();
	virtual void Tick(float Seconds) override;

	/** Makes `Model` with its wheels on the ground at `Where`, facing `Yaw`. */
	static AEarthVehicle* Make(UWorld* World, const FString& Model, const FVector& Where, float Yaw, float Paint);
	/** For traffic: puts the car somewhere and turns its wheels to match. Degrees, radians, metres. */
	void Glide(const FVector& Where, float Yaw, float Pitch, float Steering, float Metres);
	/** Headlights. They cost something, so only cars near the player have them on. */
	void Shine(bool bOn);
	/** Metres a second, negative in reverse. */
	float Speed() const { return Velocity | FVector2D(GetActorForwardVector()); }
	FString Met;   // what it last ran into, for the log of the test drive
	float SpeedKmh() const { return Velocity.Size() * 3.6f; }

	UPROPERTY() TObjectPtr<class AEarthPlayer> Driver;
	float Boarded = 0;   // when the driver got in, so that one key press does not also get out
	UPROPERTY() TObjectPtr<class UBoxComponent> Box;
	UPROPERTY() TObjectPtr<class USpringArmComponent> Arm;
	UPROPERTY() TObjectPtr<class UCameraComponent> Camera;
	float HalfWidth = 95.f;
	bool bBike = false, bMotor = false, bTraffic = false;   // bMotor: a bike with an engine
	/** For traffic: how far the player is, in metres. */
	void Seen(float Metres) { Parts.Seen(Metres, 60.f); }
	/** Somebody leans on this car with theirs: it gives way slowly, so nobody can be boxed in for good. Metres a second. */
	void Shove(const FVector2D& Way) { if (bTraffic) { Pushed = Way; PushFor = .25f; } else Velocity = Way; }
	FVector2D Pushed = FVector2D::ZeroVector;
	float Rolling = 0;   // metres a second, for cars in traffic
	float PushFor = 0;   // seconds left; AEarthStreets moves cars in traffic

private:
	void Setup(const FString& Model, float Paint);
	void Look(const struct FEarthControls& C, float Seconds);
	void Move(float Throttle, float Turn, bool bBrake, float Seconds);
	void TurnWheels(float Metres);
	float Floor(const FVector2D& At) const;

	FEarthParts Parts, Rider;
	void SeatRider();
	float Pedal = 0;
	UPROPERTY() TObjectPtr<class USpotLightComponent> Beam;
	UPROPERTY() TObjectPtr<USceneComponent> Hull;   // leans and pitches; the box stays level
	FVector2D Velocity = FVector2D::ZeroVector;      // metres a second
	FVector Dry = FVector::ZeroVector;   // the last place out of the water
	float WheelBase = 2.7f, Steer = 0, Fall = 0, Roll = 0, Tilt = 0, Squat = 0, Spin = 0, Idle = 9.f, Height = 0;
	bool bFirstPerson = false, bBus = false;
};
