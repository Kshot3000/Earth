#pragma once
#include "GameFramework/Actor.h"
#include "EarthPrecipitation.generated.h"

/** Rain and snow that fall round the camera, and stop under a roof. */
UCLASS()
class EARTH_API AEarthPrecipitation : public AActor
{
	GENERATED_BODY()
public:
	AEarthPrecipitation();
	virtual void Tick(float Seconds) override;
private:
	void Fill(bool bSnow, const FVector& Fall);
	UPROPERTY() TArray<TObjectPtr<class UInstancedStaticMeshComponent>> Sheets;   // three thirds: light weather shows one, heavy all
	UPROPERTY() TObjectPtr<class UMaterialInstanceDynamic> Look;
	FVector Falls = FVector::ZeroVector;
	float Clock = 0, Scan = 0;
	int32 Shown = 0;
	bool bWasSnow = false, bRoof = false;
};
