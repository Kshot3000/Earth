#include "EarthDemo.h"
#include "EarthGameMode.h"
#include "EarthPlane.h"
#include "EarthStreets.h"
#include "EarthVehicle.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "Misc/CommandLine.h"
#include "Misc/Parse.h"

DEFINE_LOG_CATEGORY_STATIC(LogEarthDemo, Log, All);

FEarthControls FEarthDemo::Play(const APlayerController* PC, float Seconds)
{
	// Seconds since the start.
	static constexpr float Walk = 3, Run = 9, AskBike = 12.5f, Cycle = 14, StopBike = 26, LeaveBike = 28.5f, Borrow = 29.5f, Leave = 31, OpenRoad = 43, StopCar = 88, LeaveCar = 92, Done = 94, TakeOff = 96, Aloft = 112, LeavePlane = 113, End = 116;

	static float Last = 0, Slow = 0, Back = 0, Queue = 0, Pass = 0, Metres = 0, Fastest = 0;
	static int32 Stuck = 0;
	static bool bRoute = false;
	static FVector Was = FVector::ZeroVector;

	FEarthControls C;
	APawn* Me = PC->GetPawn();
	const AEarthGameMode* G = PC->GetWorld()->GetAuthGameMode<AEarthGameMode>();
	if (!Me || !G || !G->Streets) return C;
	const float T = PC->GetWorld()->GetTimeSeconds();
	auto Spot = [T](float When) { return Last < When && T >= When; };
	AEarthVehicle* Car = Cast<AEarthVehicle>(Me);
	const FVector At = Me->GetActorLocation();
	const float Speed = Car ? Car->SpeedKmh() / 3.6f : Me->GetVelocity().Size2D() / 100.f;
	if (Car && !Car->bBike && FVector::Dist2D(At, Was) < 500.f) { Metres += FVector::Dist2D(At, Was) / 100.f; Fastest = FMath::Max(Fastest, Speed * 3.6f); }
	Was = At;

	auto Report = [&](const TCHAR* What) { UE_LOG(LogEarthDemo, Display, TEXT("EARTHLOG demo %.0f s: %s, in a car for %.0f m so far, top speed %.0f km/h, got stuck %d times"), T, What, Metres, Fastest, Stuck); };
	if (Spot(Leave)) Report(Car && !Car->bBike ? TEXT("borrowed a parked car") : TEXT("NO parked car within reach"));
	if (Spot(StopCar)) Report(TEXT("end of the drive"));
	if (Spot(Done)) Report(Car ? TEXT("STILL in the car") : TEXT("on foot again"));

	const AEarthPlane* Plane = Cast<AEarthPlane>(Me);
	if (Spot(Aloft)) { if (Plane) { UE_LOG(LogEarthDemo, Display, TEXT("EARTHLOG demo %.0f s: flying %.0f m up at %.0f km/h"), T, Plane->Above(), Plane->SpeedKmh()); } else Report(TEXT("NOT in the plane")); }
	if (Spot(End)) Report(Plane ? TEXT("STILL in the plane") : TEXT("back from the flight"));
	C.bPlane = Spot(TakeOff) || (Plane && Spot(LeavePlane));
	if (Plane) { C.bRun = true; C.Right = T > 100 && T < 103 ? .4f : T > 104 && T < 106.5f ? -.4f : 0.f; }
	// -EarthMoto takes the motorcycle instead of the bicycle.
	static const bool bMoto = FParse::Param(FCommandLine::Get(), TEXT("EarthMoto"));
	(bMoto ? C.bMoto : C.bBike) = Spot(AskBike) && !Car;
	C.bUse = (Car && (Spot(LeaveBike) || Spot(LeaveCar))) || (!Car && Spot(Borrow));
	if (Spot(Cycle) || Spot(Leave) || Spot(OpenRoad))
	{
		FVector Lane;
		float Yaw = 0;
		bRoute = G->Streets->BeginRoute(At, Lane, Yaw);
		// A parked car can be boxed in. The rest of the drive starts on the street whatever happened before.
		if (bRoute && Car && T >= OpenRoad) { Report(TEXT("moved to the street")); Car->Glide(Lane, Yaw, 0, 0, 0); Was = Lane; }
		Slow = Back = Queue = Pass = 0;
	}
	Last = T;

	const bool bOnFoot = !Car && T > Walk && T < AskBike, bRiding = Car && bRoute && ((T > Cycle && T < StopBike) || (T > Leave && T < StopCar));
	if (bOnFoot)
	{
		C.Forward = 1;
		C.bRun = T > Run;
	}
	else if (bRiding)
	{
		FVector2D To = G->Streets->RouteAhead(At, 5.f + Speed * .45f) - FVector2D(At);
		if ((Pass -= Seconds) > 0) { const FVector2D Way = To.GetSafeNormal(); To += FVector2D(Way.Y, -Way.X) * 340.0; }   // round it on the left
		const float Off = FRotator::NormalizeAxis(FMath::RadiansToDegrees(FMath::Atan2(To.Y, To.X)) - Me->GetActorRotation().Yaw);
		C.Right = FMath::Clamp(Off / 25.f, -1.f, 1.f);
		// Brake for the corner before it starts.
		const FVector2D Later = G->Streets->RouteAhead(At, 4.f + Speed * 1.8f) - FVector2D(At);
		const float Bend = FMath::Max(FMath::Abs(Off), FMath::Abs(FRotator::NormalizeAxis(FMath::RadiansToDegrees(FMath::Atan2(Later.Y, Later.X)) - Me->GetActorRotation().Yaw)));
		const float Want = FMath::Lerp(Car->bBike ? 7.f : 13.f, 3.5f, FMath::Clamp(Bend / 30.f, 0.f, 1.f));

		// Queue behind other vehicles, but not for ever.
		FHitResult Hit;
		const FVector Eye = At + FVector(0, 0, 90) + Me->GetActorForwardVector() * 260.f;
		FCollisionQueryParams Mine(SCENE_QUERY_STAT(EarthDemo), false, Me);
		const bool bBehind = PC->GetWorld()->SweepSingleByObjectType(Hit, Eye, Eye + Me->GetActorForwardVector() * (150.f + Speed * 110.f), FQuat::Identity, FCollisionObjectQueryParams(ECC_Vehicle), FCollisionShape::MakeSphere(60.f), Mine);
		Queue = bBehind ? Queue + Seconds : Speed > 1.f ? 0.f : Queue;   // creeping forward a little does not start the wait again
		// Red lights last 27 seconds. A vehicle that somebody left there, or that does not face the same way, is not queueing.
		const AEarthVehicle* Other = Cast<AEarthVehicle>(Hit.GetActor());
		const bool bQueue = bBehind && Other && Other->bTraffic && (Hit.GetActor()->GetActorForwardVector() | Me->GetActorForwardVector()) > .5f;
		if (Queue > (bQueue ? 29.f : 5.f)) { Pass = 5; Queue = 0; }
		if (bBehind && Pass <= 0) C.bBrake = true;
		else C.Forward = FMath::Clamp((Want - Speed) * .8f, -1.f, 1.f);
	}
	else C.bBrake = Car != nullptr;

	// Something in the way: back up and turn, or step to the side on foot.
	Slow = C.Forward > .1f && Speed < .4f ? Slow + Seconds : 0.f;
	if (Slow > 1.5f && Car)
	{
		const FVector2D Lane = G->Streets->RouteAhead(At, 0);
		UE_LOG(LogEarthDemo, Display, TEXT("EARTHLOG demo %.1f s: stuck at %.0f,%.0f heading %.0f, %.1f m from its lane at %.0f,%.0f, last touched %s, waited %.0f s, passing %d"), T, At.X, At.Y, Me->GetActorRotation().Yaw, FVector2D::Distance(Lane, FVector2D(At)) / 100.f, Lane.X, Lane.Y, Car->Met.IsEmpty() ? TEXT("nothing") : *Car->Met, Queue, Pass > 0);
	}
	if (Slow > 1.5f) { Slow = 0; Back = 2.2f; ++Stuck; }
	if ((bOnFoot || bRiding) && (Back -= Seconds) > 0)
	{
		const float Side = Stuck % 2 ? 1.f : -1.f;
		C.bBrake = false;
		C.Forward = bOnFoot ? 0.f : -1.f;
		C.Right = Side;
	}
	return C;
}
