#include "EarthVehicle.h"
#include "Camera/CameraComponent.h"
#include "Components/BoxComponent.h"
#include "Components/SpotLightComponent.h"
#include "EarthCity.h"
#include "EarthControls.h"
#include "EarthGameMode.h"
#include "EarthPlayer.h"
#include "EarthWeather.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/SpringArmComponent.h"

static constexpr float Clearance = 35.f;   // the box floats this high, so kerbs do not stop the car

AEarthVehicle::AEarthVehicle()
{
	PrimaryActorTick.bCanEverTick = true;
	AutoPossessAI = EAutoPossessAI::Disabled;
	bUseControllerRotationYaw = false;

	RootComponent = CreateDefaultSubobject<USceneComponent>("Root");
	RootComponent->SetMobility(EComponentMobility::Movable);
	Box = CreateDefaultSubobject<UBoxComponent>("Box");
	Box->SetupAttachment(RootComponent);
	Box->SetCollisionEnabled(ECollisionEnabled::QueryOnly);
	Box->SetCollisionObjectType(ECC_Vehicle);
	Box->SetCollisionResponseToAllChannels(ECR_Block);
	Box->SetCollisionResponseToChannel(ECC_Camera, ECR_Ignore);
	Box->SetCollisionResponseToChannel(ECC_Visibility, ECR_Ignore);
	Box->CanCharacterStepUpOn = ECB_No;

	Hull = CreateDefaultSubobject<USceneComponent>("Hull");
	Hull->SetupAttachment(RootComponent);

	Arm = CreateDefaultSubobject<USpringArmComponent>("Arm");
	Arm->SetupAttachment(RootComponent);
	Arm->SetRelativeLocation(FVector(0, 0, 150));
	Arm->TargetArmLength = 660.f;
	Arm->bUsePawnControlRotation = true;
	Camera = CreateDefaultSubobject<UCameraComponent>("Camera");
	Camera->SetupAttachment(Arm, USpringArmComponent::SocketName);
	Camera->SetFieldOfView(75.f);
}

AEarthVehicle* AEarthVehicle::Make(UWorld* World, const FString& Model, const FVector& Where, float Yaw, float Paint)
{
	FActorSpawnParameters P;
	P.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	AEarthVehicle* V = World->SpawnActor<AEarthVehicle>(Where, FRotator(0, Yaw, 0), P);
	if (V) V->Setup(Model, Paint);
	return V;
}

void AEarthVehicle::Setup(const FString& Model, float Paint)
{
	bMotor = Model == TEXT("motorcycle");
	bBike = bMotor || Model == TEXT("bicycle");
	bBus = Model.Contains(TEXT("bus")) || Model == TEXT("semi") || Model == TEXT("fire_engine") || Model == TEXT("box_truck");
	Parts = FEarthParts::Build(this, Hull, Model, Paint);
	const FVector S = Parts.Size;   // across, along, up
	HalfWidth = S.X / 2;
	const float Up = FMath::Max(20.f, (S.Z - Clearance) / 2);
	Box->SetBoxExtent(FVector(S.Y / 2, bBike ? 25.f : FMath::Max(25.f, S.X / 2 - 12.f), Up));   // mirrors do not count
	Box->SetRelativeLocation(FVector(0, 0, Clearance + Up));
	const USceneComponent *F = Parts.Find(TEXT("wheel_FL")), *R = Parts.Find(TEXT("wheel_RL"));
	if (F && R) WheelBase = FMath::Max(.8f, (F->GetRelativeLocation().Y - R->GetRelativeLocation().Y) / 100.f);
	Arm->TargetArmLength = bBike ? 440.f : bBus ? 1360.f : 660.f;
	Arm->SetRelativeLocation(FVector(0, 0, bBus ? 300.f : 150.f));
	Height = GetActorLocation().Z;
	Arm->SetComponentTickEnabled(false);   // only the car being driven needs its camera
}

/** Two bones that end at a point in the hull's space. Bend: 1 for a knee, -1 for an elbow. */
static void Reach(const FEarthParts& Who, const TCHAR* Upper, const TCHAR* Lower, const FTransform& Root, const FVector& Point, float LowerLength, float Bend)
{
	USceneComponent *U = Who.Find(Upper), *L = Who.Find(Lower);
	if (!U || !L) return;
	const FVector To = Root.InverseTransformPosition(Point) - U->GetRelativeLocation(), X(1, 0, 0);
	const float A = L->GetRelativeLocation().Size(), B = LowerLength, D = FMath::Clamp(float(To.Size()), FMath::Abs(A - B) + 1.f, A + B - .5f);
	const float Lift = FMath::Acos(FMath::Clamp((A * A + D * D - B * B) / (2 * A * D), -1.f, 1.f)), Fold = PI - FMath::Acos(FMath::Clamp((A * A + B * B - D * D) / (2 * A * B), -1.f, 1.f));
	// First in the plane the limb swings in, then sideways to where the point really is.
	const float Aim = FMath::Atan2(To.Y, -To.Z);
	U->SetRelativeRotation(FQuat::FindBetweenNormals(FVector(0, FMath::Sin(Aim), -FMath::Cos(Aim)), To.GetSafeNormal()) * FQuat(X, Aim + Bend * Lift));
	L->SetRelativeRotation(FQuat(X, -Bend * Fold));
}

/** The player on the bike: hips on the saddle, hands on the bar, feet following the pedals. */
void AEarthVehicle::SeatRider()
{
	if (!Rider.Has(TEXT("root")))
	{
		Rider = FEarthParts::Build(this, Hull, TEXT("man"));
		const USceneComponent* Thigh = Rider.Find(TEXT("thigh_L"));
		const float Hip = Thigh ? Thigh->GetRelativeLocation().Z : 92.f;
		// The model faces +Y inside its holder, so leaning forward is a roll about its X axis.
		if (USceneComponent* Root = Rider.Find(TEXT("root")))
		{
			const FQuat Lean = FQuat(FRotator(bMotor ? -14 : -13, 0, 0)) * FQuat(FRotator(0, -90, 0));
			Root->SetRelativeLocationAndRotation((bMotor ? FVector(-22, 0, 93) : FVector(-25, 0, 101)) - Lean.RotateVector(FVector(0, 0, Hip)), Lean);
		}
	}
	if (USceneComponent* Root = Rider.Find(TEXT("root"))) if (Root->IsVisible() == bFirstPerson) Root->SetVisibility(!bFirstPerson, true);
	if (bMotor)
	{
		// Hands on the grips, feet on the pegs.
		const USceneComponent* Root = Rider.Find(TEXT("root"));
		if (!Root) return;
		const FTransform At = Root->GetRelativeTransform();
		Reach(Rider, TEXT("thigh_L"), TEXT("shin_L"), At, FVector(4, -20, 31), 45.f, 1);
		Reach(Rider, TEXT("thigh_R"), TEXT("shin_R"), At, FVector(4, 20, 31), 45.f, 1);
		Reach(Rider, TEXT("upper_arm_L"), TEXT("forearm_L"), At, FVector(29, -42, 104), 36.f, -1);
		Reach(Rider, TEXT("upper_arm_R"), TEXT("forearm_R"), At, FVector(29, 42, 104), 36.f, -1);
		return;
	}
	const TCHAR* Names[2][4] = { { TEXT("thigh_L"), TEXT("shin_L"), TEXT("upper_arm_L"), TEXT("forearm_L") }, { TEXT("thigh_R"), TEXT("shin_R"), TEXT("upper_arm_R"), TEXT("forearm_R") } };
	for (int32 I = 0; I < 2; ++I)
	{
		// Two bones from the hip to a pedal that turns round the axle, in the plane of the bike and in the leaning body's frame.
		const float A = Pedal + (I ? PI : 0.f), Upper = 42.f, Lower = 49.f;
		const float Ahead = 20.f + FMath::Cos(A) * 15.f, Down = 70.f + FMath::Sin(A) * 15.f, Far = FMath::Min(Upper + Lower - 1.f, FMath::Sqrt(Ahead * Ahead + Down * Down));
		const float Aim = FMath::Atan2(Ahead, Down) + FMath::DegreesToRadians(13.f);
		const float Lift = FMath::Acos(FMath::Clamp((Upper * Upper + Far * Far - Lower * Lower) / (2 * Upper * Far), -1.f, 1.f));
		const float Knee = PI - FMath::Acos(FMath::Clamp((Upper * Upper + Lower * Lower - Far * Far) / (2 * Upper * Lower), -1.f, 1.f));
		Rider.Swing(Names[I][0], -(Aim + Lift));
		Rider.Swing(Names[I][1], Knee);
		Rider.Swing(Names[I][2], -.75f);
		Rider.Swing(Names[I][3], -.25f);
	}
}

void AEarthVehicle::Shine(bool bOn)
{
	if (!Beam && bOn)
	{
		Beam = NewObject<USpotLightComponent>(this);
		Beam->SetupAttachment(Hull);
		Beam->SetMobility(EComponentMobility::Movable);
		Beam->SetRelativeLocationAndRotation(FVector(Parts.Size.Y / 2 + 6.f, 0, bBike ? 95.f : 68.f), FRotator(-5, 0, 0));
		Beam->SetIntensityUnits(ELightUnits::Candelas);
		Beam->SetIntensity(bBike && !bMotor ? 700.f : 6000.f);
		Beam->SetLightColor(FLinearColor(1.f, .93f, .82f));
		Beam->SetInnerConeAngle(12.f);
		Beam->SetOuterConeAngle(36.f);
		Beam->SetAttenuationRadius(bBike && !bMotor ? 2000.f : 5000.f);
		Beam->SetCastShadows(!bTraffic);
		Beam->RegisterComponent();
		AddInstanceComponent(Beam);
	}
	if (Beam && Beam->IsVisible() != bOn) Beam->SetVisibility(bOn);
}

/** What the wheels stand on: the highest still thing not far above the car. */
float AEarthVehicle::Floor(const FVector2D& P) const
{
	FHitResult H;
	const float Z = GetActorLocation().Z;
	FCollisionQueryParams Q(SCENE_QUERY_STAT(EarthWheel), false, this);
	if (GetWorld()->LineTraceSingleByObjectType(H, FVector(P, Z + 90.f), FVector(P, Z - 3000.f), FCollisionObjectQueryParams(ECC_WorldStatic), Q)) return H.ImpactPoint.Z;
	const AEarthGameMode* G = GetWorld()->GetAuthGameMode<AEarthGameMode>();
	return G && G->City ? G->City->GroundAt(P) : Z;
}

void AEarthVehicle::Tick(float Seconds)
{
	Super::Tick(Seconds);
	Seconds = FMath::Min(Seconds, .05f);
	if (bTraffic) return;   // AEarthStreets moves it
	APlayerController* PC = Cast<APlayerController>(GetController());
	FEarthControls C;
	if (PC) C = FEarthControls::Read(PC, Seconds);
	else if (Rider.Nodes.Num())   // got off
	{
		for (const auto& [Name, Part] : Rider.Nodes) if (Part) Part->DestroyComponent();
		Rider = FEarthParts();
	}
	if (!PC && Velocity.IsNearlyZero(.05)) return;   // parked
	Move(PC ? C.Forward : 0.f, C.Right, PC ? C.bBrake : true, Seconds);
	if (!PC) return;
	if (!Arm->IsComponentTickEnabled()) Arm->SetComponentTickEnabled(true);
	if (bBike) SeatRider();
	Look(C, Seconds);
	if (const AEarthGameMode* G = GetWorld()->GetAuthGameMode<AEarthGameMode>()) Shine(G->Weather && G->Weather->Night > .35f);
	if (C.bUse && Driver && GetWorld()->GetTimeSeconds() > Boarded + .3f && FMath::Abs(SpeedKmh()) < 15.f) { Velocity = FVector2D::ZeroVector; Driver->StepOut(this); }
}

void AEarthVehicle::Move(float Throttle, float Turn, bool bBrake, float Dt)
{
	float Yaw = FMath::DegreesToRadians(GetActorRotation().Yaw);
	FVector2D Ahead(FMath::Cos(Yaw), FMath::Sin(Yaw)), Side(-Ahead.Y, Ahead.X);
	float Vf = Velocity | Ahead, Vs = Velocity | Side;
	const AEarthGameMode* G = GetWorld()->GetAuthGameMode<AEarthGameMode>();
	const float Roads = G && G->Weather ? G->Weather->Grip() : 1.f;   // wet or snowy streets hold less, as in the browser game
	const float Top = bMotor ? 48.f : bBike ? 11.f : bBus ? 25.f : 50.f, Power = bMotor ? 7.f : bBike ? 2.4f : bBus ? 2.6f : 5.6f, Grip = (bMotor ? .9f : bBike ? .75f : .95f) * Roads;

	float A = 0;
	if (Throttle > .05f) A = Vf < -.5f ? 9.f * Throttle : Power * Throttle * (1.f - FMath::Pow(FMath::Max(0.f, Vf) / Top, 1.6f));
	else if (Throttle < -.05f) A = Vf > .5f ? 9.5f * Throttle : (Vf > (bBike ? -1.5f : -9.f) ? 3.4f : 0.f) * Throttle;
	A = FMath::Clamp(A, -9.5f * Grip, 9.5f * Grip);
	const float Stop = FMath::Abs(Vf) / FMath::Max(Dt, .001f), Way = FMath::Sign(Vf);
	A -= Vf * .015f + Way * FMath::Min(Stop, .25f + (Throttle != 0 ? 0.f : .7f));
	if (bBrake) A -= Way * FMath::Min(Stop, 6.f * Grip);

	const float Lock = (bBike ? .6f : .58f) / (1.f + FMath::Abs(Vf) * .055f), Want = Turn * Lock;
	Steer = FMath::Lerp(Steer, Want, FMath::Min(1.f, Dt * (FMath::Abs(Want) < FMath::Abs(Steer) ? 9.f : 5.f)));
	const float Cap = (Grip * 9.8f * (bBrake ? 1.5f : 1.f)) / FMath::Max(3.f, FMath::Abs(Vf));
	const float Rate = FMath::Clamp(Vf * FMath::Tan(Steer) / WheelBase, -Cap, Cap);
	Yaw += Rate * Dt;
	Vf += A * Dt;
	Vs *= FMath::Exp(-Dt * (bBrake && !bBike ? 1.4f : 8.f * Grip));
	Ahead = FVector2D(FMath::Cos(Yaw), FMath::Sin(Yaw)); Side = FVector2D(-Ahead.Y, Ahead.X);
	Velocity = Ahead * Vf + Side * Vs;
	SetActorRotation(FRotator(0, FMath::RadiansToDegrees(Yaw), 0));

	// The root has no shape, so sweep the box by hand: up to three slides along what it meets.
	const FVector Old = GetActorLocation();
	FVector Spot = Old, Step(Velocity * Dt * 100.f, 0);
	FCollisionQueryParams Q(SCENE_QUERY_STAT(EarthDrive), false, this);
	if (Driver) Q.AddIgnoredActor(Driver);
	const FCollisionShape Shape = Box->GetCollisionShape();
	const FVector Mid(0, 0, Box->GetRelativeLocation().Z);
	auto Lean = [&](const FHitResult& Hit, const FVector2D& Away)
	{
		AEarthVehicle* Other = Cast<AEarthVehicle>(Hit.GetActor());
		const UPrimitiveComponent* What = Hit.GetComponent();
		if (Driver && FEarthControls::Demo()) Met = FString::Printf(TEXT("%s %s"), Other ? Other->bTraffic ? TEXT("traffic") : TEXT("a left car") : TEXT("standing"), What ? *What->GetName() : TEXT("?"));
		if (Other && Driver && !Other->Driver && FMath::Abs(Throttle) > .1f) Other->Shove(Away * 1.6);
	};
	for (int32 I = 0; I < 3 && !Step.IsNearlyZero(.01); ++I)
	{
		FHitResult H;
		if (!GetWorld()->SweepSingleByChannel(H, Spot + Mid, Spot + Mid + Step, GetActorQuat(), ECC_Vehicle, Shape, Q)) { Spot += Step; break; }
		if (H.bStartPenetrating)
		{
			const FVector Out = FVector(H.Normal.X, H.Normal.Y, 0).GetSafeNormal();
			if (Out.IsZero() || FMath::Abs(H.Normal.Z) > .6f) { Spot += Step; break; }   // no side to leave by: let it drive on
			Lean(H, -FVector2D(Out));
			Spot += Out * FMath::Min(H.PenetrationDepth + 1.f, 40.f);
			continue;
		}
		if (H.ImpactNormal.Z > .6f) { Spot += Step; break; }   // a slope, not a wall: the wheels deal with it
		const FVector2D N = FVector2D(H.ImpactNormal.X, H.ImpactNormal.Y).GetSafeNormal();
		if (N.IsZero()) break;
		Lean(H, -N);
		// Only a corner or a mirror caught it, and there is room 35 cm to the side: slip past, with a little speed lost.
		if (!bBike && FMath::Abs(Vf) > .3f && (Ahead * FMath::Sign(Vf) | N) < -.5)
		{
			const FVector Aside(Side * ((FVector2D(H.ImpactPoint - Spot) | Side) > 0 ? -1.0 : 1.0), 0);
			FHitResult Free;
			if (!GetWorld()->SweepSingleByChannel(Free, Spot + Mid + Aside * 35.0, Spot + Mid + Aside * 35.0 + Step.GetSafeNormal() * 60.0, GetActorQuat(), ECC_Vehicle, Shape, Q))
			{
				Spot += Aside * 5.0;
				Velocity *= .975; Vf = Velocity | Ahead;
				break;
			}
		}
		Spot += Step * FMath::Max(0.f, H.Time - .01f);
		const float Into = Velocity | N;
		if (Into < 0) { Velocity -= N * Into * 1.25f; Velocity *= .96f; Vf = Velocity | Ahead; }
		const FVector Left = Step * (1.f - H.Time);
		Step = Left - FVector(N, 0) * FMath::Min(0.0, Left | FVector(N, 0));
	}

	// Lakes and harbours turn the car back.
	const AEarthGameMode* G = GetWorld()->GetAuthGameMode<AEarthGameMode>();
	const float L = (WheelBase / 2 + .2f) * 100.f;
	SetActorLocation(Spot);
	float Back = Floor(FVector2D(Spot) - Ahead * L), Front = Floor(FVector2D(Spot) + Ahead * L);
	if (G && G->City && FMath::Min(Back, Front) < G->City->WaterLevel - 70.f && !Dry.IsZero())
	{
		Velocity *= -.3f; Spot = Dry; SetActorLocation(Spot);
		Back = Floor(FVector2D(Spot) - Ahead * L); Front = Floor(FVector2D(Spot) + Ahead * L);
	}
	else Dry = Spot;
	const float Ground = (Back + Front) / 2;
	if (Height > Ground + 25.f) { Fall -= 980.f * Dt; Height = FMath::Max(Ground, Height + Fall * Dt); }
	else { Fall = 0; Height = FMath::Lerp(Height, Ground, FMath::Min(1.f, Dt * 14.f)); }
	SetActorLocation(FVector(Spot.X, Spot.Y, Height));

	Tilt = FMath::Lerp(Tilt, FMath::RadiansToDegrees(FMath::Atan2(Front - Back, L * 2)), FMath::Min(1.f, Dt * 9.f));
	Squat = FMath::Lerp(Squat, A * .26f, FMath::Min(1.f, Dt * 5.f));
	// Bikes lean into a corner, cars lean out of it. Positive roll leans right.
	Roll = FMath::Lerp(Roll, bBike ? FMath::Clamp(Rate * Vf * 5.2f, -31.f, 31.f) : FMath::Clamp(-Rate * Vf * .34f, -3.4f, 3.4f), FMath::Min(1.f, Dt * 6.f));
	Hull->SetRelativeRotation(FRotator(Tilt + (bBike ? 0.f : Squat), 0, Roll));

	TurnWheels(Vf * Dt);
}

void AEarthVehicle::TurnWheels(float Metres)
{
	Spin += Metres;
	Pedal = FMath::Fmod(Pedal + Metres * 1.35f, 2.f * PI);
	if (!Parts.bFine) return;
	for (const TCHAR* Name : { TEXT("wheel_FL"), TEXT("wheel_FR"), TEXT("wheel_RL"), TEXT("wheel_RR"), TEXT("wheel_RL2"), TEXT("wheel_RR2") }) if (USceneComponent* W = Parts.Find(Name))
	{
		const float R = FMath::Max(.2f, W->GetRelativeLocation().Z / 100.f);
		const FQuat Rolled(FVector(1, 0, 0), -FMath::Fmod(Spin / R, 2.f * PI)), Turned(FVector(0, 0, 1), Name[6] == TEXT('F') ? Steer : 0.f);
		W->SetRelativeRotation(Turned * Rolled);
	}
}

void AEarthVehicle::Glide(const FVector& Where, float Yaw, float Pitch, float Steering, float Metres)
{
	SetActorLocationAndRotation(Where, FRotator(0, Yaw, 0));
	Hull->SetRelativeRotation(FRotator(Pitch, 0, 0));
	Height = Where.Z;
	Steer = Steering;
	TurnWheels(Metres);
}

void AEarthVehicle::Look(const FEarthControls& C, float Seconds)
{
	FRotator Eye = Controller->GetControlRotation();
	Eye.Pitch = FMath::Clamp(FRotator::NormalizeAxis(Eye.Pitch) + C.LookY, -75.f, 40.f);
	Eye.Yaw += C.LookX;
	Eye.Roll = 0;
	Idle = C.LookX != 0 || C.LookY != 0 ? 0.f : Idle + Seconds;
	if (Idle > 1.6f && Velocity.Size() > 1.5f)   // swing back behind the car
	{
		Eye.Yaw += FRotator::NormalizeAxis(GetActorRotation().Yaw - Eye.Yaw) * FMath::Min(1.f, Seconds * 2.6f);
		Eye.Pitch = FMath::Lerp(Eye.Pitch, -7.5, FMath::Min(1.f, Seconds * 1.6f));
	}
	Controller->SetControlRotation(Eye);
	if (C.bView)
	{
		bFirstPerson = !bFirstPerson;
		// The driver sits on the left, which is -Y.
		Arm->SetRelativeLocation(bFirstPerson ? FVector(bBus ? 460 : bBike ? -10 : 30, bBike ? 0 : -36, bBike ? 162 : bBus ? 210 : 130) : FVector(0, 0, bBus ? 300 : 150));
	}
	const float Far = bBike ? 440.f : bBus ? 1360.f : 660.f;
	Arm->TargetArmLength = bFirstPerson ? 0.f : Far * (1.f + FMath::Min(.35f, float(Velocity.Size()) * .006f));
}
