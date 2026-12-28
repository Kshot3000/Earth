#pragma once
#include "EarthControls.h"

/** Plays the game by itself: walks, rides a bike, borrows a parked car, then drives round town along the streets. Writes EARTHLOG demo lines. */
struct FEarthDemo
{
	static FEarthControls Play(const APlayerController* PC, float Seconds);
};
