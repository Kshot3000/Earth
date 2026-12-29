#include "EarthTour.h"
#include "EarthCity.h"
#include "EarthGameMode.h"
#include "Engine/World.h"
#include "GameFramework/Pawn.h"
#include "GameFramework/PlayerController.h"
#include "HAL/PlatformMemory.h"
#include "Kismet/KismetSystemLibrary.h"
#include "Misc/App.h"
#include "Misc/CommandLine.h"
#include "Misc/Parse.h"
#include "RenderCore.h"

DEFINE_LOG_CATEGORY_STATIC(LogEarthTour, Log, All);

AEarthTour::AEarthTour() { PrimaryActorTick.bCanEverTick = true; }
bool AEarthTour::Wanted() { FString S; return FParse::Value(FCommandLine::Get(), TEXT("EarthTour="), S, false); }

void AEarthTour::BeginPlay()
{
	Super::BeginPlay();
	FString Given, A, B;
	FParse::Value(FCommandLine::Get(), TEXT("EarthTour="), Given, false);
	if (Given.Split(TEXT(","), &A, &B)) { Speed = FCString::Atof(*A); High = FCString::Atof(*B); }
	else Speed = FCString::Atof(*Given);
	Speed = FMath::Max(1.f, Speed);
	const AEarthGameMode* G = GetWorld()->GetAuthGameMode<AEarthGameMode>();
	if (!G || !G->City) return;
	AddTickPrerequisiteActor(G->City);   // so that a slow frame is reported with the work that was done in it
	// Round the map, half a tile in from its edge, then across the middle.
	Spot = FVector2D(G->City->Spawn);
	Z = G->City->Spawn.Z;
	const FBox2D In = G->City->Area.ExpandBy(-90000);
	Stops = { In.Min, FVector2D(In.Max.X, In.Min.Y), In.Max, FVector2D(In.Min.X, In.Max.Y), In.Min, In.Max, Spot };
	if (FParse::Value(FCommandLine::Get(), TEXT("EarthTourTo="), Given, false) && Given.Split(TEXT(","), &A, &B)) Stops = { Spot + FVector2D(FCString::Atod(*A), FCString::Atod(*B)) * 100.0 };
	const FVector2D First = Stops[0] - Spot;
	Yaw = FMath::RadiansToDegrees(FMath::Atan2(First.Y, First.X));
}

void AEarthTour::Tick(float Seconds)
{
	Super::Tick(Seconds);
	APlayerController* PC = GetWorld()->GetFirstPlayerController();
	const AEarthGameMode* G = GetWorld()->GetAuthGameMode<AEarthGameMode>();
	if (!PC || !PC->GetPawn() || !G || !G->City) return;
	// Five seconds to settle.
	if ((Clock += Seconds) < 5) return;
	const float Ms = FApp::GetDeltaTime() * 1000.f;
	Frames.Add(Ms);
	if (Ms > 35) UE_LOG(LogEarthTour, Display, TEXT("EARTHLOG tour slow frame at %.1f s: %.0f ms (game %.0f, draw %.0f), tile work: %s"), Clock, Ms, FPlatformTime::ToMilliseconds(GGameThreadTime), FPlatformTime::ToMilliseconds(GRenderThreadTime), G->City->Before.IsEmpty() ? TEXT("none") : *G->City->Before);
	if (Next >= Stops.Num())
	{
		Frames.Sort();
		float Sum = 0;
		int32 Slow = 0;
		for (const float F : Frames) { Sum += F; Slow += F > 50; }
		UE_LOG(LogEarthTour, Display, TEXT("EARTHLOG tour done in %.0f s: %.1f fps, 1 in 100 frames over %.1f ms, slowest %.0f ms, %d over 50 ms, memory %.1f GB"), Clock, 1000.f * Frames.Num() / FMath::Max(1.f, Sum), Frames[Frames.Num() * 99 / 100], Frames.Last(), Slow, FPlatformMemory::GetStats().UsedPhysical / 1073741824.0);
		UKismetSystemLibrary::QuitGame(this, PC, EQuitPreference::Quit, false);
		SetActorTickEnabled(false);
		return;
	}
	const FVector2D To = Stops[Next] - Spot, Way = To.GetSafeNormal();
	const double Step = Speed * 100.0 * Seconds;
	if (To.Size() <= Step) { Spot = Stops[Next++]; return; }
	Spot += Way * Step;
	Z = FMath::FInterpTo(Z, G->City->GroundAt(Spot), Seconds, 2.f);
	PC->GetPawn()->SetActorLocation(FVector(Spot, Z + High * 100));
	Yaw = FMath::FixedTurn(Yaw, FMath::RadiansToDegrees(FMath::Atan2(Way.Y, Way.X)), 90.f * Seconds);   // nobody turns round in one frame
	PC->SetControlRotation(FRotator(High > 20 ? -12 : 0, Yaw, 0));
}
