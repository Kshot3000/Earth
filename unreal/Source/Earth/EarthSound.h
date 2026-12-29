#pragma once
#include "GameFramework/Actor.h"
#include "EarthSound.generated.h"

class UAudioComponent;
class USoundWave;

/** Everything you hear: wind, rain, the city, birds, waves, your own steps and engine, and the closest cars. Sounds: unreal/Tools/sounds.mjs. */
UCLASS()
class EARTH_API AEarthSound : public AActor
{
	GENERATED_BODY()
public:
	AEarthSound();
	virtual void BeginPlay() override;
	virtual void Tick(float Seconds) override;

	/** The switch in the pause menu. */
	static bool bOn;

private:
	USoundWave* Wave(const FString& Name, bool bLoop);
	UAudioComponent* Player(USoundWave* Sound, float Reach);
	/** Fades a loop towards a loudness and a pitch. It stops when it is silent. */
	void Set(const FString& Name, float Loud, float Pitch = 1);
	static void Turn(UAudioComponent* C, float Loud, float Pitch, float Seconds);
	void Once(const FString& Name, float Loud, float Pitch = 1);
	/** 0 far from open water, 1 next to it. */
	float Shore(const FVector& Eye) const;

	UPROPERTY() TMap<FString, TObjectPtr<UAudioComponent>> Loops;
	UPROPERTY() TArray<TObjectPtr<USoundWave>> Waves;   // keeps them in memory
	TMap<FString, USoundWave*> Shots;
	UPROPERTY() TArray<TObjectPtr<UAudioComponent>> Engines;   // for the closest cars
	TArray<TWeakObjectPtr<class AEarthVehicle>> Heard;
	TWeakObjectPtr<APawn> Before;
	FVector Was = FVector::ZeroVector;
	float Step = 0, Dt = 0, Scan = 0, Water = 0, Speed = 0, Pull = 0;
	int32 Gear = 0;
};
