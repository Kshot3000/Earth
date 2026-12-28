#include "Misc/Paths.h"
#include "Modules/ModuleManager.h"
#include "ShaderCore.h"

/** Lets materials include "/Earth/Earth.ush". A module of its own, because this has to happen before the engine is up. */
class FEarthShaders : public IModuleInterface
{
	virtual void StartupModule() override
	{
		const FString Folder = FPaths::ConvertRelativePathToFull(FPaths::ProjectDir() / TEXT("Shaders"));
		if (FPaths::DirectoryExists(Folder)) AddShaderSourceDirectoryMapping(TEXT("/Earth"), Folder);   // A packaged game has no sources.
	}
};
IMPLEMENT_MODULE(FEarthShaders, EarthShaders);
