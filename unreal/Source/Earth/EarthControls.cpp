#include "EarthControls.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "InputCoreTypes.h"
#include "Misc/CommandLine.h"
#include "Misc/Parse.h"

bool FEarthControls::Demo()
{
	static const bool bDemo = FParse::Param(FCommandLine::Get(), TEXT("EarthDemo"));
	return bDemo;
}

FEarthControls FEarthControls::Read(const APlayerController* PC, float Seconds)
{
	FEarthControls C;
	if (!PC) return C;
	if (Demo())
	{
		// 3 to 9 s walk, 9 to 12 s run, 13 s ask for a bike, 14 to 24 s ride, 25 s get off, 26 s take the nearest car, 27 to 45 s drive in curves, then brake
		const float T = PC->GetWorld()->GetTimeSeconds();
		static float Last = 0;
		auto Spot = [&](float When) { return Last < When && T >= When; };
		C.Forward = (T > 3 && T < 12) || (T > 14 && T < 24) || (T > 27 && T < 45) ? 1.f : 0.f;
		C.bRun = T > 9 && T < 12;
		C.bBike = Spot(13);
		C.bUse = Spot(25) || Spot(26);
		C.Right = T > 27 && T < 45 ? .25f * FMath::Sin(T) : 0.f;
		C.bBrake = T > 45;
		Last = T;
		return C;
	}
	auto Down = [PC](const FKey& K) { return PC->IsInputKeyDown(K); };
	auto Hit = [PC](const FKey& K) { return PC->WasInputKeyJustPressed(K); };
	auto Stick = [PC](const FKey& K) { const float V = PC->GetInputAnalogKeyState(K); return FMath::Abs(V) < .15f ? 0.f : V; };

	C.Forward = float(Down(EKeys::W) || Down(EKeys::Up)) - float(Down(EKeys::S) || Down(EKeys::Down)) + Stick(EKeys::Gamepad_LeftY)
		+ PC->GetInputAnalogKeyState(EKeys::Gamepad_RightTriggerAxis) - PC->GetInputAnalogKeyState(EKeys::Gamepad_LeftTriggerAxis);
	C.Right = float(Down(EKeys::D) || Down(EKeys::Right)) - float(Down(EKeys::A) || Down(EKeys::Left)) + Stick(EKeys::Gamepad_LeftX);
	C.Forward = FMath::Clamp(C.Forward, -1.f, 1.f);
	C.Right = FMath::Clamp(C.Right, -1.f, 1.f);

	float X = 0, Y = 0;
	PC->GetInputMouseDelta(X, Y);
	C.LookX = X * 2.f + Stick(EKeys::Gamepad_RightX) * 140.f * Seconds;
	C.LookY = Y * 2.f + Stick(EKeys::Gamepad_RightY) * 100.f * Seconds;

	C.bRun = Down(EKeys::LeftShift) || Down(EKeys::Gamepad_LeftThumbstick);
	C.bBrake = Down(EKeys::SpaceBar) || Down(EKeys::Gamepad_FaceButton_Right);
	C.bJump = Hit(EKeys::SpaceBar) || Hit(EKeys::Gamepad_FaceButton_Bottom);
	C.bUse = Hit(EKeys::E) || Hit(EKeys::Gamepad_FaceButton_Top);
	C.bBike = Hit(EKeys::B) || Hit(EKeys::Gamepad_DPad_Down);
	C.bView = Hit(EKeys::V) || Hit(EKeys::Gamepad_RightThumbstick);
	return C;
}
