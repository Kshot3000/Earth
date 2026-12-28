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

	Moon = CreateDefaultSubobject<UDirectionalLightComponent>("Moon");
	Moon->SetupAttachment(RootComponent);
	Moon->SetMobility(EComponentMobility::Movable);
	Moon->SetIntensity(0.f);
	Moon->SetLightColor(FLinearColor(.75f, .85f, 1.f));
	Moon->SetAtmosphereSunLight(true);
	Moon->SetAtmosphereSunLightIndex(1);
	Moon->SetWorldRotation(FRotator(-48, 30, 0));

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
	// The atmosphere reddens and dims a low sun by itself. Thick cloud takes most of the direct light.
	const float Up = FMath::Clamp((Elevation + 1.f) / 2.f, 0.f, 1.f), Through = FMath::Lerp(1.f, .06f, FMath::Clamp((Overcast - .5f) / .45f, 0.f, 1.f));
	Sun->SetIntensity(75000.f * Up * Through);
	// The eye does not open wide by day, or a wall in the sun turns into a white patch.
	Post->Settings.AutoExposureMinBrightness = FMath::Lerp(-2.f, FMath::Lerp(11.4f, 7.5f, FMath::Clamp((Overcast - .5f) / .45f, 0.f, 1.f)), FMath::Clamp((Elevation + 4.f) / 14.f, 0.f, 1.f));
	Moon->SetIntensity(.3f * FMath::Clamp((-4.f - Elevation) / 4.f, 0.f, 1.f) * Through);
}

void AEarthSky::SetWeather(float Cloud, float Visibility)
{
	Overcast = FMath::Clamp(Cloud, 0.f, 1.f);
	Clouds->SetVisibility(Overcast > .08f);
	Haze->SetFogDensity(FMath::Clamp(.004f * 20000.f / FMath::Max(150.f, Visibility), .002f, .5f));
}
