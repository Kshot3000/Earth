#include "EarthHUD.h"
#include "EarthCity.h"
#include "EarthControls.h"
#include "EarthGameMode.h"
#include "EarthPlane.h"
#include "EarthPlayer.h"
#include "EarthShots.h"
#include "EarthSound.h"
#include "EarthStreets.h"
#include "EarthTile.h"
#include "EarthVehicle.h"
#include "EarthWeather.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/Font.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "InputCoreTypes.h"
#include "Kismet/KismetSystemLibrary.h"

DEFINE_LOG_CATEGORY_STATIC(LogEarthHUD, Log, All);

FString AEarthHUD::Street() const
{
	const AEarthGameMode* G = GetWorld()->GetAuthGameMode<AEarthGameMode>();
	const APawn* P = GetOwningPawn();
	if (!G || !G->City || !P) return FString();
	const FVector2D Spot(P->GetActorLocation());
	FString Best;
	float D = FMath::Square(6000.f);
	G->City->EachRoad([&](const FEarthRoad& R) { if (!R.Name.IsEmpty()) for (int32 I = 1; I < R.Line.Num(); ++I)
	{
		const FVector2D A = R.Line[I - 1], AB = R.Line[I] - A;
		const double T = FMath::Clamp(((Spot - A) | AB) / FMath::Max(1.0, AB.SizeSquared()), 0.0, 1.0);
		const float Q = FVector2D::DistSquared(Spot, A + AB * T);
		if (Q < D) { D = Q; Best = R.Name; }
	} });
	return Best;
}

void AEarthHUD::Put(const FString& Text, float X, float Y, float Scale, const FLinearColor& Color, float Align)
{
	if (Text.IsEmpty()) return;
	UFont* Font = GEngine->GetLargeFont();
	float W = 0, H = 0;
	GetTextSize(Text, W, H, Font, Scale);
	// A soft dark plate keeps the words readable over snow, pale sky and sunlit streets.
	const float Edge = H * .35f;
	DrawRect(FLinearColor(.01f, .015f, .02f, .5f), X - W * Align - Edge, Y - Edge * .4f, W + Edge * 2, H + Edge * .8f);
	DrawText(Text, FLinearColor(0, 0, 0, .6f), X - W * Align + 2, Y + 2, Font, Scale);
	DrawText(Text, Color, X - W * Align, Y, Font, Scale);
}

void AEarthHUD::Pause(bool bOn)
{
	APlayerController* PC = GetOwningPlayerController();
	if (!PC) return;
	bMenu = bOn; bHelp = false; Row = 0;
	PC->SetPause(bOn);
	PC->SetShowMouseCursor(bOn);
	if (bOn) { FInputModeGameAndUI Mode; Mode.SetHideCursorDuringCapture(false); PC->SetInputMode(Mode); }
	else PC->SetInputMode(FInputModeGameOnly());
}

void AEarthHUD::Menu(float S, float W, float H)
{
	APlayerController* PC = GetOwningPlayerController();
	if (!PC) return;
	auto Hit = [PC](const FKey& K) { return PC->WasInputKeyJustPressed(K); };
	const bool bBack = Hit(EKeys::Escape) || Hit(EKeys::Gamepad_Special_Right) || Hit(EKeys::Gamepad_FaceButton_Right);
	const bool bClick = Hit(EKeys::LeftMouseButton), bEnter = Hit(EKeys::Enter) || Hit(EKeys::Gamepad_FaceButton_Bottom);
	DrawRect(FLinearColor(.01f, .015f, .02f, .62f), 0, 0, W, H);
	Put(TEXT("Earth"), W / 2, H * .2f, 3.2f * S, FLinearColor::White, .5f);
	if (bHelp)
	{
		static const TCHAR* Lines[] = {
			TEXT("On foot   WASD walk   Mouse look   Shift run   Space jump   V view"),
			TEXT("E   Talk to somebody or get into a car"),
			TEXT("B   Bike        M   Motorcycle        P   Plane"),
			TEXT("Car   W gas   S brake and reverse   A D steer   Space handbrake   E get out when slow"),
			TEXT("Plane   S climb   W dive   A D bank   Shift more power   Space less power   P back to the street") };
		for (int32 I = 0; I < UE_ARRAY_COUNT(Lines); ++I) Put(Lines[I], W / 2, H * .36f + I * 52 * S, 1.3f * S, FLinearColor::White, .5f);
		Put(TEXT("Map data (c) OpenStreetMap contributors, Overture Maps Foundation, OpenFreeMap (c) OpenMapTiles"), W / 2, H * .36f + 268 * S, 1.0f * S, FLinearColor(1, 1, 1, .75f), .5f);
		Put(TEXT("Weather by Open-Meteo. Aerial photos: USGS. Terrain: Terrain Tiles."), W / 2, H * .36f + 296 * S, 1.0f * S, FLinearColor(1, 1, 1, .75f), .5f);
		Put(TEXT("Esc  Back"), W / 2, H * .36f + 330 * S, 1.3f * S, FLinearColor(1.f, .85f, .5f), .5f);
		if (bBack || bEnter || bClick) bHelp = false;
		return;
	}
	const TCHAR* Rows[] = { TEXT("Resume"), TEXT("Controls"), AEarthSound::bOn ? TEXT("Sound: on") : TEXT("Sound: off"), TEXT("Quit") };
	const int32 Count = UE_ARRAY_COUNT(Rows);
	if (Hit(EKeys::Down) || Hit(EKeys::S) || Hit(EKeys::Gamepad_DPad_Down)) Row = (Row + 1) % Count;
	if (Hit(EKeys::Up) || Hit(EKeys::W) || Hit(EKeys::Gamepad_DPad_Up)) Row = (Row + Count - 1) % Count;
	float X = 0, Y = 0;
	const float First = H * .4f, Pitch = 74 * S;
	int32 Over = INDEX_NONE;
	if (PC->GetMousePosition(X, Y) && FMath::Abs(X - W / 2) < 220 * S && Y > First - 12 * S && Y < First - 12 * S + Pitch * Count) Over = FMath::Clamp(int32((Y - First + 12 * S) / Pitch), 0, Count - 1);
	if (Over != INDEX_NONE && (bClick || !Mouse.Equals(FVector2D(X, Y), 1.0))) Row = Over;   // the mouse picks only when it moves
	Mouse = FVector2D(X, Y);
	for (int32 I = 0; I < Count; ++I) Put(Rows[I], W / 2, First + I * Pitch, 1.9f * S, I == Row ? FLinearColor(1.f, .85f, .5f) : FLinearColor(1, 1, 1, .8f), .5f);
	if (bBack) { Pause(false); return; }
	if (!bEnter && !(bClick && Over != INDEX_NONE)) return;
	if (Row == 0) Pause(false);
	else if (Row == 1) bHelp = true;
	else if (Row == 2) AEarthSound::bOn = !AEarthSound::bOn;
	else UKismetSystemLibrary::QuitGame(this, PC, EQuitPreference::Quit, false);
}

void AEarthHUD::DrawHUD()
{
	Super::DrawHUD();
	if (!Canvas || AEarthShots::Wanted()) return;   // pictures stay clean
	const float S = FMath::Max(1.f, Canvas->ClipY / 1080.f), W = Canvas->ClipX, H = Canvas->ClipY;
	const APlayerController* PC = GetOwningPlayerController();
	if (bMenu) { Menu(S, W, H); return; }
	if (PC && (PC->WasInputKeyJustPressed(EKeys::Escape) || PC->WasInputKeyJustPressed(EKeys::Gamepad_Special_Right))) { Pause(true); return; }
	if (GetWorld()->GetTimeSeconds() > Next)
	{
		Next = GetWorld()->GetTimeSeconds() + .5f;
		Here = Street();
		const AEarthGameMode* Mode = GetWorld()->GetAuthGameMode<AEarthGameMode>();
		if (FEarthControls::Demo())
			if (const APawn* P = GetOwningPawn()) UE_LOG(LogEarthHUD, Display, TEXT("EARTHLOG demo %.1f s: %s at %s, %.1f m/s, on %s, %d cars and %d people about"), GetWorld()->GetTimeSeconds(), *P->GetClass()->GetName(), *P->GetActorLocation().ToCompactString(), Cast<AEarthPlane>(P) ? Cast<AEarthPlane>(P)->SpeedKmh() / 3.6f : Cast<AEarthVehicle>(P) ? Cast<AEarthVehicle>(P)->SpeedKmh() / 3.6f : P->GetVelocity().Size() / 100.f, *Here, Mode && Mode->Streets ? Mode->Streets->CarCount() : 0, Mode && Mode->Streets ? Mode->Streets->PeopleCount() : 0);
	}
	Put(Here, 32 * S, 28 * S, 1.6f * S, FLinearColor::White);
	const AEarthGameMode* G = GetWorld()->GetAuthGameMode<AEarthGameMode>();
	if (G && G->Weather) Put(G->Weather->Line(), W - 32 * S, 28 * S, 1.3f * S, FLinearColor::White, 1);
	if (G && G->Streets) Put(G->Streets->Saying(), W / 2, H - 200 * S, 1.4f * S, FLinearColor(1.f, .93f, .75f), .5f);
	if (const AEarthVehicle* V = Cast<AEarthVehicle>(GetOwningPawn()))
	{
		Put(FString::Printf(TEXT("%.0f mph"), V->SpeedKmh() * .621f), W - 32 * S, H - 80 * S, 2.2f * S, FLinearColor::White, 1);
		if (V->SpeedKmh() < 15.f) Put(TEXT("E  Get out"), W / 2, H - 120 * S, 1.3f * S, FLinearColor::White, .5f);
	}
	else if (const AEarthPlane* A = Cast<AEarthPlane>(GetOwningPawn()))
	{
		Put(FString::Printf(TEXT("%.0f mph   %.0f ft"), A->SpeedKmh() * .621f, A->Above() * 3.281f), W - 32 * S, H - 80 * S, 2.f * S, FLinearColor::White, 1);
		Put(A->Note(), W / 2, H - 170 * S, 1.4f * S, FLinearColor(1.f, .93f, .75f), .5f);
		Put(TEXT("S climb   W dive and power   A D bank   Space less power   P back to the street"), W / 2, H - 120 * S, 1.1f * S, FLinearColor(1, 1, 1, .85f), .5f);
	}
	else if (const AEarthPlayer* P = Cast<AEarthPlayer>(GetOwningPawn()))
	{
		Put(P->Prompt, W / 2, H - 120 * S, 1.3f * S, FLinearColor::White, .5f);
		if (GetWorld()->GetTimeSeconds() < 20.f) Put(TEXT("WASD walk   Shift run   Space jump   B bike   M motorcycle   P plane   V view   Esc menu"), W / 2, H - 70 * S, 1.1f * S, FLinearColor(1, 1, 1, .85f), .5f);
	}
}
