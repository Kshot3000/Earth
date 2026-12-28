#include "EarthCity.h"
#include "Components/StaticMeshComponent.h"
#include "Dom/JsonObject.h"
#include "EarthTile.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "GameFramework/Pawn.h"
#include "GameFramework/PlayerController.h"
#include "Materials/MaterialInterface.h"

DEFINE_LOG_CATEGORY_STATIC(LogEarthCity, Log, All);

// A tile comes when its middle is this close and goes when it is this far. In between it stays as it is.
static constexpr double TileClose = 270000, TileFar = 360000;
// Seconds in a frame for tiles.
static constexpr double TileShare = .002;

AEarthCity::AEarthCity()
{
	PrimaryActorTick.bCanEverTick = true;
	RootComponent = CreateDefaultSubobject<USceneComponent>("Root");
}

bool AEarthCity::Load()
{
	const double T0 = FPlatformTime::Seconds();
	const TSharedPtr<FJsonObject> Info = AEarthTile::Read(TEXT("city"));
	if (!Info) { UE_LOG(LogEarthCity, Warning, TEXT("No Content/City/city.json. Run scripts/city.sh and scripts/assets.sh.")); return false; }
	Spawn = AEarthTile::Vec(Info->GetArrayField(TEXT("spawn")));
	WaterLevel = Info->GetNumberField(TEXT("waterLevel"));

	// Tiles are Web Mercator tiles of zoom 14, named x_y. The middle of the map is at lon, lat, as in src/geo.js.
	const double Size = Info->GetNumberField(TEXT("tileSize")), N = 16384, Lat = FMath::DegreesToRadians(Info->GetNumberField(TEXT("lat")));
	const FVector2D Mid((Info->GetNumberField(TEXT("lon")) + 180) / 360 * N, (1 - FMath::Loge(FMath::Tan(Lat) + 1 / FMath::Cos(Lat)) / UE_DOUBLE_PI) / 2 * N);
	TArray<FString> Lake;   // tiles with nothing but water
	Info->TryGetStringArrayField(TEXT("lake"), Lake);
	for (const auto& T : Info->GetArrayField(TEXT("tiles")))
	{
		FString X, Y;
		if (!T->AsString().Split(TEXT("_"), &X, &Y)) continue;
		const FVector2D Corner = (FVector2D(FCString::Atoi(*X), FCString::Atoi(*Y)) - Mid) * Size;
		Squares.Add({ T->AsString(), FBox2D(Corner, Corner + FVector2D(Size, Size)), Lake.Contains(T->AsString()) });
		Area += Squares.Last().Box;
	}
	Horizon();
	Need(FVector2D(Spawn));

	int32 Placed = 0, Streets = 0;
	TSet<FString> Missing;
	EachTile([&](const AEarthTile& T) { Placed += T.Placed; Streets += T.Info().Roads.Num(); Missing.Append(T.Missing); });
	UE_LOG(LogEarthCity, Display, TEXT("EARTHLOG city: %d of %d tiles, %d placed, %d roads, %.1f s"), Tiles.Num(), Squares.Num(), Placed, Streets, FPlatformTime::Seconds() - T0);
	if (Missing.Num()) UE_LOG(LogEarthCity, Warning, TEXT("EARTHLOG models not imported: %s"), *FString::Join(Missing.Array(), TEXT(", ")));
	return true;
}

AEarthTile* AEarthCity::Open(const FSquare& S)
{
	if (const TObjectPtr<AEarthTile>* Old = Tiles.Find(S.Id)) return *Old;
	AEarthTile* T = GetWorld()->SpawnActor<AEarthTile>();
	if (!T) return nullptr;
	T->Begin(S.Id);
	Tiles.Add(S.Id, T);
	return T;
}

void AEarthCity::Arrived(const FSquare& S, AEarthTile& T)
{
	++Changes;
	if (S.Stand) S.Stand->SetVisibility(false);
	UE_LOG(LogEarthCity, Display, TEXT("EARTHLOG tile %s is there after %.1f s: %d placed, longest step %.1f ms (%s)"), *S.Id, FPlatformTime::Seconds() - T.Began, T.Placed, T.Longest * 1000, *T.LongestWas);
}

void AEarthCity::Need(const FVector2D& At)
{
	// All of them start to read before the first one is waited for.
	TArray<const FSquare*> Round;
	for (const FSquare& S : Squares)
	{
		if (FVector2D::Distance(S.Box.GetCenter(), At) >= TileClose) continue;
		if (const TObjectPtr<AEarthTile>* Old = Tiles.Find(S.Id); Old && (*Old)->IsLeaving()) { (*Old)->Destroy(); Tiles.Remove(S.Id); }
		Round.Add(&S);
		Open(S);
	}
	for (const FSquare* S : Round)
	{
		AEarthTile* T = Open(*S);
		if (!T || T->IsReady()) continue;
		T->Finish();
		Arrived(*S, *T);
	}
}

void AEarthCity::Tick(float Seconds)
{
	Super::Tick(Seconds);
	Before = MoveTemp(Doing);
	Doing.Reset();
	const APlayerController* PC = GetWorld()->GetFirstPlayerController();
	const APawn* Pawn = PC ? PC->GetPawn() : nullptr;
	if (!Pawn) return;
	const FVector2D Me(Pawn->GetActorLocation());

	struct FJob { double D; const FSquare* S; AEarthTile* T; };
	TArray<FJob> Jobs;
	for (const FSquare& S : Squares)
	{
		const double D = FVector2D::Distance(S.Box.GetCenter(), Me);
		const TObjectPtr<AEarthTile>* Has = Tiles.Find(S.Id);
		AEarthTile* T = Has ? Has->Get() : nullptr;
		if (!T && D < TileClose) T = Open(S);
		if (!T) continue;
		if (T->IsReady() && D < TileFar) continue;
		if (D >= TileFar && !T->IsLeaving())
		{
			if (T->IsReady()) ++Changes;
			T->Leave();
			if (S.Stand) S.Stand->SetVisibility(true);
		}
		// Nobody falls through: the ground under the player comes first, even if the game has to wait.
		if (!T->IsLeaving() && S.Box.IsInside(Me))
		{
			const double T0 = FPlatformTime::Seconds();
			T->Finish();
			UE_LOG(LogEarthCity, Warning, TEXT("EARTHLOG waited %.0f ms for tile %s under the player"), (FPlatformTime::Seconds() - T0) * 1000, *S.Id);
			Arrived(S, *T);
			continue;
		}
		Jobs.Add({ D, &S, T });
	}
	Jobs.Sort([](const FJob& A, const FJob& B) { return A.D < B.D; });
	const double End = FPlatformTime::Seconds() + TileShare;
	for (const FJob& J : Jobs)
	{
		while (FPlatformTime::Seconds() < End && J.T->Step()) Doing = J.S->Id + TEXT(" ") + J.T->Doing;
		if (J.T->IsReady()) Arrived(*J.S, *J.T);
		else if (J.T->IsGone())
		{
			UE_LOG(LogEarthCity, Display, TEXT("EARTHLOG tile %s is gone, longest step %.1f ms (%s)"), *J.S->Id, J.T->Longest * 1000, *J.T->LongestWas);
			Tiles.Remove(J.S->Id);
			J.T->Destroy();
		}
	}
}

UStaticMeshComponent* AEarthCity::Flat(const TCHAR* Material, const FBox2D& Box, double Z)
{
	UStaticMeshComponent* C = NewObject<UStaticMeshComponent>(this);
	C->SetupAttachment(RootComponent);
	C->SetStaticMesh(LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Plane.Plane")));
	C->SetMaterial(0, LoadObject<UMaterialInterface>(nullptr, Material, nullptr, LOAD_NoWarn | LOAD_Quiet));
	C->SetRelativeLocation(FVector(Box.GetCenter(), Z));
	C->SetRelativeScale3D(FVector(Box.GetSize() / 100., 1));
	C->SetCollisionProfileName(TEXT("NoCollision"));
	C->SetCastShadow(false);
	C->RegisterComponent();
	AddInstanceComponent(C);
	return C;
}

void AEarthCity::Horizon()
{
	// Beyond the tiles: the lake to the east and flat land to the west, so that the world does not end at the last tile.
	const FVector2D Mid = Area.GetCenter();
	const double Out = 1.2e7;
	auto Put = [&](const TCHAR* Material, const FBox2D& B, double Z) { Flat(Material, B, Z); };
	// Kenosha's shore runs north to south. East of this line every tile is lake.
	double Coast = Area.Max.X;
	for (const FSquare& S : Squares) if (S.bLake) Coast = FMath::Min(Coast, S.Box.Min.X);
	// Only outside the tiles: some ground by the harbor lies as low as the lake.
	const TCHAR* Water = TEXT("/Game/Materials/M_Water.M_Water");
	Put(Water, FBox2D(FVector2D(Area.Max.X, Mid.Y - Out), FVector2D(Mid.X + Out, Mid.Y + Out)), WaterLevel);
	Put(Water, FBox2D(FVector2D(Coast, Mid.Y - Out), FVector2D(Area.Max.X, Area.Min.Y)), WaterLevel);
	Put(Water, FBox2D(FVector2D(Coast, Area.Max.Y), FVector2D(Area.Max.X, Mid.Y + Out)), WaterLevel);
	Put(TEXT("/Game/Materials/M_Land.M_Land"), FBox2D(FVector2D(Mid.X - Out, Mid.Y - Out), FVector2D(Area.Min.X, Mid.Y + Out)), WaterLevel + 700);
	Put(TEXT("/Game/Materials/M_Land.M_Land"), FBox2D(FVector2D(Area.Min.X, Mid.Y - Out), FVector2D(Coast, Area.Min.Y)), WaterLevel + 300);
	Put(TEXT("/Game/Materials/M_Land.M_Land"), FBox2D(FVector2D(Area.Min.X, Area.Max.Y), FVector2D(Coast, Mid.Y + Out)), WaterLevel + 300);
	// Where a tile has not come yet: flat land or water.
	for (FSquare& S : Squares)
	{
		S.Stand = Flat(S.bLake ? Water : TEXT("/Game/Materials/M_Land.M_Land"), S.Box, WaterLevel + (S.bLake ? 0 : 300));
	}
}

float AEarthCity::GroundAt(const FVector2D& P, bool bGroundOnly) const
{
	TArray<FHitResult> Hits;
	GetWorld()->LineTraceMultiByObjectType(Hits, FVector(P, 60000), FVector(P, 10000), FCollisionObjectQueryParams(ECC_WorldStatic));
	for (const FHitResult& H : Hits) if (H.GetComponent() && (!bGroundOnly || H.GetComponent()->ComponentHasTag(AEarthTile::GroundTag))) return H.ImpactPoint.Z;
	return WaterLevel;
}

void AEarthCity::EachTile(TFunctionRef<void(const AEarthTile&)> Do) const
{
	for (const auto& [Id, T] : Tiles) if (T && T->IsReady()) Do(*T);
}

void AEarthCity::EachRoad(TFunctionRef<void(const FEarthRoad&)> Do) const
{
	EachTile([&Do](const AEarthTile& T) { for (const FEarthRoad& R : T.Info().Roads) Do(R); });
}

const AEarthTile* AEarthCity::Tile(const FString& Id) const
{
	const TObjectPtr<AEarthTile>* T = Tiles.Find(Id);
	return T && *T && (*T)->IsReady() ? T->Get() : nullptr;
}
