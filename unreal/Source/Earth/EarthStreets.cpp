#include "EarthStreets.h"
#include "Algo/Reverse.h"
#include "Components/BoxComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/StaticMeshComponent.h"
#include "EarthCity.h"
#include "EarthGameMode.h"
#include "EarthTile.h"
#include "EarthVehicle.h"
#include "EarthWeather.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "GameFramework/PlayerController.h"
#include "Materials/MaterialInstanceDynamic.h"

static constexpr int32 MaxCars = 40, MaxPeople = 36;

static float TurnToward(float From, float To, float Most) { return From + FMath::Clamp(FRotator::NormalizeAxis(To - From), -Most, Most); }
static float YawOf(const FVector2D& D) { return FMath::RadiansToDegrees(FMath::Atan2(D.Y, D.X)); }
static FVector2D WayOf(float Yaw) { const float R = FMath::DegreesToRadians(Yaw); return FVector2D(FMath::Cos(R), FMath::Sin(R)); }
static double CrossOf(const FVector2D& A, const FVector2D& B) { return A.X * B.Y - A.Y * B.X; }

AEarthStreets::AEarthStreets()
{
	PrimaryActorTick.bCanEverTick = true;
	RootComponent = CreateDefaultSubobject<USceneComponent>("Root");
}

void AEarthStreets::BeginPlay()
{
	Super::BeginPlay();
	while (!Follow());
	for (const TCHAR* Name : { TEXT("sedan"), TEXT("suv"), TEXT("pickup"), TEXT("hatchback"), TEXT("minivan"), TEXT("van"), TEXT("police"), TEXT("semi"), TEXT("ambulance"), TEXT("fire_engine"), TEXT("box_truck"), TEXT("motorcycle"), TEXT("city_bus"), TEXT("bicycle"), TEXT("man"), TEXT("woman"), TEXT("man_2"), TEXT("woman_2"), TEXT("man_3"), TEXT("man_4"), TEXT("dog"), TEXT("dog_small") }) FEarthParts::Load(Name, Ready);
}

// ---------------------------------------------------------------- the map

TArray<double> AEarthStreets::Measure(const TArray<FVector2D>& P)
{
	TArray<double> A;
	A.Add(0);
	for (int32 I = 1; I < P.Num(); ++I) A.Add(A.Last() + FVector2D::Distance(P[I - 1], P[I]));
	return A;
}

/** Takes over the streets of tiles that have come and forgets those of tiles that have gone. At most one new tile at a time; false while there is more to do. */
bool AEarthStreets::Follow()
{
	const AEarthGameMode* G = GetWorld()->GetAuthGameMode<AEarthGameMode>();
	const AEarthCity* City = G ? G->City.Get() : nullptr;
	if (!City || City->Changes == Followed) return true;
	TArray<FString> Old;
	for (const auto& [Id, Q] : Quarters) if (!City->Tile(Id)) Old.Add(Id);
	for (const FString& Id : Old) Forget(Id);
	const AEarthTile* New = nullptr;
	City->EachTile([&](const AEarthTile& T) { if (!New && !Quarters.Contains(T.Id)) New = &T; });
	if (New) { Add(*New); return false; }
	Followed = City->Changes;
	return true;
}

void AEarthStreets::Add(const AEarthTile& Tile)
{
	FQuarter& Q = Quarters.Add(Tile.Id);
	for (const FEarthRoad& From : Tile.Info().Roads)
	{
		FStreet R;
		for (const FVector2D& P : From.Line) R.Line.Add(P / 100.0);
		if (R.Line.Num() < 2) continue;
		R.Along = Measure(R.Line);
		if (R.Length() < .5) continue;
		R.Ends[0] = From.From; R.Ends[1] = From.To;
		R.Width = From.Width / 100.f;
		R.Kmh = From.Kmh; R.OneWay = From.OneWay; R.bWalk = From.bWalk;
		for (int32 E = 0; E < 2; ++E) { R.Control[E] = From.Control[E]; R.Node[E] = From.Node[E]; R.Back[E] = From.Back[E] / 100.f; }
		const FString& Class = From.Class;
		R.bLink = Class.EndsWith(TEXT("_link"));
		R.bMotorway = Class == TEXT("motorway");
		R.bParking = !R.bLink && (Class == TEXT("residential") || Class == TEXT("tertiary"));
		static const TCHAR* Driven[] = { TEXT("motorway"), TEXT("trunk"), TEXT("primary"), TEXT("secondary"), TEXT("tertiary"), TEXT("unclassified"), TEXT("residential"), TEXT("living") };
		for (const TCHAR* D : Driven) R.bCars |= Class.StartsWith(D);
		const int32 Id = Streets.Add(MoveTemp(R));
		Q.Streets.Add(Id);
		for (int32 E = 0; E < 2; ++E) Nodes.FindOrAdd(Streets[Id].Ends[E]).Add({ Id, E });
	}
	for (const FEarthSignal& From : Tile.Info().Signals)
	{
		FSignal S;
		S.Base = From.At; S.Yaw = From.Yaw; S.Node = From.Node; S.Axis = From.Axis; S.Arm = From.Arm;
		Q.Signals.Add(S);
	}
	MakeSignals(Q);
	Scan = 0;
}

void AEarthStreets::Forget(const FString& Tile)
{
	FQuarter Q;
	if (!Quarters.RemoveAndCopyValue(Tile, Q)) return;
	const TSet<int32> Gone(Q.Streets);
	// Whoever is still on these streets is far out of sight.
	for (int32 I = Cars.Num() - 1; I >= 0; --I) if (Gone.Contains(Cars[I].Street)) { if (AEarthVehicle* V = Cars[I].Body.Get()) V->Destroy(); Cars.RemoveAtSwap(I); }
	for (int32 I = People.Num() - 1; I >= 0; --I) if (Gone.Contains(People[I].Street)) { if (AActor* A = People[I].Holder.Get()) A->Destroy(); People.RemoveAtSwap(I); }
	if (Gone.Contains(Route.Street)) Route = FCar();
	for (const int32 Id : Q.Streets)
	{
		for (const FString& End : Streets[Id].Ends) if (TArray<FEnd>* List = Nodes.Find(End))
		{
			List->RemoveAll([Id](const FEnd& E) { return E.Street == Id; });
			if (!List->Num()) Nodes.Remove(End);
		}
		Streets.RemoveAt(Id);
	}
	for (const TWeakObjectPtr<UPrimitiveComponent>& C : Q.Shown) if (C.IsValid()) C->DestroyComponent();
	// Numbers of streets are used again, so nothing may hold on to an old one.
	CarPool.Reset(); WalkPool.Reset();
	Scan = 0;
}

FVector2D AEarthStreets::On(const TArray<FVector2D>& P, const TArray<double>& Along, double S, FVector2D* Heading)
{
	int32 I = 1;
	while (I < P.Num() - 1 && Along[I] < S) ++I;
	const FVector2D D = P[I] - P[I - 1];
	if (Heading) *Heading = D.GetSafeNormal();
	return P[I - 1] + D * FMath::Clamp((S - Along[I - 1]) / FMath::Max(1e-6, Along[I] - Along[I - 1]), 0.0, 1.0);
}

TArray<float> AEarthStreets::Lanes(const FStreet& R)
{
	if (R.bLink) return { 0.f };
	if (R.bMotorway) return { -1.6f, 1.8f };
	// Parked cars stand 0.95 m in from the edge of the road, and the widest, a pickup, reaches 1.2 m further with its mirrors. Then half a car and a hand's breadth.
	const float Clear = R.bParking ? FMath::Max(1.1f, R.Width / 2 - 3.23f) : 99.f;
	if (R.OneWay) return { -R.Width / 4, FMath::Min(Clear, R.Width / 4) };
	if (R.Width > 12) return { R.Width / 8 + .1f, R.Width * 3 / 8 - .1f };
	return { FMath::Min3(1.75f, Clear, R.Width / 4) };
}

/** One lane of a street in the direction of travel, trimmed clear of the junctions. `Off` is to the right. */
TArray<FVector2D> AEarthStreets::LanePath(const FStreet& R, int32 Way, float Off) const
{
	TArray<FVector2D> P = R.Line, Out;
	if (Way < 0) Algo::Reverse(P);
	const TArray<double> A = Measure(P);
	const double L = A.Last();
	const int32 First = Way > 0 ? 0 : 1;
	double T0 = R.Back[First] + 1, T1 = R.Back[1 - First] + (R.Control[1 - First] ? 5 : 1);
	if (T0 + T1 > L * .8) { const double K = L * .8 / (T0 + T1); T0 *= K; T1 *= K; }
	auto Add = [&](double S) { FVector2D H; const FVector2D Q = On(P, A, S, &H); Out.Add(Q + FVector2D(-H.Y, H.X) * Off); };
	Add(T0);
	for (int32 I = 1; I < P.Num() - 1; ++I) if (A[I] > T0 + .1 && A[I] < L - T1 - .1) Add(A[I]);
	Add(L - T1);
	return Out;
}

float AEarthStreets::Floor(const FVector2D& P, float NearZ) const
{
	const FVector2D Q = P * 100.0;
	TArray<FHitResult> Hits;
	GetWorld()->LineTraceMultiByObjectType(Hits, FVector(Q, NearZ + 250), FVector(Q, NearZ - 1500), FCollisionObjectQueryParams(ECC_WorldStatic));
	for (const FHitResult& One : Hits) if (One.GetComponent() && One.GetComponent()->ComponentHasTag(TEXT("Ground"))) return One.ImpactPoint.Z;
	const AEarthGameMode* G = GetWorld()->GetAuthGameMode<AEarthGameMode>();
	return G && G->City ? G->City->GroundAt(Q) : NearZ;
}

// ---------------------------------------------------------------- signals

int32 AEarthStreets::SignalState(int32 Node, int32 Axis, float Time)
{
	const float C = FMath::Fmod(Time + Node * 7.3f + (Axis ? 22.f : 0.f), 44.f);
	return C < 17.5f ? 0 : C < 21.f ? 1 : 2;
}

void AEarthStreets::MakeSignals(FQuarter& Q)
{
	if (!Q.Signals.Num()) return;
	// The modelled signal, or plain shapes without it. One round lamp per head moves to the light that is on.
	auto Shape = [](const TCHAR* Name) { return LoadObject<UStaticMesh>(nullptr, *FString::Printf(TEXT("/Engine/BasicShapes/%s.%s"), Name, Name)); };
	UStaticMesh *Cube = Shape(TEXT("Cube")), *Tube = Shape(TEXT("Cylinder")), *Ball = Shape(TEXT("Sphere"));
	UMaterialInterface* Plain = LoadObject<UMaterialInterface>(nullptr, TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
	if (!Cube || !Tube || !Ball || !Plain) return;
	for (UObject* Each : { Cube, Tube, Ball }) Ready.AddUnique(Each);
	auto Paint = [&](const FLinearColor& Color) { UMaterialInstanceDynamic* M = UMaterialInstanceDynamic::Create(Plain, this); M->SetVectorParameterValue(TEXT("Color"), Color); Glow.Add(M); return M; };
	if (!Glow.Num())
	{
		Paint(FLinearColor(.05f, 3.f, .8f)); Paint(FLinearColor(4.f, 1.6f, .05f)); Paint(FLinearColor(4.f, .06f, .04f));
		Paint(FLinearColor(.32f, .33f, .34f)); Paint(FLinearColor(.015f, .015f, .015f));
	}
	UMaterialInstanceDynamic *Grey = Glow[3], *Black = Glow[4];
	auto Set = [&](UStaticMesh* Mesh, UMaterialInterface* M)
	{
		UInstancedStaticMeshComponent* C = NewObject<UInstancedStaticMeshComponent>(this);
		C->SetupAttachment(RootComponent);
		C->SetStaticMesh(Mesh);
		if (M) C->SetMaterial(0, M);   // without one it keeps the materials it was imported with
		C->SetCollisionProfileName(TEXT("BlockAll"));
		C->RegisterComponent();
		AddInstanceComponent(C);
		Q.Shown.Add(C);
		return C;
	};
	UStaticMesh* Whole = LoadObject<UStaticMesh>(nullptr, TEXT("/Game/Models/SM_traffic_signal.SM_traffic_signal"), nullptr, LOAD_NoWarn | LOAD_Quiet);
	bModelled = Whole != nullptr;
	if (Whole) Ready.AddUnique(Whole);
	UInstancedStaticMeshComponent *Made = Whole ? Set(Whole, nullptr) : nullptr, *Poles = Whole ? nullptr : Set(Tube, Grey), *Heads = Whole ? nullptr : Set(Cube, Black);
	for (const FSignal& S : Q.Signals)
	{
		// Model axes: X points left across the road, Y along the way traffic travels. The basic shapes are 100 cm across, centred.
		const FTransform Base(FRotator(0, S.Yaw, 0), S.Base);
		auto Put = [&](UInstancedStaticMeshComponent* C, const FVector& Mid, const FRotator& Turn, const FVector& Size) { C->AddInstance(FTransform(Turn, Mid, Size / 100.0) * Base, true); };
		if (Made) Made->AddInstance(Base, true);
		else
		{
			Put(Poles, FVector(0, 0, 305), FRotator::ZeroRotator, FVector(24, 24, 610));
			Put(Poles, FVector(S.Arm / 2, 0, 575), FRotator(90, 0, 0), FVector(13, 13, S.Arm));
		}
		if (Made) continue;
		Put(Heads, FVector(S.Arm - 20, -25, 555), FRotator::ZeroRotator, FVector(36, 24, 108));
		Put(Heads, FVector(0, -25, 360), FRotator::ZeroRotator, FVector(36, 24, 108));
	}
}

void AEarthStreets::ShowSignals()
{
	int32 New = 0;
	for (auto& [Tile, Q] : Quarters) for (FSignal& S : Q.Signals)
	{
		const int32 State = SignalState(S.Node, S.Axis, Clock);
		if (State == S.Shown || Glow.Num() < 3) continue;
		if (!S.Bulbs[0])
		{
			// The bulbs of a new tile come a few at a time.
			if (++New > 4) continue;
			for (UPrimitiveComponent*& Bulb : S.Bulbs)
			{
				UStaticMeshComponent* B = NewObject<UStaticMeshComponent>(this);
				B->SetupAttachment(RootComponent);
				B->SetStaticMesh(LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Sphere.Sphere")));
				B->SetCollisionEnabled(ECollisionEnabled::NoCollision);
				B->SetCastShadow(false);
				B->SetWorldScale3D(FVector(.25, .12, .25));
				B->RegisterComponent();
				AddInstanceComponent(B);
				Q.Shown.Add(B);
				Bulb = B;
			}
		}
		S.Shown = State;
		const FTransform Base(FRotator(0, S.Yaw, 0), S.Base);
		const float Rise = State == 2 ? 33.f : State == 1 ? 0.f : -33.f;
		// The model's lamps sit at 5.7 m along its arm and on the pole.
		const FVector Mids[2] = { bModelled ? FVector(570, -16, 555 + Rise) : FVector(S.Arm - 20, -38, 555 + Rise), FVector(0, bModelled ? -40 : -38, 360 + Rise) };
		for (int32 I = 0; I < 2; ++I)
		{
			S.Bulbs[I]->SetWorldLocationAndRotation(Base.TransformPosition(Mids[I]), Base.GetRotation());
			S.Bulbs[I]->SetMaterial(0, Glow[State]);
		}
	}
}

// ---------------------------------------------------------------- every frame

void AEarthStreets::Tick(float Seconds)
{
	Super::Tick(Seconds);
	const float Dt = FMath::Min(Seconds, .05f);
	Clock += Dt;
	SayFor -= Dt;
	Follow();
	ShowSignals();
	const APlayerController* PC = GetWorld()->GetFirstPlayerController();
	const APawn* Pawn = PC ? PC->GetPawn() : nullptr;
	if (!Pawn || !Streets.Num()) return;
	const FVector2D Me = FVector2D(Pawn->GetActorLocation()) / 100.0;

	if ((Scan -= Dt) < 0)
	{
		Scan = 1.5f;
		CarPool.Reset(); WalkPool.Reset();
		for (auto It = Streets.CreateConstIterator(); It; ++It)
		{
			const int32 I = It.GetIndex();
			const FStreet& R = *It;
			const double D = FVector2D::Distance(R.Line[0], Me);
			if (R.bCars && R.Length() > 14 && D < 420) for (int32 K = 0; K < (R.Width > 9 ? 3 : 1); ++K) CarPool.Add(I);   // busier streets get more cars
			if (R.bWalk && R.Length() > 10 && D < 210) WalkPool.Add(I);
		}
	}
	// Fewer about at night and in bad weather, as in the browser game. Everything may appear nearby at the start, later only out of sight.
	const AEarthGameMode* G = GetWorld()->GetAuthGameMode<AEarthGameMode>();
	const float Mood = G && G->Weather ? G->Weather->Density() : 1.f;
	const bool bStart = Clock < 4;
	for (int32 K = 0; K < 3 && Cars.Num() < FMath::Min<float>(MaxCars, CarPool.Num() / 3.f) * Mood; ++K) AddCar(Me, bStart ? 25 : 130);
	for (int32 K = 0; K < 2 && People.Num() < MaxPeople * Mood && WalkPool.Num(); ++K) AddWalker(Me, bStart ? 8 : 60);
	MoveCars(Dt, Me);
	MovePeople(Dt, Me);
}

void AEarthStreets::AddCar(const FVector2D& Me, float Min)
{
	if (!CarPool.Num()) return;
	FCar C;
	C.Street = CarPool[FMath::RandHelper(CarPool.Num())];
	const FStreet& R = Streets[C.Street];
	C.Way = R.OneWay ? R.OneWay : FMath::RandBool() ? 1 : -1;
	const TArray<float> Off = Lanes(R);
	C.Path = LanePath(R, C.Way, Off[FMath::RandHelper(Off.Num())]);
	C.Along = Measure(C.Path);
	C.S = FMath::FRand() * C.Along.Last() * .8;
	FVector2D H;
	C.Spot = On(C.Path, C.Along, C.S, &H);
	const double D = FVector2D::Distance(C.Spot, Me);
	if (D < Min || D > 380) return;
	for (const FCar& O : Cars) if (FVector2D::Distance(O.Spot, C.Spot) < 14) return;
	C.Yaw = YawOf(H);
	const AEarthGameMode* G = GetWorld()->GetAuthGameMode<AEarthGameMode>();
	C.Z = G && G->City ? G->City->GroundAt(C.Spot * 100.0) : 0;
	C.Z0 = C.Z1 = C.Z;
	static const TArray<TPair<const TCHAR*, float>> Mix = { { TEXT("sedan"), .28f }, { TEXT("suv"), .55f }, { TEXT("minivan"), .64f }, { TEXT("pickup"), .79f }, { TEXT("hatchback"), .90f }, { TEXT("van"), .93f }, { TEXT("box_truck"), .957f }, { TEXT("police"), .97f }, { TEXT("ambulance"), .976f }, { TEXT("fire_engine"), .98f }, { TEXT("city_bus"), .99f }, { TEXT("semi"), 1.f } };
	const float Pick = FMath::FRand();
	FString Kind = TEXT("sedan");
	for (const TPair<const TCHAR*, float>& M : Mix) if (Pick <= M.Value) { Kind = M.Key; break; }
	if (R.Width < 9 && (Kind == TEXT("semi") || Kind == TEXT("city_bus") || Kind == TEXT("fire_engine") || Kind == TEXT("box_truck"))) Kind = TEXT("suv");   // big ones keep to the main streets
	const bool bWhite = Kind == TEXT("police") || Kind == TEXT("ambulance") || ((Kind == TEXT("van") || Kind == TEXT("box_truck")) && FMath::RandBool());
	const float Paint = bWhite ? .05f : Kind == TEXT("fire_engine") ? .65f : FMath::FRand();   // places in the list of car colours in Earth.ush
	AEarthVehicle* V = AEarthVehicle::Make(GetWorld(), Kind, FVector(C.Spot * 100.0, C.Z), C.Yaw, Paint);
	if (!V) return;
	V->bTraffic = true;
	C.Half = V->Box->GetUnscaledBoxExtent().X / 100.f;
	C.Body = V;
	Cars.Add(MoveTemp(C));
}

/** At the end of a street, picks a way on and joins the two lanes with a curve. */
bool AEarthStreets::NextStreet(FCar& C)
{
	const TArray<FEnd>* List = Nodes.Find(Streets[C.Street].Ends[C.Way > 0 ? 1 : 0]);
	if (!List || C.Path.Num() < 2) return false;
	const FVector2D P0 = C.Path.Last(), H0 = (P0 - C.Path[C.Path.Num() - 2]).GetSafeNormal();
	const FEnd* Best = nullptr;
	double Most = -1, BestDot = 1;
	for (const FEnd& E : *List)
	{
		const FStreet& R = Streets[E.Street];
		if (E.Street == C.Street || !R.bCars || (R.OneWay > 0 && E.End == 1) || (R.OneWay < 0 && E.End == 0) || R.Length() < 4) continue;
		const int32 N = R.Line.Num();
		const FVector2D D = (E.End ? R.Line[N - 2] - R.Line[N - 1] : R.Line[1] - R.Line[0]).GetSafeNormal();
		const double Dot = D | H0, Onward = [&]
		{
			// A street that leads nowhere is the last choice.
			if (const TArray<FEnd>* Far = Nodes.Find(R.Ends[1 - E.End])) for (const FEnd& F : *Far)
			{
				const FStreet& Q = Streets[F.Street];
				if (F.Street != E.Street && Q.bCars && !(Q.OneWay > 0 && F.End == 1) && !(Q.OneWay < 0 && F.End == 0) && Q.Length() >= 4) return 1.0;
			}
			return .02;
		}();
		const double Weight = FMath::FRand() * (Dot > .8 ? 2.2 : 1.0) * (R.Width > 9 ? 1.4 : 1.0) * Onward;
		if (Dot > -.8 && Weight > Most) { Most = Weight; Best = &E; BestDot = Dot; }
	}
	if (!Best) return false;
	const FStreet& R = Streets[Best->Street];
	const int32 Way = Best->End ? -1 : 1;
	const TArray<float> Off = Lanes(R);
	const TArray<FVector2D> Lane = LanePath(R, Way, Off[FMath::RandHelper(Off.Num())]);
	const FVector2D P1 = Lane[0], H1 = (Lane[1] - Lane[0]).GetSafeNormal();
	const double D = FVector2D::Distance(P0, P1) * .45;
	TArray<FVector2D> Path = { P0 };
	for (int32 K = 1; K < 8; ++K)
	{
		const double U = K / 8.0, W = 1 - U;
		Path.Add(P0 * (W * W * W) + (P0 + H0 * D) * (3 * W * W * U) + (P1 - H1 * D) * (3 * W * U * U) + P1 * (U * U * U));
	}
	Path.Append(Lane);
	C.Street = Best->Street; C.Way = Way; C.Path = MoveTemp(Path); C.Along = Measure(C.Path);
	C.S = 0; C.Wait = 0; C.bCleared = false; C.Turn = BestDot < .8 ? D * 2.4 : 0;
	return true;
}

/** Where on the car's path P is, looking only between two distances. */
double AEarthStreets::Nearest(const FCar& C, const FVector2D& P, double From, double To)
{
	double Best = FMath::Clamp(From, 0.0, C.Along.Last()), Most = MAX_dbl;
	for (int32 I = 1; I < C.Path.Num(); ++I)
	{
		if (C.Along[I] < From || C.Along[I - 1] > To) continue;
		const FVector2D A = C.Path[I - 1], AB = C.Path[I] - A;
		const double T = FMath::Clamp(((P - A) | AB) / FMath::Max(1e-6, AB.SizeSquared()), 0.0, 1.0), D = FVector2D::DistSquared(P, A + AB * T);
		if (D < Most) { Most = D; Best = FMath::Lerp(C.Along[I - 1], C.Along[I], T); }
	}
	return Best;
}

bool AEarthStreets::BeginRoute(const FVector& Near, FVector& Spot, float& Yaw)
{
	const FVector2D Me = FVector2D(Near) / 100.0;
	double Most = MAX_dbl;
	for (auto It = Streets.CreateConstIterator(); It; ++It)
	{
		const int32 I = It.GetIndex();
		const FStreet& R = *It;
		if (!R.bCars || R.bMotorway || R.bLink || R.Length() < 70) continue;
		for (const int32 Way : { 1, -1 })
		{
			if (R.OneWay && R.OneWay != Way) continue;
			FCar C;
			C.Street = I; C.Way = Way;
			C.Path = LanePath(R, Way, Lanes(R)[0]);
			C.Along = Measure(C.Path);
			C.S = Nearest(C, Me, 0, C.Along.Last() * .5);   // not close to the next junction
			const double D = FVector2D::Distance(On(C.Path, C.Along, C.S), Me);
			if (D < Most) { Most = D; Route = MoveTemp(C); }
		}
	}
	if (Most == MAX_dbl) return false;
	FVector2D H;
	const FVector2D P = On(Route.Path, Route.Along, Route.S, &H) * 100.0;
	const AEarthGameMode* G = GetWorld()->GetAuthGameMode<AEarthGameMode>();
	Spot = FVector(P, G && G->City ? G->City->GroundAt(P) : Near.Z);
	Yaw = YawOf(H);
	return true;
}

FVector2D AEarthStreets::RouteAhead(const FVector& Me, float Metres)
{
	if (Route.Path.Num() < 2) return FVector2D(Me);
	const FVector2D P = FVector2D(Me) / 100.0;
	Route.S = Nearest(Route, P, Route.S - 3, Route.S + 25);
	if (Route.S > Route.Along.Last() - 1.5)
	{
		FVector Spot;
		float Yaw;
		if (NextStreet(Route)) Route.S = Nearest(Route, P, 0, 10);
		else BeginRoute(Me, Spot, Yaw);   // a dead end: carry on in whichever lane is closest
	}
	return On(Route.Path, Route.Along, Route.S + Metres) * 100.0;
}

void AEarthStreets::MoveCars(float Dt, const FVector2D& Me)
{
	const APawn* Pawn = GetWorld()->GetFirstPlayerController()->GetPawn();
	const bool bDriving = Pawn->IsA<AEarthVehicle>();
	const float MyZ = Pawn->GetActorLocation().Z;
	const AEarthGameMode* G = GetWorld()->GetAuthGameMode<AEarthGameMode>();
	const bool bDark = G && G->Weather && G->Weather->Night > .35f;
	const float Grip = G && G->Weather ? G->Weather->Grip() : 1.f;   // traffic slows and brakes gentler on slick streets, as in the browser game
	// Cars and bikes that the player got out of. They stay where they are until the player is far away.
	TArray<AEarthVehicle*> Left;
	for (TActorIterator<AEarthVehicle> It(GetWorld()); It; ++It) if (!It->bTraffic && *It != Pawn && !It->GetController())
	{
		if (FVector2D::Distance(FVector2D(It->GetActorLocation()) / 100.0, Me) > 1000) It->Destroy(); else Left.Add(*It);
	}
	for (FCar& C : Cars)
	{
		AEarthVehicle* Body = C.Body.Get();
		if (!Body || FVector2D::Distance(C.Spot, Me) > 440) { C.bGone = true; continue; }
		const FStreet& R = Streets[C.Street];
		const double Rest = C.Along.Last() - C.S;
		const FVector2D F = WayOf(C.Yaw);
		float Top = (R.Kmh > 0 ? R.Kmh / 3.6f : R.Width > 9 ? 13.5f : 10.5f) * (.8f + .2f * Grip), Gap = 60, Ahead = Top;
		if (C.S < C.Turn) Top = FMath::Min(Top, 5.5f);

		bool bCrossed = false, bRoomBehind = true;
		C.Free -= Dt;
		for (const FCar& O : Cars) if (&O != &C)
		{
			const FVector2D D = O.Spot - C.Spot;
			const float A = D | F, Side = FMath::Abs(CrossOf(F, D)), Same = FMath::Cos(FMath::DegreesToRadians(O.Yaw - C.Yaw));
			if (A < 0 && A > -C.Half - O.Half - 4.f && Side < 1.9f) bRoomBehind = false;
			if (A < .5f || A > 45 || (Same < .5f && C.Free > 0)) continue;
			if (Side < (Same > .5f ? 1.5f : 1.9f) && (Same > -.4f || (A < 7 && Side < 1.2f)) && A - C.Half - O.Half < Gap) { Gap = A - C.Half - O.Half; Ahead = O.V * FMath::Max(0.f, Same); bCrossed = Same < .5f; }
		}
		// Two cars that wait for each other would stand there for ever: after a while one of them goes.
		C.Jam = bCrossed && C.V < .2f ? C.Jam + Dt : 0.f;
		if (C.Jam > 4.f + C.Street % 4) { C.Jam = 0; C.Free = 3.f; }
		auto StopFor = [&](const FVector2D& Spot, float Size, float Moving = 0)
		{
			const FVector2D D = Spot - C.Spot;
			const float A = D | F, Side = FMath::Abs(CrossOf(F, D) - Moving);
			if (A > 0 && A < 26 && Side < Size + 1.25f && A - C.Half - .2f - Size < Gap) { Gap = A - C.Half - .2f - Size; Ahead = 0; }
		};
		// The player's car or one that was left in the street, by its real outline: a car that passes in its own lane is not in the way.
		const AEarthVehicle* InWay = nullptr;
		auto StopForCar = [&](const AEarthVehicle* Other, float Moving)
		{
			const FVector2D D = FVector2D(Other->GetActorLocation()) / 100.0 - C.Spot, Nose = WayOf(Other->GetActorRotation().Yaw);
			const FVector Box = Other->Box->GetUnscaledBoxExtent() / 100.f;
			const float Along = FMath::Abs(Nose | F), Across = FMath::Abs(CrossOf(F, Nose)), Long = Along * Box.X + Across * Box.Y, Wide = Across * Box.X + Along * Box.Y;
			const float A = D | F, Side = FMath::Abs(CrossOf(F, D) - Moving), Near = A - C.Half - Long;
			// Further off it gets a little more room, because nobody drives perfectly straight.
			if (A > 0 && A < 45 && Side < Wide + Body->Box->GetUnscaledBoxExtent().Y / 100.f + .2f && Near < Gap) { Gap = Near; Ahead = FMath::Max(0.f, float(Other->Speed() * (Nose | F))); InWay = Other; }
		};
		// Such a car stands in the way: back up a little, then go round it on the side with more room.
		if (FMath::Abs(MyZ - C.Z) < 400) { if (bDriving) StopForCar(CastChecked<AEarthVehicle>(Pawn), C.Goal - C.Shift); else StopFor(Me, .6f); }
		for (const AEarthVehicle* V : Left) if (FMath::Abs(V->GetActorLocation().Z - C.Z) < 400) StopForCar(V, C.Goal - C.Shift);
		C.Held = InWay && C.Reverse <= 0 && C.V < .4f ? C.Held + Dt : 0.f;
		// Behind somebody who queues they wait longer than nose to nose.
		const bool bSameWay = InWay && InWay == Pawn && (WayOf(Pawn->GetActorRotation().Yaw) | F) > .5;
		if (C.Held > (bSameWay ? 9.f : 2.f))
		{
			const FVector2D D = FVector2D(InWay->GetActorLocation()) / 100.0 - C.Spot;
			C.Held = 0; C.Reverse = bRoomBehind ? 3.5f : 0.f; C.Aside = 9.f;
			C.Goal = CrossOf(F, D) > 0 ? -3.4f : 3.4f;
		}
		if ((C.Aside -= Dt) <= 0) C.Goal = 0;
		for (const FWalker& W : People) StopFor(W.Spot, .3f);

		const int32 End = C.Way > 0 ? 1 : 0;
		if (R.Control[End] == 1)
		{
			const FVector2D D = C.Path.Last() - C.Path[C.Path.Num() - 2];
			const int32 State = SignalState(R.Node[End], FMath::Abs(D.X) > FMath::Abs(D.Y) ? 1 : 0, Clock);
			if ((State == 2 || (State == 1 && Rest > C.V * 1.4)) && Rest - .4 < Gap && Rest > .05) { Gap = Rest - .4; Ahead = 0; }
		}
		else if (R.Control[End] == 2 && !C.bCleared)
		{
			if (Rest - .3 < Gap) { Gap = Rest - .3; Ahead = 0; }
			if (Rest < 3 && C.V < .4f && (C.Wait += Dt) > 1.1f)
			{
				bool bBusy = false;
				for (const FCar& O : Cars) bBusy |= &O != &C && O.V > 2 && FVector2D::Distance(O.Spot, C.Spot + F * 9) < 8;
				C.bCleared = !bBusy;
			}
		}
		const float Room = 1.8f + C.V * 1.15f + C.V * (C.V - Ahead) / 6;
		const float A = 2.3f * (1 - FMath::Pow(C.V / Top, 4.f) - FMath::Square(FMath::Max(0.f, Room) / FMath::Max(.3f, Gap)));
		C.V = Gap < .5f ? 0.f : FMath::Max(0.f, C.V + FMath::Max(-7.f * Grip, A) * Dt);
		if (C.Aside > 0) C.V = FMath::Min(C.V, 3.f);
		if (C.Reverse > 0) { C.V = 0; C.Reverse -= 1.6f * Dt; C.S = FMath::Max(0.f, C.S - 1.6f * Dt); }
		C.Shift = FMath::FInterpConstantTo(C.Shift, C.Goal, Dt, .2f + C.V * .45f);
		C.S += C.V * Dt;
		if (Body->PushFor > 0)
		{
			const FVector2D By = Body->Pushed * Dt;
			Body->PushFor -= Dt;
			C.V = C.Held = C.Reverse = 0;
			C.S = FMath::Clamp(C.S + float(By | F), 0.f, float(C.Along.Last()));
			C.Shift = FMath::Clamp(C.Shift + float(CrossOf(F, By)), -5.f, 5.f);
			C.Goal = C.Shift; C.Aside = 5;
		}
		if (C.S >= C.Along.Last() && !NextStreet(C))
		{
			C.S = C.Along.Last(); C.V = 0;
			C.bGone = FVector2D::Distance(C.Spot, Me) > 60 || (C.Wait += Dt) > 6;
		}
		FVector2D H;
		C.Spot = On(C.Path, C.Along, C.S, &H) + FVector2D(-H.Y, H.X) * C.Shift;
		const float Want = YawOf(H) + (C.V > .3f ? FMath::RadiansToDegrees(FMath::Atan2((C.Goal - C.Shift) * .3f, 1.6f)) : 0.f), Off = FRotator::NormalizeAxis(Want - C.Yaw);
		C.Steer = FMath::Lerp(C.Steer, FMath::Clamp(FMath::DegreesToRadians(Off) * 1.6f, -.5f, .5f), FMath::Min(1.f, Dt * 6));
		C.Yaw = TurnToward(C.Yaw, Want, FMath::RadiansToDegrees(Dt * (1.2f + C.V * .4f)));
		// Far cars feel for the road only every fourth frame.
		if (FVector2D::DistSquared(C.Spot, Me) < 3600 || (GFrameCounter + C.Body->GetUniqueID()) % 4 == 0)
		{
			C.Z0 = Floor(C.Spot - F * 1.4, C.Z); C.Z1 = Floor(C.Spot + F * 1.4, C.Z);
			C.Pitch = FMath::RadiansToDegrees(FMath::Atan2(C.Z1 - C.Z0, 280.f));
		}
		C.Z = FMath::Lerp(C.Z, (C.Z0 + C.Z1) / 2, FMath::Min(1.f, Dt * 12));
		Body->Shine(bDark && FVector2D::Distance(C.Spot, Me) < 130);
		Body->Rolling = C.V;
		Body->Seen(FVector2D::Distance(C.Spot, Me));
		Body->Glide(FVector(C.Spot * 100.0, C.Z), C.Yaw, C.Pitch, C.Steer, (C.Reverse > 0 ? -1.6f : C.V) * Dt);
	}
	for (int32 I = Cars.Num() - 1; I >= 0; --I) if (Cars[I].bGone) { if (AEarthVehicle* V = Cars[I].Body.Get()) V->Destroy(); Cars.RemoveAtSwap(I); }
}

// ---------------------------------------------------------------- people

FVector2D AEarthStreets::WalkTarget(const FWalker& W) const
{
	const FStreet& R = Streets[W.Street];
	FVector2D H;
	const FVector2D P = On(R.Line, R.Along, W.S, &H);
	return P + FVector2D(-H.Y, H.X) * (W.Side * (R.Width / 2 + 2.65));
}

void AEarthStreets::AddWalker(const FVector2D& Me, float Min)
{
	static const TCHAR* Kinds[] = { TEXT("man"), TEXT("woman"), TEXT("man_2"), TEXT("woman_2"), TEXT("man_3"), TEXT("man_4") };
	FWalker W;
	W.Street = WalkPool[FMath::RandHelper(WalkPool.Num())];
	W.Way = FMath::RandBool() ? 1 : -1;
	W.Side = FMath::RandBool() ? 1 : -1;
	W.S = FMath::FRand() * Streets[W.Street].Length();
	W.bJogs = FMath::FRand() < .07f;
	W.V = W.bJogs ? 2.9f : 1.15f + FMath::FRand() * .5f;
	W.Spot = WalkTarget(W);
	const double D = FVector2D::Distance(W.Spot, Me);
	if (D < Min || D > 150) return;
	const AEarthGameMode* G = GetWorld()->GetAuthGameMode<AEarthGameMode>();
	W.Z = G && G->City ? G->City->GroundAt(W.Spot * 100.0) : 0;
	AActor* A = GetWorld()->SpawnActor<AActor>();
	if (!A) return;
	USceneComponent* Root = NewObject<USceneComponent>(A, TEXT("Root"));
	Root->SetMobility(EComponentMobility::Movable);
	A->SetRootComponent(Root);
	Root->RegisterComponent();
	A->SetActorLocation(FVector(W.Spot * 100.0, W.Z));
	W.Holder = A;
	W.Body = FEarthParts::Build(A, Root, Kinds[FMath::RandHelper(UE_ARRAY_COUNT(Kinds))], FMath::FRand());
	W.Phase = FMath::FRand() * 6;
	const TCHAR* Breed = FMath::FRand() < .6f ? TEXT("dog") : TEXT("dog_small");
	if (FMath::FRand() < .17f && FEarthParts::Exists(Breed))
	{
		USceneComponent* Side = NewObject<USceneComponent>(A);
		Side->SetupAttachment(Root);
		Side->SetRelativeLocation(FVector(45, -55, 0));
		Side->RegisterComponent();
		A->AddInstanceComponent(Side);
		W.Dog = FEarthParts::Build(A, Side, Breed, FMath::FRand());
		// The leash, from the collar to the left hand. Basic shapes are 100 units long.
		const FVector Collar(45 + W.Dog.Size.Y * .28f, -55, W.Dog.Size.Z * .78f), Hand(8, -30, 88), Along = Hand - Collar;
		UStaticMeshComponent* Leash = NewObject<UStaticMeshComponent>(A);
		Leash->SetStaticMesh(LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Cylinder.Cylinder")));
		Leash->SetupAttachment(Root);
		Leash->SetCollisionEnabled(ECollisionEnabled::NoCollision);
		Leash->SetCastShadow(false);
		Leash->SetRelativeTransform(FTransform(FRotationMatrix::MakeFromZ(Along).ToQuat(), (Hand + Collar) / 2, FVector(.012f, .012f, Along.Size() / 100.0)));
		Leash->RegisterComponent();
		A->AddInstanceComponent(Leash);
	}
	People.Add(MoveTemp(W));
}

void AEarthStreets::MovePeople(float Dt, const FVector2D& Me)
{
	const APawn* Pawn = GetWorld()->GetFirstPlayerController()->GetPawn();
	const AEarthVehicle* Mine = Cast<AEarthVehicle>(Pawn);
	const FVector2D Facing = WayOf(Pawn->GetActorRotation().Yaw);
	const float Speed = Mine ? Mine->SpeedKmh() / 3.6f : 0.f;
	for (int32 I = People.Num() - 1; I >= 0; --I)
	{
		FWalker& W = People[I];
		AActor* A = W.Holder.Get();
		if (!A || FVector2D::Distance(W.Spot, Me) > 190) { if (A) A->Destroy(); People.RemoveAtSwap(I); continue; }
		W.Scare = FMath::Max(0.f, W.Scare - Dt);
		W.Chat = FMath::Max(0.f, W.Chat - Dt);
		const FVector2D From = W.Spot - Me;
		if (Speed > 4 && From.Size() < 3 + Speed * .55f && (From | Facing) > -1 && FMath::Abs(CrossOf(Facing, From)) < 2.4)   // step out of the player's way
		{
			W.Dodge = FVector2D(-Facing.Y, Facing.X) * (CrossOf(Facing, From) >= 0 ? 1.0 : -1.0);
			W.Scare = .9f;
		}
		FVector2D Go = FVector2D::ZeroVector;
		float Stride = 0;
		if (W.Scare > 0) { Go = W.Dodge * 5.0; Stride = 2; }
		else if (W.Chat > 0) W.Yaw = TurnToward(W.Yaw, YawOf(-From), Dt * 340);
		else
		{
			const FVector2D To = WalkTarget(W) - W.Spot;
			if (To.Size() < 2.2)
			{
				W.S += W.Way * W.V * Dt * 1.4f;
				const FStreet& R = Streets[W.Street];
				if (W.S < 0 || W.S > R.Length())
				{
					TArray<FEnd> Choices;
					if (const TArray<FEnd>* List = Nodes.Find(R.Ends[W.Way > 0 ? 1 : 0])) for (const FEnd& E : *List) if (E.Street != W.Street && Streets[E.Street].bWalk) Choices.Add(E);
					if (Choices.Num())
					{
						const FEnd E = Choices[FMath::RandHelper(Choices.Num())];
						W.Street = E.Street; W.Way = E.End ? -1 : 1; W.S = E.End ? Streets[E.Street].Length() : 0;
						if (FMath::RandBool()) W.Side = -W.Side;
					}
					else { W.Way = -W.Way; W.S = FMath::Clamp<float>(W.S, 0, R.Length()); }
				}
			}
			Go = To.GetSafeNormal() * W.V;
			Stride = W.bJogs ? 1.8f : 1.f;
		}
		if (!Go.IsNearlyZero()) { W.Spot += Go * Dt; W.Yaw = TurnToward(W.Yaw, YawOf(Go), Dt * 400); }
		W.Stride = FMath::Lerp(W.Stride, Stride, FMath::Min(1.f, Dt * 7));
		W.Phase = FMath::Fmod(W.Phase + Dt * (W.Chat > 0 ? 2.5f : Stride > 1.4f ? 10.5f : 4.4f * W.V), 2 * PI);
		W.Z = FMath::Lerp(W.Z, Floor(W.Spot, W.Z), FMath::Min(1.f, Dt * 14));
		A->SetActorLocationAndRotation(FVector(W.Spot * 100.0, W.Z), FRotator(0, W.Yaw, 0));
		W.Body.Seen(FVector2D::Distance(W.Spot, Me), 55.f);
		W.Body.Walk(W.Phase, W.Stride, W.Chat > 2.5f);
		if (W.Dog.Has(TEXT("body")))
		{
			W.Dog.Seen(FVector2D::Distance(W.Spot, Me), 45.f);
			W.DogStep = FMath::Fmod(W.DogStep + Dt * 2 * PI * Go.Size() / (W.bJogs ? 1.3f : .8f), 2 * PI);
			W.Dog.Trot(W.DogStep, .42f * FMath::Min(1.f, W.Stride), false);
			if (USceneComponent* Tail = W.Dog.Find(TEXT("tail"))) Tail->SetRelativeRotation(FQuat(FVector(0, 0, 1), (W.Chat > 0 ? .6f : .25f) * FMath::Sin(Clock * (W.Chat > 0 ? 16.f : 7.f))));
		}
	}
}

int32 AEarthStreets::Closest(const FVector& Near) const
{
	int32 Best = INDEX_NONE;
	double Most = 2.6;
	for (int32 I = 0; I < People.Num(); ++I)
	{
		const double D = FVector2D::Distance(People[I].Spot, FVector2D(Near) / 100.0);
		if (D < Most && People[I].Scare <= 0 && FMath::Abs(People[I].Z - Near.Z) < 300) { Most = D; Best = I; }
	}
	return Best;
}

bool AEarthStreets::Talk(const FVector& Near)
{
	const int32 I = Closest(Near);
	if (I == INDEX_NONE) return false;
	People[I].Chat = 4.5f;
	TArray<FString> Lines = { TEXT("Hi there! Enjoying Kenosha?"), TEXT("The lake is just east of here. Worth the walk."), TEXT("Take that car if you need it. We all share around here."), TEXT("Have you been out to the red lighthouse yet?"), TEXT("Watch for people at the crossings, okay?"), TEXT("Good to see a friendly face.") };
	const bool bDog = People[I].Dog.Has(TEXT("body"));
	const AEarthGameMode* G = GetWorld()->GetAuthGameMode<AEarthGameMode>();
	if (bDog) Lines = { TEXT("Go ahead, say hello. This one loves everybody."), TEXT("We walk to the lake every day. Dog's orders."), TEXT("Somebody saw a squirrel. We may be here a while.") };
	else if (G && G->Weather && G->Weather->bLive)
	{
		if (G->Weather->Snow > 0) Lines = { TEXT("Careful, the roads get slick in this snow."), TEXT("Snow again! That's Wisconsin for you.") };
		else if (G->Weather->Rain > 0) Lines = { TEXT("You'll get soaked out here!"), TEXT("At least the lawns like this rain.") };
		else if (G->Weather->Celsius < -5) Lines.Add(TEXT("Cold one today. That wind comes right off the lake."));
	}
	Words = Lines[FMath::RandHelper(Lines.Num())];
	SayFor = 4.5f;
	return true;
}
