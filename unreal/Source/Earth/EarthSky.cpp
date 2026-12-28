#include "EarthSky.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Components/PostProcessComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/VolumetricCloudComponent.h"
#include "Materials/MaterialInterface.h"
#include "UObject/ConstructorHelpers.h"

AEarthSky::AEarthSky()
{
	RootComponent = CreateDefaultSubobject<USceneComponent>("Root");
	Sun = CreateDefaultSubobject<UDirectionalLightComponent>("Sun");
	Sun->SetupAttachment(RootComponent);
	Sun->SetMobility(EComponentMobility::Movable);
	Sun->SetIntensity(75000.f);          // lux
	Sun->SetAtmosphereSunLight(true);
	Sun->bCastShadowsOnAtmosphere = true;

	Air = CreateDefaultSubobject<USkyAtmosphereComponent>("Air");
	Air->SetupAttachment(RootComponent);

	Light = CreateDefaultSubobject<USkyLightComponent>("Light");
	Light->SetupAttachment(RootComponent);
	Light->SetMobility(EComponentMobility::Movable);
	Light->SourceType = SLS_CapturedScene;
	Light->bRealTimeCapture = true;
	Light->bLowerHemisphereIsBlack = false;

	Haze = CreateDefaultSubobject<UExponentialHeightFogComponent>("Haze");
	Haze->SetupAttachment(RootComponent);
	Haze->SetRelativeLocation(FVector(0, 0, 17600));   // lake level
	Haze->FogDensity = .004f;
	Haze->FogHeightFalloff = .02f;

	Clouds = CreateDefaultSubobject<UVolumetricCloudComponent>("Clouds");
	Clouds->SetupAttachment(RootComponent);
	static ConstructorHelpers::FObjectFinder<UMaterialInterface> Cloud(TEXT("/Engine/EngineSky/VolumetricClouds/m_SimpleVolumetricCloud_Inst"));
	if (Cloud.Succeeded()) Clouds->SetMaterial(Cloud.Object);

	Post = CreateDefaultSubobject<UPostProcessComponent>("Post");
	Post->SetupAttachment(RootComponent);
	Post->bUnbound = true;
	FPostProcessSettings& P = Post->Settings;
	P.bOverride_AutoExposureMinBrightness = P.bOverride_AutoExposureMaxBrightness = true;
	P.AutoExposureMinBrightness = -2.f;   // EV100: a street at night
	P.AutoExposureMaxBrightness = 15.f;   // EV100: snow in the sun
	P.bOverride_MotionBlurAmount = true; P.MotionBlurAmount = .25f;

	SetSun(32.f, 200.f);
}

void AEarthSky::SetSun(float Elevation, float Bearing)
{
	// X is east and Y is south, so a bearing of 0 (north) is yaw -90. Light travels away from the sun.
	Sun->SetWorldRotation(FRotator(-Elevation, Bearing - 90.f + 180.f, 0));
}
