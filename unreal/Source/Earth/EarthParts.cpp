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

void FEarthParts::Load(const FString& Model, TArray<TObjectPtr<UObject>>& Keep)
{
	if (UStaticMesh* Mesh = PartMesh(TEXT("SM_") + Model)) Keep.Add(Mesh);
	const TSharedPtr<FJsonObject>* Info = nullptr;
	if (!PartsFile() || !PartsFile()->TryGetObjectField(Model, Info)) return;
	for (const auto& Pair : (*Info)->GetObjectField(TEXT("nodes"))->Values)
		if (UStaticMesh* Mesh = PartMesh(FString::Printf(TEXT("SM_%s_%s"), *Model, *FString(*Pair.Key)))) Keep.Add(Mesh);
}

bool FEarthParts::Exists(const FString& Model) { return PartMesh(TEXT("SM_") + Model) != nullptr; }

FEarthParts FEarthParts::Build(AActor* Owner, USceneComponent* Parent, const FString& Model, float Paint)
{
	FEarthParts Out;
	Out.Kind = Model; Out.Colour = Paint;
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

void FEarthParts::Seen(float Metres, float Limit)
{
	const bool bNow = Metres < (bFine ? Limit * 1.1f : Limit);
	if (bNow == bFine) return;
	USceneComponent* Root = Find(TEXT("root"));
	if (!Whole && Root)
	{
		UStaticMesh* Mesh = PartMesh(TEXT("SM_") + Kind);
		if (!Mesh) return;
		Whole = NewObject<UStaticMeshComponent>(Root->GetOwner());
		Whole->SetupAttachment(Root);
		Whole->SetStaticMesh(Mesh);
		Whole->SetCollisionEnabled(ECollisionEnabled::NoCollision);
		Whole->SetCustomPrimitiveDataFloat(0, Colour);
		Whole->RegisterComponent();
		Root->GetOwner()->AddInstanceComponent(Whole);
	}
	if (!Whole) return;
	bFine = bNow;
	Whole->SetVisibility(!bFine);
	for (const auto& [Name, Node] : Nodes) if (Node != Root) Node->SetVisibility(bFine);
}

void FEarthParts::Swing(const TCHAR* Name, float Radians) const
{
	if (USceneComponent* C = Find(Name)) C->SetRelativeRotation(FQuat(FVector(1, 0, 0), -Radians));
}

void FEarthParts::Walk(float Phase, float Stride, bool bWave) const
{
	if (!bFine) return;
	const float Slow = FMath::Min(Stride, 1.f), Fast = FMath::Clamp(Stride - 1.f, 0.f, 1.f);
	for (int32 I = 0; I < 2; ++I)
	{
		const float P = Phase + (I ? PI : 0.f), S = FMath::Sin(P);
		const TCHAR* Names[2][4] = { { TEXT("thigh_L"), TEXT("shin_L"), TEXT("upper_arm_L"), TEXT("forearm_L") }, { TEXT("thigh_R"), TEXT("shin_R"), TEXT("upper_arm_R"), TEXT("forearm_R") } };
		Swing(Names[I][0], -S * (.42f * Slow + .32f * Fast));
		Swing(Names[I][1], FMath::Max(0.f, FMath::Sin(P - 1.1f)) * (.75f * Slow + .75f * Fast) + .03f);
		Swing(Names[I][2], S * (.36f * Slow + .45f * Fast));
		Swing(Names[I][3], -(.18f + .12f * Slow + 1.2f * Fast));
	}
	if (bWave)
	{
		Swing(TEXT("upper_arm_R"), -1.9f);
		Swing(TEXT("forearm_R"), -1.1f + .35f * FMath::Sin(Phase * 3.f));
	}
}

void FEarthParts::Trot(float Phase, float Reach, bool bBound) const
{
	if (!bFine) return;
	static const TCHAR* Legs[4][2] = { { TEXT("thigh_FL"), TEXT("shin_FL") }, { TEXT("thigh_FR"), TEXT("shin_FR") }, { TEXT("thigh_RL"), TEXT("shin_RL") }, { TEXT("thigh_RR"), TEXT("shin_RR") } };
	static constexpr float Paired[4] = { 0.f, .5f, PI, PI + .4f }, Crossed[4] = { 0.f, PI, PI, 0.f };
	for (int32 I = 0; I < 4; ++I)
	{
		const float P = Phase + (bBound ? Paired[I] : Crossed[I]);
		Swing(Legs[I][0], -FMath::Sin(P) * Reach);
		Swing(Legs[I][1], FMath::Max(0.f, FMath::Sin(P - 1.1f)) * Reach * 1.5f);
	}
}

void FEarthParts::Flap(float Lift) const
{
	// Parts face +Y, so the left side is +X. A turn about +Y lowers it.
	if (USceneComponent* L = Find(TEXT("wing_L"))) L->SetRelativeRotation(FQuat(FVector(0, 1, 0), -Lift));
	if (USceneComponent* R = Find(TEXT("wing_R"))) R->SetRelativeRotation(FQuat(FVector(0, 1, 0), Lift));
}

void FEarthParts::Show(const TCHAR* Name, bool bShow) const
{
	if (USceneComponent* C = Find(Name)) C->SetVisibility(bShow);
}
