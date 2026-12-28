#pragma once
#include "GameFramework/Actor.h"
#include "EarthSky.generated.h"

/** Sun, sky, clouds, haze and exposure. SetSun is all that the clock and the live weather need to drive. */
UCLASS()
class EARTH_API AEarthSky : public AActor
{
	GENERATED_BODY()
public:
	AEarthSky();
	/** Degrees above the horizon, and compass bearing the sun stands at (0 north, 90 east). */
	void SetSun(float Elevation, float Bearing);

	UPROPERTY() TObjectPtr<class UDirectionalLightComponent> Sun;
	UPROPERTY() TObjectPtr<class USkyLightComponent> Light;
	UPROPERTY() TObjectPtr<class USkyAtmosphereComponent> Air;
	UPROPERTY() TObjectPtr<class UVolumetricCloudComponent> Clouds;
	UPROPERTY() TObjectPtr<class UExponentialHeightFogComponent> Haze;
	UPROPERTY() TObjectPtr<class UPostProcessComponent> Post;
};
