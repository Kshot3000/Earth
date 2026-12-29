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
	/** Esc: the game stands still behind Resume, Controls and Quit. Works with keys, mouse and gamepad. */
	void Menu(float S, float W, float H);
	void Pause(bool bOn);
	bool bMenu = false, bHelp = false;
	int32 Row = 0;
	FVector2D Mouse = FVector2D::ZeroVector;
	FString Here;
	float Next = 0;
};
