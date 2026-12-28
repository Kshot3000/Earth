#include "EarthPlayer.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "EarthCity.h"
#include "EarthControls.h"
#include "EarthGameMode.h"
#include "EarthVehicle.h"
#include "Engine/OverlapResult.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/SpringArmComponent.h"

static constexpr float HalfHeight = 90.f, EyeHeight = 164.f, WalkSpeed = 190.f, RunSpeed = 620.f;

AEarthPlayer::AEarthPlayer()
{
	PrimaryActorTick.bCanEverTick = true;
	GetCapsuleComponent()->InitCapsuleSize(32.f, HalfHeight);
	bUseControllerRotationYaw = false;

	UCharacterMovementComponent* M = GetCharacterMovement();
	M->bOrientRotationToMovement = true;
	M->RotationRate = FRotator(0, 630, 0);
	M->MaxWalkSpeed = WalkSpeed;
	M->MaxAcceleration = 1500.f;
	M->BrakingDecelerationWalking = 1400.f;
	M->MaxStepHeight = 45.f;             // porch steps and kerbs
	M->SetWalkableFloorAngle(50.f);
	M->GravityScale = 1.43f;
	M->JumpZVelocity = 470.f;
	M->AirControl = .3f;
	M->MaxFlySpeed = 160.f;              // flying mode without gravity is used for swimming
	M->BrakingDecelerationFlying = 400.f;

	Arm = CreateDefaultSubobject<USpringArmComponent>("Arm");
	Arm->SetupAttachment(RootComponent);
	Arm->SetRelativeLocation(FVector(0, 0, 155.f - HalfHeight));
	Arm->TargetArmLength = 330.f;
	Arm->SocketOffset = FVector(0, 32, 0);
	Arm->bUsePawnControlRotation = true;
	Arm->bEnableCameraLag = true;
	Arm->CameraLagSpeed = 16.f;

	Camera = CreateDefaultSubobject<UCameraComponent>("Camera");
	Camera->SetupAttachment(Arm, USpringArmComponent::SocketName);
	Camera->SetFieldOfView(75.f);
}

AEarthCity* AEarthPlayer::City() const
{
	const AEarthGameMode* G = GetWorld()->GetAuthGameMode<AEarthGameMode>();
	return G ? G->City : nullptr;
}

void AEarthPlayer::BeginPlay()
{
	Super::BeginPlay();
	Body = FEarthParts::Build(this, RootComponent, TEXT("man"));
	if (USceneComponent* Root = Body.Find(TEXT("root"))) Root->SetRelativeLocation(FVector(0, 0, -HalfHeight));
}

void AEarthPlayer::PossessedBy(AController* NewController)
{
	Super::PossessedBy(NewController);
	if (APlayerController* PC = Cast<APlayerController>(NewController)) { PC->SetInputMode(FInputModeGameOnly()); PC->SetShowMouseCursor(false); }
}

void AEarthPlayer::Tick(float Seconds)
{
	Super::Tick(Seconds);
	APlayerController* PC = Cast<APlayerController>(GetController());
	if (!PC) return;   // sitting in a vehicle
	const FEarthControls C = FEarthControls::Read(PC, Seconds);

	FRotator Look = PC->GetControlRotation();
	Look.Yaw += C.LookX;
	Look.Pitch = FMath::Clamp(FRotator::NormalizeAxis(Look.Pitch) + C.LookY, -75.f, 45.f);
	Look.Roll = 0;
	PC->SetControlRotation(Look);

	const FRotationMatrix Way(FRotator(0, Look.Yaw, 0));
	AddMovementInput(Way.GetUnitAxis(EAxis::X), C.Forward);
	AddMovementInput(Way.GetUnitAxis(EAxis::Y), C.Right);
	GetCharacterMovement()->MaxWalkSpeed = C.bRun ? RunSpeed : WalkSpeed;
	if (C.bJump && !bSwimming) Jump(); else StopJumping();

	if (C.bView)
	{
		bFirstPerson = !bFirstPerson;
		Arm->TargetArmLength = bFirstPerson ? 0.f : 330.f;
		Arm->SocketOffset = FVector(0, bFirstPerson ? 0 : 32, 0);
		Arm->SetRelativeLocation(FVector(0, 0, (bFirstPerson ? EyeHeight : 155.f) - HalfHeight));
		Arm->bEnableCameraLag = !bFirstPerson;
		if (USceneComponent* Root = Body.Find(TEXT("root"))) Root->SetVisibility(!bFirstPerson, true);
	}

	Swim(Seconds);
	Animate(Seconds);
	if ((Scan -= Seconds) < 0) { Scan = .2f; LookForRide(); }

	if (C.bBike)
	{
		const FVector Side = GetActorLocation() + GetActorRightVector() * 120.f - FVector(0, 0, HalfHeight);
		if (AEarthVehicle* V = AEarthVehicle::Make(GetWorld(), TEXT("bicycle"), Side, GetActorRotation().Yaw, .3f)) Ride(V);
	}
	else if (C.bUse && GetWorld()->GetTimeSeconds() > SteppedOut + .3f)
	{
		LookForRide();
		if (NearVehicle.IsValid()) Ride(NearVehicle.Get());
		else if (UInstancedStaticMeshComponent* Set = NearSet.Get())
		{
			// Lift the parked car out of the city and put a car that drives in its place.
			FTransform T;
			if (Set->GetInstanceTransform(NearIndex, T, true))
			{
				const int32 N = Set->NumCustomDataFloats, Spot = NearIndex * N;
				const float Paint = N > 0 && Set->PerInstanceSMCustomData.IsValidIndex(Spot) ? Set->PerInstanceSMCustomData[Spot] : 0.f;
				const FString Model = Set->GetStaticMesh()->GetName().RightChop(3);
				Set->RemoveInstance(NearIndex);
				if (AEarthVehicle* V = AEarthVehicle::Make(GetWorld(), Model, T.GetLocation(), T.Rotator().Yaw + 90.f, Paint)) Ride(V);
			}
		}
	}
}

void AEarthPlayer::LookForRide()
{
	static const TSet<FString> Cars = { TEXT("SM_sedan"), TEXT("SM_suv"), TEXT("SM_pickup"), TEXT("SM_hatchback") };
	NearVehicle = nullptr; NearSet = nullptr; NearIndex = INDEX_NONE; Prompt.Empty();
	const float Reach = FEarthControls::Demo() ? 6000.f : 320.f;
	TArray<FOverlapResult> Found;
	FCollisionObjectQueryParams Kinds;
	Kinds.AddObjectTypesToQuery(ECC_WorldStatic);
	Kinds.AddObjectTypesToQuery(ECC_Vehicle);
	GetWorld()->OverlapMultiByObjectType(Found, GetActorLocation(), FQuat::Identity, Kinds, FCollisionShape::MakeSphere(Reach), FCollisionQueryParams(SCENE_QUERY_STAT(EarthRide), false, this));
	float Best = MAX_flt;
	for (const FOverlapResult& O : Found)
	{
		if (AEarthVehicle* V = Cast<AEarthVehicle>(O.GetActor()))
		{
			const float D = FVector::DistSquared(V->GetActorLocation(), GetActorLocation());
			if (D < Best && !V->GetController()) { Best = D; NearVehicle = V; NearSet = nullptr; }
		}
		else if (UInstancedStaticMeshComponent* Set = Cast<UInstancedStaticMeshComponent>(O.GetComponent()))
		{
			FTransform T;
			if (!Set->GetStaticMesh() || !Cars.Contains(Set->GetStaticMesh()->GetName()) || !Set->GetInstanceTransform(O.ItemIndex, T, true)) continue;
			const float D = FVector::DistSquared(T.GetLocation(), GetActorLocation());
			if (D < Best) { Best = D; NearSet = Set; NearIndex = O.ItemIndex; NearVehicle = nullptr; }
		}
	}
	if (NearVehicle.IsValid()) Prompt = NearVehicle->bBike ? TEXT("E  Ride this bike") : TEXT("E  Get in");
	else if (NearSet.IsValid()) Prompt = TEXT("E  Borrow this car");
}

void AEarthPlayer::Ride(AEarthVehicle* Vehicle)
{
	AController* Who = GetController();
	if (!Who || !Vehicle) return;
	Prompt.Empty();
	GetCharacterMovement()->StopMovementImmediately();
	GetCharacterMovement()->DisableMovement();
	SetActorEnableCollision(false);
	SetActorHiddenInGame(true);
	Vehicle->Driver = this;
	Vehicle->Boarded = GetWorld()->GetTimeSeconds();
	Who->Possess(Vehicle);
}

void AEarthPlayer::StepOut(AEarthVehicle* From)
{
	AController* Who = From->GetController();
	const float Side = From->HalfWidth + 60.f;
	const FVector Base = From->GetActorLocation() + FVector(0, 0, HalfHeight + 15.f);
	SetActorEnableCollision(true);
	// Driver's side first, then the other side, then over the roof.
	const FRotator Face(0, From->GetActorRotation().Yaw, 0);
	if (!TeleportTo(Base - From->GetActorRightVector() * Side, Face) && !TeleportTo(Base + From->GetActorRightVector() * Side, Face))
		SetActorLocationAndRotation(Base + FVector(0, 0, 200), Face, false, nullptr, ETeleportType::TeleportPhysics);
	SetActorHiddenInGame(false);
	GetCharacterMovement()->SetMovementMode(MOVE_Falling);
	bSwimming = false;
	From->Driver = nullptr;
	SteppedOut = GetWorld()->GetTimeSeconds();
	if (Who) Who->Possess(this);
}

void AEarthPlayer::Swim(float Seconds)
{
	const AEarthCity* Town = City();
	if (!Town) return;
	const FVector P = GetActorLocation();
	const float Ground = Town->GroundAt(FVector2D(P)), Feet = P.Z - HalfHeight;
	if (Feet < Ground - 1000.f && Feet < Town->WaterLevel - 1000.f)   // fell out of the world
	{
		SetActorLocation(Town->Spawn + FVector(0, 0, 200), false, nullptr, ETeleportType::TeleportPhysics);
		GetCharacterMovement()->StopMovementImmediately();
		return;
	}
	const bool bDeep = Ground < Town->WaterLevel - 110.f && Feet < Town->WaterLevel - 60.f;
	if (bDeep != bSwimming)
	{
		bSwimming = bDeep;
		GetCharacterMovement()->SetMovementMode(bDeep ? MOVE_Flying : MOVE_Falling);
	}
	if (!bSwimming) return;
	GetCharacterMovement()->Velocity.Z = 0;
	const float Want = Town->WaterLevel - 138.f + HalfHeight + FMath::Sin(GetWorld()->GetTimeSeconds() * 1.4f) * 5.f;
	SetActorLocation(FVector(P.X, P.Y, FMath::FInterpTo(P.Z, Want, Seconds, 5.f)), true);
}

void AEarthPlayer::Animate(float Seconds)
{
	const float V = GetVelocity().Size2D() / 100.f;
	const float Want = V < .15f ? 0 : V < 2.4f ? V / 1.9f : 1.f + FMath::Min(1.f, (V - 2.f) / 4.f);
	Stride = FMath::FInterpTo(Stride, Want, Seconds, 9.f);
	Phase = FMath::Fmod(Phase + Seconds * (V > 3.f ? 11.f : V * 4.3f), 2.f * PI);
	const float Walk = FMath::Min(Stride, 1.f), Run = FMath::Clamp(Stride - 1.f, 0.f, 1.f);
	for (int32 I = 0; I < 2; ++I)
	{
		const float P = Phase + (I ? PI : 0.f), S = FMath::Sin(P);
		const TCHAR* Names[2][4] = { { TEXT("thigh_L"), TEXT("shin_L"), TEXT("upper_arm_L"), TEXT("forearm_L") }, { TEXT("thigh_R"), TEXT("shin_R"), TEXT("upper_arm_R"), TEXT("forearm_R") } };
		Body.Swing(Names[I][0], -S * (.42f * Walk + .32f * Run));
		Body.Swing(Names[I][1], FMath::Max(0.f, FMath::Sin(P - 1.1f)) * (.75f * Walk + .75f * Run) + .03f);
		Body.Swing(Names[I][2], S * (.36f * Walk + .45f * Run));
		Body.Swing(Names[I][3], -(.18f + .12f * Walk + 1.2f * Run));
	}
}
