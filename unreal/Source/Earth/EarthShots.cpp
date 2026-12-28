#include "EarthShots.h"
#include "EarthCity.h"
#include "EarthGameMode.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/KismetSystemLibrary.h"
#include "Misc/CommandLine.h"
#include "Misc/Parse.h"
#include "Misc/Paths.h"
#include "RenderCore.h"
#include "UnrealClient.h"

AEarthShots::AEarthShots() { PrimaryActorTick.bCanEverTick = true; }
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

void AEarthShots::Snap(float Seconds)
{
	Clock += Seconds;
	const float Ms = FApp::GetDeltaTime() * 1000.f;
	Frames.Add(Ms);
	if (Ms > 35.f) UE_LOG(LogTemp, Display, TEXT("EARTHLOG slow frame at %.2f s: %.0f ms (game %.0f, draw %.0f)"), Clock, Ms, FPlatformTime::ToMilliseconds(GGameThreadTime), FPlatformTime::ToMilliseconds(GRenderThreadTime));
	if (!Times.Num())
	{
		if (Frames.Num() > 90) UKismetSystemLibrary::QuitGame(this, GetWorld()->GetFirstPlayerController(), EQuitPreference::Quit, false);
		return;
	}
	if (Clock < Times[0]) return;
	float Sum = 0, Worst = 0;
	for (const float F : Frames) { Sum += F; Worst = FMath::Max(Worst, F); }
	UE_LOG(LogTemp, Display, TEXT("EARTHLOG snap at %.0f s: %.1f fps since the last one, slowest frame %.1f ms"), Clock, 1000.f * Frames.Num() / FMath::Max(1.f, Sum), Worst);
	FScreenshotRequest::RequestScreenshot(FPaths::ProjectSavedDir() / TEXT("Shots") / FString::Printf(TEXT("snap_%02d.png"), int32(Times[0])), true, false);
	Times.RemoveAt(0);
	Frames.Reset();
}
