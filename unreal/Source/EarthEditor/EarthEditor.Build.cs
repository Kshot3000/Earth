using UnrealBuildTool;

public class EarthEditor : ModuleRules
{
	public EarthEditor(ReadOnlyTargetRules Target) : base(Target)
	{
		PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
		PublicIncludePaths.Add(ModuleDirectory);
		PrivateDependencyModuleNames.AddRange(new string[] { "Core", "CoreUObject", "Engine", "UnrealEd", "Json", "MeshDescription", "StaticMeshDescription", "PhysicsCore" });
	}
}
