#include "EarthWeather.h"
#include "Dom/JsonObject.h"
#include "EarthGameMode.h"
#include "EarthShots.h"
#include "EarthSky.h"
#include "Engine/World.h"
#include "HttpModule.h"
#include "Interfaces/IHttpRequest.h"
#include "Interfaces/IHttpResponse.h"
#include "Misc/CommandLine.h"
#include "Misc/FileHelper.h"
#include "Misc/Parse.h"
#include "Misc/Paths.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"

DEFINE_LOG_CATEGORY_STATIC(LogEarthWeather, Log, All);

AEarthWeather::AEarthWeather() { PrimaryActorTick.bCanEverTick = true; }

void AEarthWeather::BeginPlay()
{
	Super::BeginPlay();
	FString Text;
	TSharedPtr<FJsonObject> City;
	if (FFileHelper::LoadFileToString(Text, *(FPaths::ProjectContentDir() / TEXT("City/city.json"))) && FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Text), City) && City)
	{
		City->TryGetNumberField(TEXT("lon"), Lon);
		City->TryGetNumberField(TEXT("lat"), Lat);
	}
	const bool bShots = AEarthShots::Wanted();   // pictures must be comparable from run to run
	if (!FParse::Value(FCommandLine::Get(), TEXT("EarthHour="), Hour) && bShots) Hour = 13.f;
	bIgnore = bShots || FParse::Param(FCommandLine::Get(), TEXT("EarthClear"));
	if (bIgnore) { Cloud = .15f; Label = TEXT("Clear"); }
}

double AEarthWeather::Now() const
{
	const double Days = double(FDateTime::UtcNow().ToUnixTimestamp()) / 86400.0 - 10957.5;
	if (Hour < 0) return Days;
	const double Local = Days + .5 + Offset / 86400.0;   // J2000 starts at noon; half a day later, whole numbers are midnights
	return FMath::FloorToDouble(Local) + Hour / 24.0 - Offset / 86400.0 - .5;
}

void AEarthWeather::SunAt(double D, double Longitude, double Latitude, float& Elevation, float& Bearing)
{
	const double R = PI / 180.0, G = (357.529 + .98560028 * D) * R, L = (280.459 + .98564736 * D + 1.915 * FMath::Sin(G) + .02 * FMath::Sin(2 * G)) * R, E = (23.439 - .00000036 * D) * R;
	const double Ra = FMath::Atan2(FMath::Cos(E) * FMath::Sin(L), FMath::Cos(L)), Dec = FMath::Asin(FMath::Sin(E) * FMath::Sin(L));
	const double H = FMath::Fmod(280.46061837 + 360.98564736629 * D + Longitude, 360.0) * R - Ra, P = Latitude * R;
	const double El = FMath::Asin(FMath::Sin(P) * FMath::Sin(Dec) + FMath::Cos(P) * FMath::Cos(Dec) * FMath::Cos(H));
	const double Az = FMath::Atan2(-FMath::Sin(H), FMath::Tan(Dec) * FMath::Cos(P) - FMath::Sin(P) * FMath::Cos(H));
	Elevation = El / R;
	Bearing = FMath::Fmod(Az / R + 360.0, 360.0);
}

void AEarthWeather::Tick(float Seconds)
{
	Super::Tick(Seconds);
	if (!bIgnore && (Wait -= Seconds) < 0) { Wait = 900.f; Ask(); }
	if ((SunWait -= Seconds) > 0) return;
	SunWait = 1.f;
	const AEarthGameMode* G = GetWorld()->GetAuthGameMode<AEarthGameMode>();
	if (!G || !G->Sky) return;
	float Elevation, Bearing;
	SunAt(Now(), Lon, Lat, Elevation, Bearing);
	G->Sky->SetWeather(Cloud, Visibility);
	G->Sky->SetSun(Elevation, Bearing);
}

void AEarthWeather::Ask()
{
	const FString Url = FString::Printf(TEXT("https://api.open-meteo.com/v1/forecast?latitude=%.3f&longitude=%.3f&current=temperature_2m,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,visibility,snow_depth&timezone=auto"), Lat, Lon);
	const TSharedRef<IHttpRequest, ESPMode::ThreadSafe> Q = FHttpModule::Get().CreateRequest();
	Q->SetURL(Url);
	Q->SetVerb(TEXT("GET"));
	Q->OnProcessRequestComplete().BindWeakLambda(this, [this](FHttpRequestPtr, FHttpResponsePtr A, bool bOk)
	{
		if (bOk && A.IsValid() && A->GetResponseCode() == 200) Read(A->GetContentAsString());
		else { Wait = 120.f; UE_LOG(LogEarthWeather, Warning, TEXT("EARTHLOG weather: no answer, trying again in two minutes")); }
	});
	Q->ProcessRequest();
}

void AEarthWeather::Read(const FString& Text)
{
	TSharedPtr<FJsonObject> J;
	const TSharedPtr<FJsonObject>* Cp = nullptr;
	if (!FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Text), J) || !J || !J->TryGetObjectField(TEXT("current"), Cp)) return;
	const FJsonObject& C = **Cp;
	auto Num = [&C](const TCHAR* K, double Else) { double V = Else; C.TryGetNumberField(K, V); return V; };
	J->TryGetNumberField(TEXT("utc_offset_seconds"), Offset);

	const int32 Code = Num(TEXT("weather_code"), 1);
	const bool bSnow = (Code >= 71 && Code <= 77) || Code == 85 || Code == 86, bRain = (Code >= 51 && Code <= 67) || (Code >= 80 && Code <= 82) || Code >= 95;
	const float Heavy = TSet<int32>({ 55, 65, 67, 75, 82, 86, 95, 96, 99 }).Contains(Code) ? 1.f : TSet<int32>({ 53, 63, 66, 73, 81 }).Contains(Code) ? .6f : .3f;
	Visibility = Num(TEXT("visibility"), 20000);
	if (Code == 45 || Code == 48) Visibility = FMath::Min(Visibility, 900.f);
	if (bSnow) Visibility = FMath::Min(Visibility, 5200.f - Heavy * 4000.f);
	if (bRain) Visibility = FMath::Min(Visibility, 14000.f - Heavy * 8000.f);
	Visibility = FMath::Max(150.f, Visibility);
	Rain = bRain ? Heavy : 0; Snow = bSnow ? Heavy : 0;
	Cloud = FMath::Max(float(Num(TEXT("cloud_cover"), 30)) / 100.f, bRain || bSnow ? .85f : 0.f);
	SnowOnGround = FMath::Min(1.f, float(Num(TEXT("snow_depth"), 0)) / .06f + Snow * .35f);
	WindKmh = Num(TEXT("wind_speed_10m"), 0); WindFrom = Num(TEXT("wind_direction_10m"), 0);
	Celsius = Num(TEXT("temperature_2m"), 0);
	Label = Code >= 95 ? TEXT("Thunderstorm") : bSnow ? (Heavy > .9f ? TEXT("Heavy snow") : Heavy > .5f ? TEXT("Snow") : TEXT("Light snow")) : bRain ? (Heavy > .9f ? TEXT("Heavy rain") : Heavy > .5f ? TEXT("Rain") : TEXT("Light rain"))
		: Code == 45 || Code == 48 ? TEXT("Fog") : Cloud > .85f ? TEXT("Overcast") : Cloud > .35f ? TEXT("Partly cloudy") : TEXT("Clear");
	bLive = true;
	SunWait = 0;
	UE_LOG(LogEarthWeather, Display, TEXT("EARTHLOG weather: %s, %.0f C, cloud %.2f, visibility %.0f m"), *Label, Celsius, Cloud, Visibility);
}

FString AEarthWeather::Line() const
{
	const double Local = Now() + .5 + Offset / 86400.0;
	const int32 M = int32((Local - FMath::FloorToDouble(Local)) * 1440.0), H = M / 60;
	const FString Clock = FString::Printf(TEXT("%d:%02d %s"), H % 12 ? H % 12 : 12, M % 60, H < 12 ? TEXT("AM") : TEXT("PM"));
	return bLive ? FString::Printf(TEXT("%.0f F  %s  %s"), Celsius * 1.8f + 32.f, *Label, *Clock) : FString::Printf(TEXT("%s  %s"), *Label, *Clock);
}
