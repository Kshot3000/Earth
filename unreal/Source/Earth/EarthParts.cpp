#include "EarthParts.h"
#include "Components/StaticMeshComponent.h"
#include "Dom/JsonObject.h"
#include "Engine/StaticMesh.h"
#include "GameFramework/Actor.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"

DEFINE_LOG_CATEGORY_STATIC(LogEarthParts, Log, All);

static const TSharedPtr<FJsonObject>& PartsFile()
{
	static TSharedPtr<FJsonObject> File;
	static bool bRead = false;
	if (!bRead)
	{
		bRead = true;
		FString Text;
		if (FFileHelper::LoadFileToString(Text, *(FPaths::ProjectContentDir() / TEXT("City/parts.json")))) FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Text), File);
		if (!File) UE_LOG(LogEarthParts, Warning, TEXT("EARTHLOG no Content/City/parts.json. Run scripts/city.sh."));
	}
	return File;
}

static UStaticMesh* PartMesh(const FString& Asset)
{
	return LoadObject<UStaticMesh>(nullptr, *FString::Printf(TEXT("/Game/Models/%s.%s"), *Asset, *Asset), nullptr, LOAD_NoWarn | LOAD_Quiet);
}

static FVector ToVector(const TArray<TSharedPtr<FJsonValue>>& A) { return A.Num() < 3 ? FVector::ZeroVector : FVector(A[0]->AsNumber(), A[1]->AsNumber(), A[2]->AsNumber()); }

FEarthParts FEarthParts::Build(AActor* Owner, USceneComponent* Parent, const FString& Model, float Paint)
{
	FEarthParts Out;
	USceneComponent* Holder = NewObject<USceneComponent>(Owner);
	Holder->SetupAttachment(Parent);
	Holder->SetRelativeRotation(FRotator(0, -90, 0));
	Holder->RegisterComponent();
	Owner->AddInstanceComponent(Holder);
	Out.Nodes.Add(TEXT("root"), Holder);

	TMap<FString, FVector> Pivots;
	const TSharedPtr<FJsonObject>* Info = nullptr;
	if (PartsFile() && PartsFile()->TryGetObjectField(Model, Info))
	{
		Out.Size = ToVector((*Info)->GetArrayField(TEXT("size")));
		for (const auto& Pair : (*Info)->GetObjectField(TEXT("nodes"))->Values) Pivots.Add(FString(*Pair.Key), ToVector(Pair.Value->AsArray()));
	}
	if (!Pivots.Contains(TEXT("body"))) Pivots.Add(TEXT("body"), FVector::ZeroVector);

	// Forearms hang from upper arms and shins from thighs; the rest hangs from the holder.
	auto Above = [](const FString& Name) { return Name.StartsWith(TEXT("forearm")) ? Name.Replace(TEXT("forearm"), TEXT("upper_arm")) : Name.StartsWith(TEXT("shin")) ? Name.Replace(TEXT("shin"), TEXT("thigh")) : FString(); };
	auto Add = [&](const FString& Name, USceneComponent* Up, const FVector& Offset)
	{
		UStaticMesh* Mesh = PartMesh(FString::Printf(TEXT("SM_%s_%s"), *Model, *Name));
		if (!Mesh && Name == TEXT("body")) Mesh = PartMesh(TEXT("SM_") + Model);   // not split yet: show it whole
		UStaticMeshComponent* C = NewObject<UStaticMeshComponent>(Owner);
		C->SetupAttachment(Up);
		C->SetStaticMesh(Mesh);
		C->SetRelativeLocation(Offset);
		C->SetCollisionEnabled(ECollisionEnabled::NoCollision);
		C->SetCustomPrimitiveDataFloat(0, Paint);
		C->RegisterComponent();
		Owner->AddInstanceComponent(C);
		Out.Nodes.Add(Name, C);
	};
	for (const auto& [Name, Pivot] : Pivots) if (Above(Name).IsEmpty()) Add(Name, Holder, Pivot);
	for (const auto& [Name, Pivot] : Pivots)
	{
		const FString Up = Above(Name);
		if (Up.IsEmpty()) continue;
		const FVector* Base = Pivots.Find(Up);
		Add(Name, Base ? Out.Nodes[Up] : Holder, Base ? Pivot - *Base : Pivot);
	}
	return Out;
}

void FEarthParts::Swing(const TCHAR* Name, float Radians) const
{
	if (USceneComponent* C = Find(Name)) C->SetRelativeRotation(FQuat(FVector(1, 0, 0), -Radians));
}
