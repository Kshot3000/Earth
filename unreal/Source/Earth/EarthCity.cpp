#include "EarthCity.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Dom/JsonObject.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "Materials/MaterialInterface.h"
#include "Misc/CommandLine.h"
#include "Misc/FileHelper.h"
#include "Misc/Parse.h"
#include "Misc/Paths.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"

DEFINE_LOG_CATEGORY_STATIC(LogEarthCity, Log, All);

static const TCHAR* GroundTag = TEXT("Ground");

static TSharedPtr<FJsonObject> ReadJson(const FString& File)
{
	FString Text;
	TSharedPtr<FJsonObject> Out;
	if (FFileHelper::LoadFileToString(Text, *File)) FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Text), Out);
	return Out;
}
static FVector Vec(const TArray<TSharedPtr<FJsonValue>>& A) { return FVector(A[0]->AsNumber(), A[1]->AsNumber(), A.Num() > 2 ? A[2]->AsNumber() : 0); }
static FVector At(const TSharedPtr<FJsonObject>& O) { return Vec(O->GetArrayField(TEXT("at"))); }

AEarthCity::AEarthCity() { RootComponent = CreateDefaultSubobject<USceneComponent>("Root"); }

bool AEarthCity::Load()
{
	const double T0 = FPlatformTime::Seconds();
	const TSharedPtr<FJsonObject> Info = ReadJson(FPaths::ProjectContentDir() / TEXT("City/city.json"));
	if (!Info) { UE_LOG(LogEarthCity, Warning, TEXT("No Content/City/city.json. Run scripts/city.sh and scripts/assets.sh.")); return false; }
	Spawn = Vec(Info->GetArrayField(TEXT("spawn")));
	WaterLevel = Info->GetNumberField(TEXT("waterLevel"));
	for (const auto& T : Info->GetArrayField(TEXT("tiles"))) LoadTile(T->AsString());

	Horizon();

	int32 Placed = 0;
	for (auto& [Name, List] : Waiting)
	{
		UInstancedStaticMeshComponent* C = Set(Name);
		if (!C) continue;
		C->AddInstances(List, false, true);
		const TArray<float>& S = Seeds[Name];
		for (int32 I = 0; I < S.Num(); ++I) C->SetCustomDataValue(I, 0, S[I], false);
		C->MarkRenderStateDirty();
		Placed += List.Num();
	}
	Waiting.Empty(); Seeds.Empty();
	UE_LOG(LogEarthCity, Display, TEXT("EARTHLOG city: %d placed, %d kinds, %d roads, %.1f s"), Placed, Sets.Num(), Roads.Num(), FPlatformTime::Seconds() - T0);
	if (Missing.Num()) UE_LOG(LogEarthCity, Warning, TEXT("EARTHLOG models not imported: %s"), *FString::Join(Missing.Array(), TEXT(", ")));
	return true;
}

void AEarthCity::Horizon()
{
	// Beyond the tiles: the lake to the east and flat land to the west, so that the world does not end at the last tile.
	UStaticMesh* Plane = LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Plane.Plane"));
	const FVector2D Mid = Area.GetCenter();
	const double Far = 1.2e7;
	auto Put = [&](const TCHAR* Material, const FBox2D& B, double Z)
	{
		UStaticMeshComponent* C = NewObject<UStaticMeshComponent>(this);
		C->SetupAttachment(RootComponent);
		C->SetStaticMesh(Plane);
		C->SetMaterial(0, LoadObject<UMaterialInterface>(nullptr, Material, nullptr, LOAD_NoWarn | LOAD_Quiet));
		C->SetRelativeLocation(FVector(B.GetCenter(), Z));
		C->SetRelativeScale3D(FVector(B.GetSize() / 100., 1));
		C->SetCollisionProfileName(TEXT("NoCollision"));
		C->SetCastShadow(false);
		C->RegisterComponent();
		AddInstanceComponent(C);
	};
	const double Coast = Mid.X + Area.GetSize().X * .17;   // Kenosha's shore runs north to south
	// Only outside the tiles: some ground by the harbor lies as low as the lake.
	const TCHAR* Water = TEXT("/Game/Materials/M_Water.M_Water");
	Put(Water, FBox2D(FVector2D(Area.Max.X, Mid.Y - Far), FVector2D(Mid.X + Far, Mid.Y + Far)), WaterLevel);
	Put(Water, FBox2D(FVector2D(Coast, Mid.Y - Far), FVector2D(Area.Max.X, Area.Min.Y)), WaterLevel);
	Put(Water, FBox2D(FVector2D(Coast, Area.Max.Y), FVector2D(Area.Max.X, Mid.Y + Far)), WaterLevel);
	Put(TEXT("/Game/Materials/M_Land.M_Land"), FBox2D(FVector2D(Mid.X - Far, Mid.Y - Far), FVector2D(Area.Min.X, Mid.Y + Far)), WaterLevel + 700);
	Put(TEXT("/Game/Materials/M_Land.M_Land"), FBox2D(FVector2D(Area.Min.X, Mid.Y - Far), FVector2D(Coast, Area.Min.Y)), WaterLevel + 300);
	Put(TEXT("/Game/Materials/M_Land.M_Land"), FBox2D(FVector2D(Area.Min.X, Area.Max.Y), FVector2D(Coast, Mid.Y + Far)), WaterLevel + 300);
}

void AEarthCity::LoadTile(const FString& Id)
{
	const TSharedPtr<FJsonObject> T = ReadJson(FPaths::ProjectContentDir() / TEXT("City") / Id + TEXT(".json"));
	if (!T) return;
	const FVector Origin = Vec(T->GetArrayField(TEXT("origin")));

	const double Size = T->GetNumberField(TEXT("size"));
	Area += FBox2D(FVector2D(Origin), FVector2D(Origin) + FVector2D(Size, Size));

	TArray<FString> Parts = { TEXT("terrain"), TEXT("water"), TEXT("bank"), TEXT("decks"), TEXT("marks") };
	for (int32 I = 0; I < 16; ++I) Parts.Add(FString::Printf(TEXT("buildings_%d"), I));
	for (const FString& Part : Parts)
	{
		const FString Asset = FString::Printf(TEXT("SM_%s_%s"), *Id, *Part), Path = FString::Printf(TEXT("/Game/City/%s.%s"), *Asset, *Asset);
		UStaticMesh* Mesh = LoadObject<UStaticMesh>(nullptr, *Path, nullptr, LOAD_NoWarn | LOAD_Quiet);
		if (!Mesh) continue;
		UStaticMeshComponent* C = NewObject<UStaticMeshComponent>(this, *Asset);
		C->SetupAttachment(RootComponent);
		C->SetStaticMesh(Mesh);
		C->SetRelativeLocation(Origin);
		C->SetCollisionProfileName(Part == TEXT("water") || Part == TEXT("marks") ? TEXT("NoCollision") : TEXT("BlockAll"));
		if (Part == TEXT("marks")) C->SetCastShadow(false);   // road markings lie on the ground
		if (Part == TEXT("terrain") || Part == TEXT("decks")) C->ComponentTags.Add(GroundTag);
		C->RegisterComponent();
		AddInstanceComponent(C);
	}

	auto Each = [&T](const TCHAR* Key, TFunctionRef<void(const TSharedPtr<FJsonObject>&)> Do)
	{
		const TArray<TSharedPtr<FJsonValue>>* List;
		if (T->TryGetArrayField(Key, List)) for (const auto& V : *List) Do(V->AsObject());
	};
	Each(TEXT("models"), [&](const TSharedPtr<FJsonObject>& O) { Place(O->GetStringField(TEXT("name")), At(O), O->GetNumberField(TEXT("yaw")), Vec(O->GetArrayField(TEXT("scale"))), (uint32)O->GetNumberField(TEXT("seed"))); });
	// Leaves from late April to the end of October. Three shapes of each kind, turned at random.
	int32 Month = FDateTime::Now().GetMonth();
	FParse::Value(FCommandLine::Get(), TEXT("EarthMonth="), Month);
	const bool bBare = Month < 5 || Month > 10;
	Each(TEXT("trees"), [&](const TSharedPtr<FJsonObject>& O)
	{
		const FVector P = At(O);
		const int32 Kind = FMath::Clamp(int32(O->GetNumberField(TEXT("kind"))), 0, 3);
		const uint32 Seed = GetTypeHash(FIntPoint(int32(P.X), int32(P.Y)));
		const float S = O->GetNumberField(TEXT("scale"));
		Place(FString::Printf(TEXT("tree_%d_%d%s"), Kind, Seed % 3, bBare && Kind < 2 ? TEXT("_bare") : TEXT("")), P, (Seed / 3) % 360, FVector(S, S, S * (.9f + .2f * ((Seed / 1000) % 100) / 100.f)), Seed);
	});
	Each(TEXT("lamps"), [&](const TSharedPtr<FJsonObject>& O) { Place(TEXT("street_light"), At(O), O->GetNumberField(TEXT("yaw")), FVector::OneVector, 0); });
	Each(TEXT("stops"), [&](const TSharedPtr<FJsonObject>& O) { Place(TEXT("stop_sign"), At(O), O->GetNumberField(TEXT("yaw")), FVector::OneVector, 0); });
	Each(TEXT("parked"), [&](const TSharedPtr<FJsonObject>& O)
	{
		static const TCHAR* Cars[] = { TEXT("sedan"), TEXT("suv"), TEXT("pickup"), TEXT("hatchback"), TEXT("suv") };
		const float Pick = O->GetNumberField(TEXT("pick"));
		Place(Cars[FMath::Min(4, int32(Pick * 5))], At(O), O->GetNumberField(TEXT("yaw")), FVector::OneVector, uint32(Pick * 99991));
	});
	Each(TEXT("objects"), [&](const TSharedPtr<FJsonObject>& O)
	{
		FString Kind = O->GetStringField(TEXT("kind"));
		if (Kind == TEXT("busstop")) Kind = TEXT("bus_shelter");
		if (Kind == TEXT("pole")) Kind = TEXT("power_pole");
		const FVector P = At(O);
		Place(Kind, P, O->GetNumberField(TEXT("yaw")), FVector::OneVector, GetTypeHash(FIntPoint(int32(P.X), int32(P.Y))));
	});
	Each(TEXT("roads"), [&](const TSharedPtr<FJsonObject>& O)
	{
		FEarthRoad& R = Roads.AddDefaulted_GetRef();
		O->TryGetStringField(TEXT("class"), R.Class); O->TryGetStringField(TEXT("name"), R.Name);
		O->TryGetStringField(TEXT("from"), R.From); O->TryGetStringField(TEXT("to"), R.To);
		R.Width = O->GetNumberField(TEXT("width")); O->TryGetNumberField(TEXT("oneway"), R.OneWay); O->TryGetNumberField(TEXT("kmh"), R.Kmh); O->TryGetNumberField(TEXT("level"), R.Level);
		const TArray<TSharedPtr<FJsonValue>>* Ends;
		if (O->TryGetArrayField(TEXT("control"), Ends)) for (int32 I = 0; I < FMath::Min(2, Ends->Num()); ++I) R.Control[I] = (*Ends)[I]->AsNumber();
		for (const auto& P : O->GetArrayField(TEXT("line"))) R.Line.Add(FVector2D(Vec(P->AsArray())));
	});
}

void AEarthCity::Place(const FString& Model, const FVector& Where, float Yaw, const FVector& Scale, uint32 Seed)
{
	Waiting.FindOrAdd(Model).Add(FTransform(FRotator(0, Yaw, 0), Where, Scale));
	Seeds.FindOrAdd(Model).Add((Seed % 10007) / 10007.f);
}

UInstancedStaticMeshComponent* AEarthCity::Set(const FString& Model)
{
	if (const auto* Old = Sets.Find(Model)) return *Old;
	const FString Asset = TEXT("SM_") + Model, Path = FString::Printf(TEXT("/Game/Models/%s.%s"), *Asset, *Asset);
	UStaticMesh* Mesh = LoadObject<UStaticMesh>(nullptr, *Path, nullptr, LOAD_NoWarn | LOAD_Quiet);
	if (!Mesh) { Missing.Add(Model); return nullptr; }
	UInstancedStaticMeshComponent* C = NewObject<UInstancedStaticMeshComponent>(this, *Asset);
	C->SetupAttachment(RootComponent);
	C->SetStaticMesh(Mesh);
	C->SetNumCustomDataFloats(1);   // a number from 0 to 1 that the materials turn into a paint colour
	C->SetCollisionProfileName(TEXT("BlockAll"));
	C->RegisterComponent();
	AddInstanceComponent(C);
	return Sets.Add(Model, C);
}

float AEarthCity::GroundAt(const FVector2D& P, bool bGroundOnly) const
{
	TArray<FHitResult> Hits;
	GetWorld()->LineTraceMultiByObjectType(Hits, FVector(P, 60000), FVector(P, 10000), FCollisionObjectQueryParams(ECC_WorldStatic));
	for (const FHitResult& H : Hits) if (H.GetComponent() && (!bGroundOnly || H.GetComponent()->ComponentHasTag(GroundTag))) return H.ImpactPoint.Z;
	return WaterLevel;
}
