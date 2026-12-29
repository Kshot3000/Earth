#include "EarthShots.h"
#include "EarthCity.h"
#include "EarthGameMode.h"
#include "Engine/World.h"
#include "InputKeyEventArgs.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/KismetSystemLibrary.h"
#include "Misc/CommandLine.h"
#include "Misc/Parse.h"
#include "Misc/Paths.h"
#include "Components/AudioComponent.h"
#include "DynamicRHI.h"
#include "RenderCore.h"
#include "UObject/UObjectIterator.h"
#include "UnrealClient.h"

AEarthShots::AEarthShots() { PrimaryActorTick.bCanEverTick = PrimaryActorTick.bTickEvenWhenPaused = true; }
bool AEarthShots::Wanted() { FString S; return FParse::Value(FCommandLine::Get(), TEXT("EarthShots="), S, false); }

bool AEarthShots::Snaps() { FString S; return FParse::Value(FCommandLine::Get(), TEXT("EarthSnap="), S, false); }

void AEarthShots::BeginPlay()
{
	Super::BeginPlay();
	FString When;
	TArray<FString> Each;
	FParse::Value(FCommandLine::Get(), TEXT("EarthSnap="), When, false);
	When.ParseIntoArray(Each, TEXT(","));
	for (const FString& W : Each) Times.Add(FCString::Atof(*W));
	FString Pressed;
	FParse::Value(FCommandLine::Get(), TEXT("EarthKeys="), Pressed, false);
	Pressed.ParseIntoArray(Each, TEXT(","));
	for (const FString& W : Each)
	{
		FString T, K;
		if (W.Split(TEXT(":"), &T, &K)) Keys.Add({ FCString::Atof(*T), FKey(*K.Replace(TEXT("+"), TEXT(""))), K.EndsWith(TEXT("+")) });
	}
	FString All;
	FParse::Value(FCommandLine::Get(), TEXT("EarthShots="), All, false);
	TArray<FString> Rows;
	All.ParseIntoArray(Rows, TEXT(";"));
	for (const FString& Row : Rows)
	{
		TArray<FString> W, A, B;
		Row.ParseIntoArrayWS(W);
		if (W.Num() < 3) continue;
		W[1].ParseIntoArray(A, TEXT(",")); W[2].ParseIntoArray(B, TEXT(","));
		if (A.Num() == 3 && B.Num() == 2) Shots.Add({ W[0], FVector(FCString::Atod(*A[0]), FCString::Atod(*A[1]), FCString::Atod(*A[2])), FRotator(FCString::Atod(*B[0]), FCString::Atod(*B[1]), 0) });
	}
}

void AEarthShots::Tick(float Seconds)
{
	Super::Tick(Seconds);
	if (!Wanted()) { Snap(Seconds); return; }
	APlayerController* PC = GetWorld()->GetFirstPlayerController();
	if (!PC || !PC->GetPawn()) return;
	Clock += Seconds;
	if (bTaken && Clock > 1.f)
	{
		if (++Now >= Shots.Num()) { UKismetSystemLibrary::QuitGame(this, PC, EQuitPreference::Quit, false); return; }
		const AEarthGameMode* G = GetWorld()->GetAuthGameMode<AEarthGameMode>();
		const FShot& S = Shots[Now];
		if (G && G->City) G->City->Need(FVector2D(S.At));
		PC->GetPawn()->SetActorLocation(FVector(S.At.X, S.At.Y, S.At.Z + (G && G->City ? G->City->GroundAt(FVector2D(S.At)) : 0)));
		PC->SetControlRotation(S.Look);
		Clock = 0; bTaken = false; Frames.Reset();
	}
	// Eight seconds for light, textures and streaming to settle; the last three are measured.
	if (!bTaken && Clock > 5.f) Frames.Add(FApp::GetDeltaTime() * 1000.f);
	if (!bTaken && Clock > 8.f)
	{
		float Sum = 0, Worst = 0;
		for (const float F : Frames) { Sum += F; Worst = FMath::Max(Worst, F); }
		UE_LOG(LogTemp, Display, TEXT("EARTHLOG shot %s: %.1f fps, slowest frame %.1f ms"), *Shots[Now].Name, 1000.f * Frames.Num() / FMath::Max(1.f, Sum), Worst);
		FScreenshotRequest::RequestScreenshot(FPaths::ProjectSavedDir() / TEXT("Shots") / Shots[Now].Name + TEXT(".png"), false, false);
		bTaken = true; Clock = 0;
	}
}

void AEarthShots::Press()
{
	APlayerController* PC = GetWorld()->GetFirstPlayerController();
	if (!PC) return;
	for (const FKey& K : Release) PC->InputKey(FInputKeyEventArgs::CreateSimulated(K, IE_Released, 0.f));
	Release.Reset();
	while (Keys.Num() && Clock >= Keys[0].At)
	{
		const FPress P = Keys[0];
		Keys.RemoveAt(0);
		int32 Heard = 0;
		for (TObjectIterator<UAudioComponent> A; A; ++A) Heard += A->GetWorld() == GetWorld() && A->IsPlaying();
		UE_LOG(LogTemp, Display, TEXT("EARTHLOG key %s at %.1f s: looks %.1f, stands at %s, paused %d, sounds playing %d"), *P.Key.ToString(), Clock, PC->GetControlRotation().Yaw, PC->GetPawn() ? *PC->GetPawn()->GetActorLocation().ToCompactString() : TEXT("-"), PC->IsPaused(), Heard);
		if (P.Key.IsAxis1D()) { PC->InputKey(FInputKeyEventArgs::CreateSimulated(P.Key, IE_Axis, 20.f, 1)); continue; }
		PC->InputKey(FInputKeyEventArgs::CreateSimulated(P.Key, IE_Pressed, 1.f));
		if (!P.bHold) Release.Add(P.Key);
	}
}

void AEarthShots::Snap(float Seconds)
{
	Clock += Seconds;
	Press();
	const float Ms = FApp::GetDeltaTime() * 1000.f;
	Frames.Add(Ms);
	Work += FVector3d(FPlatformTime::ToMilliseconds(GGameThreadTime), FPlatformTime::ToMilliseconds(GRenderThreadTime), FPlatformTime::ToMilliseconds(RHIGetGPUFrameCycles(0)));
	if (Ms > 35.f) UE_LOG(LogTemp, Display, TEXT("EARTHLOG slow frame at %.2f s: %.0f ms (game %.0f, draw %.0f)"), Clock, Ms, FPlatformTime::ToMilliseconds(GGameThreadTime), FPlatformTime::ToMilliseconds(GRenderThreadTime));
	if (!Times.Num())
	{
		if (Frames.Num() > 90) UKismetSystemLibrary::QuitGame(this, GetWorld()->GetFirstPlayerController(), EQuitPreference::Quit, false);
		return;
	}
	if (Clock < Times[0]) return;
	float Sum = 0, Worst = 0;
	for (const float F : Frames) { Sum += F; Worst = FMath::Max(Worst, F); }
	UE_LOG(LogTemp, Display, TEXT("EARTHLOG snap at %.0f s: %.1f fps since the last one, slowest frame %.1f ms, on average game %.1f, draw %.1f, GPU %.1f ms"), Clock, 1000.f * Frames.Num() / FMath::Max(1.f, Sum), Worst, Work.X / Frames.Num(), Work.Y / Frames.Num(), Work.Z / Frames.Num());
	Work = FVector3d::ZeroVector;
	FScreenshotRequest::RequestScreenshot(FPaths::ProjectSavedDir() / TEXT("Shots") / FString::Printf(TEXT("snap_%02d.png"), int32(Times[0])), true, false);
	Times.RemoveAt(0);
	Frames.Reset();
}
