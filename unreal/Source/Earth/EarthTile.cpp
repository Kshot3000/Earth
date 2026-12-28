#include "EarthTile.h"
#include "Async/Async.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Dom/JsonObject.h"
#include "Engine/AssetManager.h"
#include "Engine/StaticMesh.h"
#include "Engine/StreamableManager.h"
#include "Misc/CommandLine.h"
#include "Misc/FileHelper.h"
#include "Misc/PackageName.h"
#include "Misc/Parse.h"
#include "Misc/Paths.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"

const TCHAR* AEarthTile::GroundTag = TEXT("Ground");

static FString PartPath(const FString& Id, const FString& Part) { return FString::Printf(TEXT("/Game/City/SM_%s_%s"), *Id, *Part); }
static FString ModelPath(const FString& Model) { return TEXT("/Game/Models/SM_") + Model; }
static FSoftObjectPath MeshAt(const FString& Package) { return FSoftObjectPath(Package + TEXT(".") + FPackageName::GetShortName(Package)); }

AEarthTile::AEarthTile() { RootComponent = CreateDefaultSubobject<USceneComponent>("Root"); }

// ---------------------------------------------------------------- the file

TSharedPtr<FJsonObject> AEarthTile::Read(const FString& Name)
{
	FString Text;
	TSharedPtr<FJsonObject> Out;
	if (FFileHelper::LoadFileToString(Text, *(FPaths::ProjectContentDir() / TEXT("City") / Name + TEXT(".json")))) FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Text), Out);
	return Out;
}

FVector AEarthTile::Vec(const TArray<TSharedPtr<FJsonValue>>& A) { return FVector(A[0]->AsNumber(), A[1]->AsNumber(), A.Num() > 2 ? A[2]->AsNumber() : 0); }

/** Runs on another thread: nothing here may touch the world or an asset. */
TSharedPtr<FEarthTileData> AEarthTile::ReadData(const FString& Name)
{
	const TSharedPtr<FEarthTileData> Out = MakeShared<FEarthTileData>();
	const TSharedPtr<FJsonObject> T = Read(Name);
	if (!T) return Out;
	Out->Origin = Vec(T->GetArrayField(TEXT("origin")));

	auto At = [](const TSharedPtr<FJsonObject>& O) { return Vec(O->GetArrayField(TEXT("at"))); };
	auto Each = [&T](const TCHAR* Key, TFunctionRef<void(const TSharedPtr<FJsonObject>&)> Do)
	{
		const TArray<TSharedPtr<FJsonValue>>* List;
		if (T->TryGetArrayField(Key, List)) for (const auto& V : *List) Do(V->AsObject());
	};
	auto Place = [&Out](const FString& Model, const FVector& Where, float Yaw, const FVector& Scale, uint32 Seed)
	{
		FEarthTileData::FPlaced& P = Out->Placed.FindOrAdd(Model);
		P.At.Add(FTransform(FRotator(0, Yaw, 0), Where, Scale));
		P.Seeds.Add((Seed % 10007) / 10007.f);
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
	Each(TEXT("lamps"), [&](const TSharedPtr<FJsonObject>& O)
	{
		const float Yaw = O->GetNumberField(TEXT("yaw"));
		Place(TEXT("street_light"), At(O), Yaw, FVector::OneVector, 0);
		Out->Lamps.Add(FTransform(FRotator(0, Yaw, 0), At(O)));
	});
	Each(TEXT("stops"), [&](const TSharedPtr<FJsonObject>& O) { Place(TEXT("stop_sign"), At(O), O->GetNumberField(TEXT("yaw")), FVector::OneVector, 0); });
	Each(TEXT("parked"), [&](const TSharedPtr<FJsonObject>& O)
	{
		static const TCHAR* Cars[] = { TEXT("sedan"), TEXT("suv"), TEXT("pickup"), TEXT("hatchback"), TEXT("suv"), TEXT("minivan") };
		const float Pick = O->GetNumberField(TEXT("pick"));
		Place(Cars[FMath::Min(5, int32(Pick * 6))], At(O), O->GetNumberField(TEXT("yaw")), FVector::OneVector, uint32(Pick * 99991));
	});
	Each(TEXT("objects"), [&](const TSharedPtr<FJsonObject>& O)
	{
		FString Kind = O->GetStringField(TEXT("kind"));
		if (Kind == TEXT("busstop")) Kind = TEXT("bus_shelter");
		if (Kind == TEXT("pole")) Kind = TEXT("power_pole");
		const FVector P = At(O);
		double Scale = 1;
		O->TryGetNumberField(TEXT("scale"), Scale);
		Place(Kind, P, O->GetNumberField(TEXT("yaw")), FVector(Scale), GetTypeHash(FIntPoint(int32(P.X), int32(P.Y))));
	});
	Each(TEXT("roads"), [&](const TSharedPtr<FJsonObject>& O)
	{
		FEarthRoad& R = Out->Roads.AddDefaulted_GetRef();
		O->TryGetStringField(TEXT("class"), R.Class); O->TryGetStringField(TEXT("name"), R.Name);
		O->TryGetStringField(TEXT("from"), R.From); O->TryGetStringField(TEXT("to"), R.To);
		R.Width = O->GetNumberField(TEXT("width")); O->TryGetNumberField(TEXT("oneway"), R.OneWay); O->TryGetNumberField(TEXT("kmh"), R.Kmh); O->TryGetNumberField(TEXT("level"), R.Level);
		O->TryGetBoolField(TEXT("walk"), R.bWalk);
		auto Pair = [&O](const TCHAR* Key, TFunctionRef<void(int32, double)> Put) { const TArray<TSharedPtr<FJsonValue>>* A; if (O->TryGetArrayField(Key, A)) for (int32 I = 0; I < FMath::Min(2, A->Num()); ++I) Put(I, (*A)[I]->AsNumber()); };
		Pair(TEXT("control"), [&R](int32 I, double V) { R.Control[I] = V; });
		Pair(TEXT("nodes"), [&R](int32 I, double V) { R.Node[I] = V; });
		Pair(TEXT("back"), [&R](int32 I, double V) { R.Back[I] = V; });
		for (const auto& P : O->GetArrayField(TEXT("line"))) R.Line.Add(FVector2D(Vec(P->AsArray())));
	});
	Each(TEXT("animals"), [&](const TSharedPtr<FJsonObject>& O)
	{
		FEarthHome& H = Out->Homes.AddDefaulted_GetRef();
		O->TryGetStringField(TEXT("kind"), H.Kind); H.At = At(O);
		O->TryGetNumberField(TEXT("r"), H.Reach); O->TryGetNumberField(TEXT("n"), H.Count);
	});
	Each(TEXT("signals"), [&](const TSharedPtr<FJsonObject>& O)
	{
		FEarthSignal& S = Out->Signals.AddDefaulted_GetRef();
		S.At = At(O);
		S.Yaw = O->GetNumberField(TEXT("yaw")); S.Node = O->GetNumberField(TEXT("node")); S.Axis = O->GetNumberField(TEXT("axis")); S.Arm = O->GetNumberField(TEXT("arm"));
	});
	return Out;
}

// ---------------------------------------------------------------- coming

void AEarthTile::Begin(const FString& Name)
{
	Id = Name;
	Began = FPlatformTime::Seconds();
	Stage = EStage::Read;
	Reading = Async(EAsyncExecution::ThreadPool, [Name] { return ReadData(Name); });
}

bool AEarthTile::Step()
{
	const double T0 = FPlatformTime::Seconds();
	switch (Stage)
	{
	case EStage::Read:
		if (!Reading.IsReady()) return false;
		Data = Reading.Get();
		Doing = TEXT("list of meshes");
		List();
		Stage = EStage::List;
		break;
	case EStage::List:
		Doing = TEXT("looking for meshes");
		if (Look()) break;
		if (Wanted.Num()) Meshes = UAssetManager::GetStreamableManager().RequestAsyncLoad(MoveTemp(Wanted), FStreamableDelegate());
		Stage = EStage::Load;
		break;
	case EStage::Load:
		if (Meshes && !Meshes->HasLoadCompleted() && !Meshes->WasCanceled()) return false;
		Doing = TEXT("meshes in memory");
		Stage = EStage::Ground;
		Next = 0;
		break;
	case EStage::Ground:
		if (Parts.IsValidIndex(Next)) { Doing = Parts[Next]; ShowPart(Parts[Next++]); break; }
		Stage = EStage::Things;
		Next = 0;
		break;
	case EStage::Things:
		if (Models.IsValidIndex(Next)) { Doing = Models[Next]; ShowThings(); break; }
		Stage = EStage::Ready;
		Data->Placed.Empty();
		return false;
	case EStage::Leaving:
		if (!Shown.Num()) { Stage = EStage::Gone; return false; }
		Doing = TEXT("away with ") + GetNameSafe(Shown.Last());
		if (UPrimitiveComponent* C = Shown.Pop()) C->DestroyComponent();
		break;
	default:
		return false;
	}
	const double Took = FPlatformTime::Seconds() - T0;
	if (Took > Longest) { Longest = Took; LongestWas = Doing; }
	return true;
}

void AEarthTile::Finish()
{
	bAtOnce = true;
	while (Stage < EStage::Ready)
	{
		if (Step()) continue;
		if (Stage == EStage::Read) Reading.Wait();
		else if (Stage == EStage::Load && Meshes) Meshes->WaitUntilComplete();
	}
}

void AEarthTile::Leave()
{
	if (IsLeaving()) return;
	Stage = EStage::Leaving;
	Set = nullptr;
	Meshes.Reset();
	Longest = 0;
	LongestWas.Empty();
}

/** Everything this tile may have a mesh for. */
void AEarthTile::List()
{
	Parts = { TEXT("terrain"), TEXT("decks"), TEXT("water"), TEXT("bank"), TEXT("marks") };
	for (int32 I = 0; I < 16; ++I) Parts.Add(FString::Printf(TEXT("buildings_%d"), I));
	Data->Placed.GetKeys(Models);
	Next = 0;
}

/** Drops the ones that were not imported, a few at a time because each needs a look at the disk. False when all are checked. */
bool AEarthTile::Look()
{
	for (int32 Some = 0; Some < 8; ++Some)
	{
		const int32 M = Next - Parts.Num();
		if (M >= Models.Num()) return false;
		const FString Path = M < 0 ? PartPath(Id, Parts[Next]) : ModelPath(Models[M]);
		if (FPackageName::DoesPackageExist(Path)) { Wanted.Add(MeshAt(Path)); ++Next; }
		else if (M < 0) Parts.RemoveAt(Next);
		else { Missing.Add(Models[M]); Models.RemoveAt(M); }
	}
	return true;
}

void AEarthTile::Keep(UPrimitiveComponent* C)
{
	C->RegisterComponent();
	AddInstanceComponent(C);
	Shown.Add(C);
}

void AEarthTile::ShowPart(const FString& Part)
{
	const FSoftObjectPath Path = MeshAt(PartPath(Id, Part));
	UStaticMesh* Mesh = Cast<UStaticMesh>(Path.ResolveObject());
	if (!Mesh) return;
	UStaticMeshComponent* C = NewObject<UStaticMeshComponent>(this, *Path.GetAssetName());
	C->SetupAttachment(RootComponent);
	C->SetStaticMesh(Mesh);
	C->SetRelativeLocation(Data->Origin);
	C->SetCollisionProfileName(Part == TEXT("water") || Part == TEXT("marks") ? TEXT("NoCollision") : TEXT("BlockAll"));
	if (Part == TEXT("marks")) C->SetCastShadow(false);   // road markings lie on the ground
	if (Part == TEXT("terrain") || Part == TEXT("decks")) C->ComponentTags.Add(GroundTag);
	Keep(C);
}

/** The next few of one model: each of them also needs a body to bump into, and that takes time. */
void AEarthTile::ShowThings()
{
	const FEarthTileData::FPlaced& P = Data->Placed[Models[Next]];
	if (!Set)
	{
		const FSoftObjectPath Path = MeshAt(ModelPath(Models[Next]));
		UStaticMesh* Mesh = Cast<UStaticMesh>(Path.ResolveObject());
		if (!Mesh) { Missing.Add(Models[Next++]); return; }
		Set = NewObject<UInstancedStaticMeshComponent>(this, *Path.GetAssetName());
		Set->SetupAttachment(RootComponent);
		Set->SetStaticMesh(Mesh);
		Set->SetNumCustomDataFloats(1);   // a number from 0 to 1 that the materials turn into a paint colour
		if (Mesh->GetBounds().SphereRadius < 120 && !Models[Next].StartsWith(TEXT("boulder"))) Set->SetCullDistances(20000, 25000);   // bins and air conditioners: too small to see from 250 m
		Set->SetCollisionProfileName(TEXT("BlockAll"));
		Keep(Set);
		Done = 0;
	}
	const int32 Some = FMath::Min(P.At.Num() - Done, bAtOnce ? MAX_int32 : 64), First = Set->GetInstanceCount();   // the player may have taken a parked car already
	Set->AddInstances(TArray<FTransform>(P.At.GetData() + Done, Some), false, true);
	for (int32 I = 0; I < Some; ++I) Set->SetCustomDataValue(First + I, 0, P.Seeds[Done + I], false);
	Placed += Some;
	if ((Done += Some) < P.At.Num()) return;
	Set->MarkRenderStateDirty();
	Set = nullptr;
	++Next;
}
