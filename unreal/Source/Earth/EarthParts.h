#pragma once
#include "CoreMinimal.h"

class AActor;
class USceneComponent;

/** A car or a person built from its separate parts. Parts face +Y; the holder turns them to face the actor's +X. */
struct EARTH_API FEarthParts
{
	FVector Size = FVector(180, 450, 150);   // across, along, up
	TMap<FString, USceneComponent*> Nodes;   // owned by the actor
	bool bFine = true;                       // false: far away, drawn in one piece

	/** Makes the parts of `Model` under `Parent`. Paint, 0 to 1, goes to custom primitive data 0. */
	static FEarthParts Build(AActor* Owner, USceneComponent* Parent, const FString& Model, float Paint = 0);
	/** Loads the parts of `Model` ahead of time. They stay in memory for as long as Keep does. */
	static void Load(const FString& Model, TArray<TObjectPtr<UObject>>& Keep);
	/** Is there a model with this name? */
	static bool Exists(const FString& Model);
	USceneComponent* Find(const TCHAR* Name) const { USceneComponent* const* C = Nodes.Find(Name); return C ? *C : nullptr; }
	/** Swing about the model's left-right axis. Positive moves what hangs below the pivot backwards, and rolls a wheel forwards. */
	void Swing(const TCHAR* Name, float Radians) const;
	/** Poses a person. Phase runs from 0 to two pi per two steps; Stride is 0 standing, 1 walking, 2 running. */
	void Walk(float Phase, float Stride, bool bWave = false) const;
	/** Poses an animal on four legs. Phase runs to two pi per stride, Reach is how far a leg swings in radians. bBound: front and back legs in pairs, as in a gallop or a hop. */
	void Trot(float Phase, float Reach, bool bBound) const;
	/** Lifts both wings by so many radians. */
	void Flap(float Lift) const;
	/** Shows or hides one part. */
	void Show(const TCHAR* Name, bool bShow) const;
	/** Beyond Limit metres the parts make way for one mesh in one piece. Ten moving parts for each person cost far more than one. */
	void Seen(float Metres, float Limit);
	bool Has(const TCHAR* Name) const { return Nodes.Contains(Name); }

private:
	class UStaticMeshComponent* Whole = nullptr;
	FString Kind;
	float Colour = 0;
};
