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
	/** Share of the sky under cloud, 0 to 1, and how far one can see in metres. Takes effect with the next SetSun. */
	void SetWeather(float Cloud, float Visibility);

	UPROPERTY() TObjectPtr<class UDirectionalLightComponent> Sun;
	UPROPERTY() TObjectPtr<class UDirectionalLightComponent> Moon;
	UPROPERTY() TObjectPtr<class USkyLightComponent> Light;
	UPROPERTY() TObjectPtr<class USkyAtmosphereComponent> Air;
	UPROPERTY() TObjectPtr<class UVolumetricCloudComponent> Clouds;
	UPROPERTY() TObjectPtr<class UExponentialHeightFogComponent> Haze;
	UPROPERTY() TObjectPtr<class UPostProcessComponent> Post;

private:
	void LookOfClouds();
	/** Thick cloud, from 0 below half cover to 1 when the sky is grey from edge to edge. */
	float Grey() const { return FMath::SmoothStep(.55f, .95f, Overcast); }
	float Overcast = .15f, Shown = -1.f, Cover = 0, Dense = 0;
	bool bCover = false, bDense = false;
	UPROPERTY() TObjectPtr<class UMaterialInterface> CloudBase;
	UPROPERTY() TObjectPtr<class UMaterialInstanceDynamic> CloudLook;
};
