#include "EarthSky.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Components/PostProcessComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/VolumetricCloudComponent.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Materials/MaterialInterface.h"
#include "Misc/CommandLine.h"
#include "Misc/Parse.h"
#include "UObject/ConstructorHelpers.h"

DEFINE_LOG_CATEGORY_STATIC(LogEarthSky, Log, All);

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
	Light->SetIntensity(1.3f);            // light that streets and walls throw back into the shade

	Haze = CreateDefaultSubobject<UExponentialHeightFogComponent>("Haze");
	Haze->SetupAttachment(RootComponent);
	Haze->SetRelativeLocation(FVector(0, 0, 17600));   // lake level
	Haze->FogDensity = .004f;
	Haze->FogHeightFalloff = .02f;

	Clouds = CreateDefaultSubobject<UVolumetricCloudComponent>("Clouds");
	Clouds->SetupAttachment(RootComponent);
	static ConstructorHelpers::FObjectFinder<UMaterialInterface> Cloud(TEXT("/Engine/EngineSky/VolumetricClouds/m_SimpleVolumetricCloud_Inst"));
	if (Cloud.Succeeded()) { CloudBase = Cloud.Object; Clouds->SetMaterial(CloudBase); }

	Post = CreateDefaultSubobject<UPostProcessComponent>("Post");
	Post->SetupAttachment(RootComponent);
	Post->bUnbound = true;
	FPostProcessSettings& P = Post->Settings;
	P.bOverride_AutoExposureMinBrightness = P.bOverride_AutoExposureMaxBrightness = true;
	P.AutoExposureMinBrightness = -.5f;   // EV100: a street at night
	P.AutoExposureMaxBrightness = 15.f;   // EV100: snow in the sun
	P.bOverride_MotionBlurAmount = true; P.MotionBlurAmount = .25f;
	// Lifts the shade the way an eye does, without washing out the rest.
	P.bOverride_LocalExposureShadowContrastScale = P.bOverride_LocalExposureHighlightContrastScale = true;
	P.LocalExposureShadowContrastScale = .75f;
	P.LocalExposureHighlightContrastScale = .85f;

	SetSun(32.f, 200.f);
}

void AEarthSky::SetSun(float Elevation, float Bearing)
{
	// X is east and Y is south, so a bearing of 0 (north) is yaw -90. Light travels away from the sun.
	Sun->SetWorldRotation(FRotator(-Elevation, Bearing - 90.f + 180.f, 0));
	// The atmosphere reddens and dims a low sun by itself. Thick cloud takes most of the direct light.
	const float Up = FMath::Clamp((Elevation + 1.f) / 2.f, 0.f, 1.f), Through = FMath::Lerp(1.f, .015f, Grey());
	Sun->SetIntensity(75000.f * Up * Through);
	// The eye does not open wide by day, or a wall in the sun turns into a white patch.
	Post->Settings.AutoExposureMinBrightness = FMath::Lerp(FMath::Lerp(-.5f, 1.3f, Grey()), FMath::Lerp(11.4f, 7.5f, Grey()), FMath::Clamp((Elevation + 4.f) / 14.f, 0.f, 1.f));
	// A grey day is not a bright one, and its colours are deeper than the plain light of the sky leaves them.
	const float Dull = Grey() * Up;
	Post->Settings.bOverride_AutoExposureBias = Post->Settings.bOverride_ColorSaturation = Post->Settings.bOverride_ColorContrast = true;
	Post->Settings.AutoExposureBias = FMath::Lerp(1.f, .35f, Dull);
	Post->Settings.ColorSaturation = FVector4(1, 1, 1, FMath::Lerp(1.05f, 1.22f, Dull));
	Post->Settings.ColorContrast = FVector4(1, 1, 1, FMath::Lerp(1.f, 1.08f, Dull));
	// The game opens with eyes already used to the light. After that they take their time.
	const float Quick = !GetWorld() || GetWorld()->GetTimeSeconds() < 5.f ? 100.f : 0.f;
	Post->Settings.bOverride_AutoExposureSpeedUp = Post->Settings.bOverride_AutoExposureSpeedDown = true;
	Post->Settings.AutoExposureSpeedUp = FMath::Max(3.f, Quick);
	Post->Settings.AutoExposureSpeedDown = FMath::Max(1.5f, Quick);
	Moon->SetIntensity(.3f * FMath::Clamp((-4.f - Elevation) / 4.f, 0.f, 1.f) * Through);
}

void AEarthSky::SetWeather(float Cloud, float Visibility)
{
	Overcast = FMath::Clamp(Cloud, 0.f, 1.f);
	Clouds->SetVisibility(Overcast > .08f);
	if (FMath::Abs(Overcast - Shown) > .01f) { Shown = Overcast; LookOfClouds(); }
	// Haze as bright as the sky behind it. The engine's own value leaves it dark blue: a band over the horizon, and dark fog. -EarthHaze=2,2,2 tries others.
	FLinearColor Glow = FMath::Lerp(FLinearColor(4.f, 3.4f, 2.8f), FLinearColor(6.f, 5.f, 4.f), FMath::Max(Grey(), Visibility < 9000.f ? 1.f : 0.f));
	// A low sun would dye the whole land pink.
	Glow *= FMath::GetMappedRangeValueClamped(FVector2f(0.f, 14.f), FVector2f(.3f, 1.f), -Sun->GetComponentRotation().Pitch);
	FString Given;
	if (FParse::Value(FCommandLine::Get(), TEXT("EarthHaze="), Given, false)) { TArray<FString> N; if (Given.ParseIntoArray(N, TEXT(",")) == 3) Glow = FLinearColor(FCString::Atof(*N[0]), FCString::Atof(*N[1]), FCString::Atof(*N[2])); }
	Haze->SetSkyAtmosphereAmbientContributionColorScale(Glow);
	Haze->SetFogDensity(FMath::Clamp(.004f * 20000.f / FMath::Max(150.f, Visibility), .002f, .5f));
}

void AEarthSky::LookOfClouds()
{
	const float G = Grey();
	if (!CloudLook && CloudBase)
	{
		CloudLook = UMaterialInstanceDynamic::Create(CloudBase, this);
		Clouds->SetMaterial(CloudLook);
		bCover = CloudBase->GetScalarParameterValue(FHashedMaterialParameterInfo(TEXT("Cloud_GlobalCoverage")), Cover);
		bDense = CloudBase->GetScalarParameterValue(FHashedMaterialParameterInfo(TEXT("Cloud_GlobalDensity")), Dense);
		UE_LOG(LogEarthSky, Display, TEXT("EARTHLOG clouds: coverage %s %.3f, density %s %.4f in the engine's material"), bCover ? TEXT("is") : TEXT("NOT FOUND"), Cover, bDense ? TEXT("is") : TEXT("NOT FOUND"), Dense);
	}
	// -EarthCover= and -EarthDense= try other values for a closed cloud deck.
	float Full = 1.f, Thick = Dense * 2.f;
	FParse::Value(FCommandLine::Get(), TEXT("EarthCover="), Full);
	FParse::Value(FCommandLine::Get(), TEXT("EarthDense="), Thick);
	if (CloudLook && bCover) CloudLook->SetScalarParameterValue(TEXT("Cloud_GlobalCoverage"), FMath::Lerp(Cover, Full, G));
	if (CloudLook && bDense) CloudLook->SetScalarParameterValue(TEXT("Cloud_GlobalDensity"), FMath::Lerp(Dense, Thick, G));

	// The ground gets almost no direct sun, but the cloud tops do: that light is what makes a grey sky bright.
	Sun->CloudScatteredLuminanceScale = FLinearColor::White * FMath::Lerp(1.f, 14.f, G);
	Sun->SetLightSourceAngle(FMath::Lerp(.54f, 8.f, G));
	Sun->SetShadowAmount(FMath::Lerp(1.f, .3f, G));
	Sun->MarkRenderStateDirty();
	// Milky air between the clouds instead of deep blue. The first numbers are the engine's own.
	Air->SetMieScatteringScale(FMath::Lerp(.003996f, .05f, G));
	Air->SetRayleighScatteringScale(FMath::Lerp(.0331f, .012f, G));
}
