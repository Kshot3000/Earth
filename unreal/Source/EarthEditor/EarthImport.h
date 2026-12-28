#pragma once
#include "Kismet/BlueprintFunctionLibrary.h"
#include "EarthImport.generated.h"

/** Used by Tools/make_assets.py: turns our own .glb files into static meshes. Unreal's importer would rename the parts and move the pivots. */
UCLASS()
class UEarthImport : public UBlueprintFunctionLibrary
{
	GENERATED_BODY()
public:
	/**
	 * glTF (x, y, z) in metres becomes (x, z, y) in centimetres. Materials are looked up as <Materials>/<Prefix><name>.
	 * bParts makes <Asset>_<node> for every node, pivot at its origin; otherwise everything becomes the one mesh <Asset>.
	 * Returns a JSON object with each node's place in centimetres, or an empty text when the file is no good.
	 */
	UFUNCTION(BlueprintCallable, Category = "Earth")
	static FString ImportGlb(const FString& File, const FString& Folder, const FString& Asset, const FString& Materials, bool bParts, bool bNanite);

	/** Puts pictures of one size on top of each other, so that a material can pick one by number. */
	UFUNCTION(BlueprintCallable, Category = "Earth")
	static bool FillStack(class UTexture2DArray* Stack, const TArray<class UTexture2D*>& Pictures);
};
