#pragma once
#include "GameFramework/Actor.h"
#include "EarthWeather.generated.h"

/** The real clock and the real weather outside, handed to AEarthSky. -EarthHour=13.5 holds the clock, -EarthClear ignores the weather, -EarthSky=overcast (clear, rain, snow, fog) sets it. */
UCLASS()
class EARTH_API AEarthWeather : public AActor
{
	GENERATED_BODY()
public:
	AEarthWeather();
	virtual void BeginPlay() override;
	virtual void Tick(float Seconds) override;

	/** Elevation and compass bearing of the sun in degrees. Good to about a tenth. */
	static void SunAt(double DaysSinceJ2000, double Longitude, double Latitude, float& Elevation, float& Bearing);

	double Lon = -87.8152, Lat = 42.5836;
	int32 Offset = -6 * 3600;             // seconds from UTC
	float Cloud = .3f, Visibility = 20000.f, Rain = 0, Snow = 0, SnowOnGround = 0, WindKmh = 0, WindFrom = 0;
	float Celsius = 0, Night = 0;           // Night: 0 by day, 1 when it is dark
	/** How much grip the roads have, 0.42 to 1: wet streets and lying snow take it away. Same sums as the browser game. */
	float Grip() const;
	/** How much traffic and how many people are about, 0 to 1: quiet at night, fewer in rain or snow. Same sums as the browser game. */
	float Density() const;
	bool bLive = false;
	FString Label = TEXT("Fair");
	/** Time on the wall, such as 1:20 PM, and the temperature when it is known. */
	FString Line() const;

private:
	void Ask();
	void Read(const FString& Text);
	void Pretend(const FString& Kind);
	void TellMaterials(float Seconds);
	double Now() const;                   // days since J2000, UTC
	float Wait = 0, Hour = -1.f, SunWait = 0;
	bool bIgnore = false;
	float Wet = -1.f, Told = 0;           // Wet is below 0 until the first weather is known
	float Precip = 0;                     // precipitation right now, for Grip()
	UPROPERTY() TObjectPtr<class UMaterialParameterCollection> World;
};
