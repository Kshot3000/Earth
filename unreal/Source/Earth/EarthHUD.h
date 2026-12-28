#pragma once
#include "GameFramework/HUD.h"
#include "EarthHUD.generated.h"

/** Street name, weather, speed and the one key that matters now. */
UCLASS()
class EARTH_API AEarthHUD : public AHUD
{
	GENERATED_BODY()
public:
	virtual void DrawHUD() override;

private:
	void Put(const FString& Text, float X, float Y, float Scale, const FLinearColor& Color, float Align = 0);
	FString Street() const;
	FString Here;
	float Next = 0;
};
