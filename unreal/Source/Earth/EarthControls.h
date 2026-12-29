#pragma once
#include "CoreMinimal.h"

class APlayerController;

/** What the player is asking for this frame, from keyboard, mouse or gamepad. */
struct EARTH_API FEarthControls
{
	float Forward = 0, Right = 0, LookX = 0, LookY = 0;   // look is in degrees
	bool bRun = false, bBrake = false, bJump = false, bUse = false, bBike = false, bView = false, bPlane = false, bMoto = false;

	static FEarthControls Read(const APlayerController* PC, float Seconds);
	/** -EarthDemo on the command line: walks, takes a car and drives by itself, and writes EARTHLOG lines. For testing with nobody at the keyboard. */
	static bool Demo();
};
