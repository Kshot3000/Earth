#include "EarthCity.h"
#include "Components/StaticMeshComponent.h"
#include "Dom/JsonObject.h"
#include "EarthTile.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "Materials/MaterialInterface.h"

DEFINE_LOG_CATEGORY_STATIC(LogEarthCity, Log, All);

AEarthCity::AEarthCity() { RootComponent = CreateDefaultSubobject<USceneComponent>("Root"); }

bool AEarthCity::Load()
{
	const double T0 = FPlatformTime::Seconds();
	const TSharedPtr<FJsonObject> Info = AEarthTile::Read(TEXT("city"));
	if (!Info) { UE_LOG(LogEarthCity, Warning, TEXT("No Content/City/city.json. Run scripts/city.sh and scripts/assets.sh.")); return false; }
	Spawn = AEarthTile::Vec(Info->GetArrayField(TEXT("spawn")));
	WaterLevel = Info->GetNumberField(TEXT("waterLevel"));
	TSet<FString> Missing;
	for (const auto& T : Info->GetArrayField(TEXT("tiles")))
	{
		AEarthTile* Tile = GetWorld()->SpawnActor<AEarthTile>();
		if (!Tile) continue;
		if (!Tile->Load(T->AsString(), Missing)) { Tile->Destroy(); continue; }
		Tiles.Add(Tile->Id, Tile);
		Area += Tile->Area;
	}

	Horizon();

	int32 Placed = 0, Streets = 0;
	for (const auto& [Name, Tile] : Tiles) { Placed += Tile->Placed; Streets += Tile->Roads.Num(); }
	UE_LOG(LogEarthCity, Display, TEXT("EARTHLOG city: %d tiles, %d placed, %d roads, %.1f s"), Tiles.Num(), Placed, Streets, FPlatformTime::Seconds() - T0);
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

float AEarthCity::GroundAt(const FVector2D& P, bool bGroundOnly) const
{
	TArray<FHitResult> Hits;
	GetWorld()->LineTraceMultiByObjectType(Hits, FVector(P, 60000), FVector(P, 10000), FCollisionObjectQueryParams(ECC_WorldStatic));
	for (const FHitResult& H : Hits) if (H.GetComponent() && (!bGroundOnly || H.GetComponent()->ComponentHasTag(AEarthTile::GroundTag))) return H.ImpactPoint.Z;
	return WaterLevel;
}

void AEarthCity::EachRoad(TFunctionRef<void(const FEarthRoad&)> Do) const
{
	for (const auto& [Name, Tile] : Tiles) if (Tile) for (const FEarthRoad& R : Tile->Roads) Do(R);
}
