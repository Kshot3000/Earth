#include "EarthHUD.h"
#include "EarthCity.h"
#include "EarthControls.h"
#include "EarthGameMode.h"
#include "EarthPlane.h"
#include "EarthPlayer.h"
#include "EarthShots.h"
#include "EarthStreets.h"
#include "EarthVehicle.h"
#include "EarthWeather.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/Font.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"

DEFINE_LOG_CATEGORY_STATIC(LogEarthHUD, Log, All);

FString AEarthHUD::Street() const
{
	const AEarthGameMode* G = GetWorld()->GetAuthGameMode<AEarthGameMode>();
	const APawn* P = GetOwningPawn();
	if (!G || !G->City || !P) return FString();
	const FVector2D Spot(P->GetActorLocation());
	const FEarthRoad* Best = nullptr;
	float D = FMath::Square(6000.f);
	for (const FEarthRoad& R : G->City->Roads) if (!R.Name.IsEmpty()) for (int32 I = 1; I < R.Line.Num(); ++I)
	{
		const FVector2D A = R.Line[I - 1], AB = R.Line[I] - A;
		const double T = FMath::Clamp(((Spot - A) | AB) / FMath::Max(1.0, AB.SizeSquared()), 0.0, 1.0);
		const float Q = FVector2D::DistSquared(Spot, A + AB * T);
		if (Q < D) { D = Q; Best = &R; }
	}
	return Best ? Best->Name : FString();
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

void AEarthHUD::DrawHUD()
{
	Super::DrawHUD();
	if (!Canvas || AEarthShots::Wanted()) return;   // pictures stay clean
	const float S = FMath::Max(1.f, Canvas->ClipY / 1080.f), W = Canvas->ClipX, H = Canvas->ClipY;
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
		if (GetWorld()->GetTimeSeconds() < 20.f) Put(TEXT("WASD walk   Shift run   Space jump   B bike   P plane   V view   Esc quit"), W / 2, H - 70 * S, 1.1f * S, FLinearColor(1, 1, 1, .85f), .5f);
	}
}
