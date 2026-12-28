using UnrealBuildTool;

public class EarthEditorTarget : TargetRules
{
	public EarthEditorTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Editor;
		DefaultBuildSettings = BuildSettingsVersion.V8;
		IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_9;
		ExtraModuleNames.AddRange(new string[] { "Earth", "EarthShaders" });
		ExtraModuleNames.Add("EarthEditor");
	}
}
