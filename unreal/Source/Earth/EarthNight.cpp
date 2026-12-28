#include "EarthNight.h"
#include "Components/SpotLightComponent.h"
#include "Dom/JsonObject.h"
#include "EarthGameMode.h"
#include "EarthWeather.h"
#include "Engine/World.h"
#include "GameFramework/Pawn.h"
#include "GameFramework/PlayerController.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"

static constexpr int32 MaxLights = 28;

AEarthNight::AEarthNight()
{
	PrimaryActorTick.bCanEverTick = true;
	RootComponent = CreateDefaultSubobject<USceneComponent>("Root");
	RootComponent->SetMobility(EComponentMobility::Movable);
}

void AEarthNight::BeginPlay()
{
	Super::BeginPlay();
	auto Json = [](const FString& Name)
	{
		FString Text;
		TSharedPtr<FJsonObject> Out;
		if (FFileHelper::LoadFileToString(Text, *(FPaths::ProjectContentDir() / TEXT("City") / Name))) FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Text), Out);
		return Out;
	};
	const TSharedPtr<FJsonObject> City = Json(TEXT("city.json"));
	if (!City) return;
	for (const auto& T : City->GetArrayField(TEXT("tiles")))
	{
		const TSharedPtr<FJsonObject> Tile = Json(T->AsString() + TEXT(".json"));
		const TArray<TSharedPtr<FJsonValue>>* List;
		if (!Tile || !Tile->TryGetArrayField(TEXT("lamps"), List)) continue;
		for (const auto& Item : *List)
		{
			const TSharedPtr<FJsonObject> O = Item->AsObject();
			const auto& A = O->GetArrayField(TEXT("at"));
			// The arm of the modelled lamp reaches 2.35 m towards +Y, the head hangs at 8.6 m.
			Lamps.Add(FTransform(FRotator(0, O->GetNumberField(TEXT("yaw")), 0), FVector(A[0]->AsNumber(), A[1]->AsNumber(), A[2]->AsNumber())).TransformPosition(FVector(0, 235, 855)));
		}
	}
	for (int32 I = 0; I < FMath::Min(MaxLights, Lamps.Num()); ++I)
	{
		USpotLightComponent* L = NewObject<USpotLightComponent>(this);
		L->SetupAttachment(RootComponent);
		L->SetMobility(EComponentMobility::Movable);
		L->SetIntensityUnits(ELightUnits::Lumens);
		L->SetIntensity(0);
		L->SetLightColor(FLinearColor(1.f, .74f, .45f));
		L->SetAttenuationRadius(2600.f);
		L->SetInnerConeAngle(30.f);
		L->SetOuterConeAngle(72.f);
		L->SetCastShadows(false);
		L->SetVisibility(false);
		L->RegisterComponent();
		AddInstanceComponent(L);
		L->SetWorldRotation(FRotator(-90, 0, 0));
		Lights.Add(L);
		Holds.Add(INDEX_NONE);
	}
}

void AEarthNight::Tick(float Seconds)
{
	Super::Tick(Seconds);
	if ((Scan -= Seconds) > 0) return;
	Scan = .4f;
	const AEarthGameMode* G = GetWorld()->GetAuthGameMode<AEarthGameMode>();
	const APlayerController* PC = GetWorld()->GetFirstPlayerController();
	const APawn* Me = PC ? PC->GetPawn() : nullptr;
	if (!G || !G->Weather || !Me) return;
	const float Dark = G->Weather->Night;
	if (Dark < .3f) { for (USpotLightComponent* L : Lights) L->SetVisibility(false); return; }

	// The lamps closest to a point a little ahead of the player.
	const FVector2D At = FVector2D(Me->GetActorLocation() + PC->GetControlRotation().Vector() * 2500.f);
	TArray<TPair<double, int32>> Near;
	for (int32 I = 0; I < Lamps.Num(); ++I) { const double D = FVector2D::Distance(FVector2D(Lamps[I]), At); if (D < 16000) Near.Add(TPair<double, int32>(D, I)); }
	Near.Sort([](const TPair<double, int32>& A, const TPair<double, int32>& B) { return A.Key < B.Key; });
	if (Near.Num() > Lights.Num()) Near.SetNum(Lights.Num());
	TSet<int32> Wanted;
	for (const auto& N : Near) Wanted.Add(N.Value);
	// Lights that already stand at a wanted lamp stay there; the others move.
	for (int32& H : Holds) if (!Wanted.Remove(H)) H = INDEX_NONE;
	for (int32 I = 0; I < Lights.Num(); ++I)
	{
		if (Holds[I] == INDEX_NONE && Wanted.Num())
		{
			auto First = Wanted.CreateIterator();
			Holds[I] = *First;
			First.RemoveCurrent();
			Lights[I]->SetWorldLocation(Lamps[Holds[I]]);
		}
		Lights[I]->SetVisibility(Holds[I] != INDEX_NONE);
		Lights[I]->SetIntensity(9000.f * Dark);
	}
}
