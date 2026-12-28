#pragma once
#include "EarthParts.h"
#include "GameFramework/Character.h"
#include "EarthPlayer.generated.h"

/** The player on foot: walks, runs, jumps, swims, and gets into whatever is parked nearby. */
UCLASS()
class EARTH_API AEarthPlayer : public ACharacter
{
	GENERATED_BODY()
public:
	AEarthPlayer();
	virtual void BeginPlay() override;
	virtual void Tick(float Seconds) override;
	virtual void PossessedBy(AController* NewController) override;

	/** Stands the player beside a vehicle again. */
	void StepOut(class AEarthVehicle* From);
	/** Back on the sidewalk closest to where the plane is. */
	void LeavePlane(class AEarthPlane* From);
	/** Short line for the screen, such as what E would do now. */
	FString Prompt;
	/** Which way to look at the start, in degrees. */
	float Facing = 0;

	UPROPERTY() TObjectPtr<class USpringArmComponent> Arm;
	UPROPERTY() TObjectPtr<class UCameraComponent> Camera;

private:
	void Swim(float Seconds);
	void Animate(float Seconds);
	void LookForRide(float Reach = 320.f);
	void Ride(class AEarthVehicle* Vehicle);
	void TakePlane();
	void Hide();
	class AEarthCity* City() const;
	class AEarthStreets* Streets() const;

	FEarthParts Body;
	float SteppedOut = -1.f;
	float Phase = 0, Stride = 0, Scan = 0;
	bool bFirstPerson = false, bSwimming = false, bFaced = false;

	TWeakObjectPtr<class AEarthVehicle> NearVehicle;
	TWeakObjectPtr<class UInstancedStaticMeshComponent> NearSet;   // a parked car that is still part of the city
	int32 NearIndex = INDEX_NONE;
};
