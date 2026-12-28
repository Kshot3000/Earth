#include "EarthTile.h"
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

const TCHAR* AEarthTile::GroundTag = TEXT("Ground");

TSharedPtr<FJsonObject> AEarthTile::Read(const FString& Name)
{
	FString Text;
	TSharedPtr<FJsonObject> Out;
	if (FFileHelper::LoadFileToString(Text, *(FPaths::ProjectContentDir() / TEXT("City") / Name + TEXT(".json")))) FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Text), Out);
	return Out;
}

FVector AEarthTile::Vec(const TArray<TSharedPtr<FJsonValue>>& A) { return FVector(A[0]->AsNumber(), A[1]->AsNumber(), A.Num() > 2 ? A[2]->AsNumber() : 0); }

AEarthTile::AEarthTile() { RootComponent = CreateDefaultSubobject<USceneComponent>("Root"); }

bool AEarthTile::Load(const FString& Name, TSet<FString>& Missing)
{
	Id = Name;
	const TSharedPtr<FJsonObject> T = Read(Id);
	if (!T) return false;
	const FVector Origin = Vec(T->GetArrayField(TEXT("origin")));

	const double Size = T->GetNumberField(TEXT("size"));
	Area = FBox2D(FVector2D(Origin), FVector2D(Origin) + FVector2D(Size, Size));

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

	auto At = [](const TSharedPtr<FJsonObject>& O) { return Vec(O->GetArrayField(TEXT("at"))); };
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
	ShowPlaced(Missing);
	return true;
}

void AEarthTile::ShowPlaced(TSet<FString>& Missing)
{
	for (const auto& [Name, List] : Waiting)
	{
		UInstancedStaticMeshComponent* C = Set(Name);
		if (!C) { Missing.Add(Name); continue; }
		C->AddInstances(List, false, true);
		const TArray<float>& S = Seeds[Name];
		for (int32 I = 0; I < S.Num(); ++I) C->SetCustomDataValue(I, 0, S[I], false);
		C->MarkRenderStateDirty();
		Placed += List.Num();
	}
	Waiting.Empty(); Seeds.Empty();
}

void AEarthTile::Place(const FString& Model, const FVector& Where, float Yaw, const FVector& Scale, uint32 Seed)
{
	Waiting.FindOrAdd(Model).Add(FTransform(FRotator(0, Yaw, 0), Where, Scale));
	Seeds.FindOrAdd(Model).Add((Seed % 10007) / 10007.f);
}

UInstancedStaticMeshComponent* AEarthTile::Set(const FString& Model)
{
	const FString Asset = TEXT("SM_") + Model, Path = FString::Printf(TEXT("/Game/Models/%s.%s"), *Asset, *Asset);
	UStaticMesh* Mesh = LoadObject<UStaticMesh>(nullptr, *Path, nullptr, LOAD_NoWarn | LOAD_Quiet);
	if (!Mesh) return nullptr;
	UInstancedStaticMeshComponent* C = NewObject<UInstancedStaticMeshComponent>(this, *Asset);
	C->SetupAttachment(RootComponent);
	C->SetStaticMesh(Mesh);
	C->SetNumCustomDataFloats(1);   // a number from 0 to 1 that the materials turn into a paint colour
	C->SetCollisionProfileName(TEXT("BlockAll"));
	C->RegisterComponent();
	AddInstanceComponent(C);
	return C;
}

