#include "EarthImport.h"
#include "Dom/JsonObject.h"
#include "Engine/StaticMesh.h"
#include "Engine/Texture2D.h"
#include "Engine/Texture2DArray.h"
#include "Materials/MaterialInterface.h"
#include "Misc/FileHelper.h"
#include "Misc/PackageName.h"
#include "PhysicsEngine/BodySetup.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"
#include "StaticMeshAttributes.h"
#include "UObject/Package.h"
#include "UObject/SavePackage.h"

namespace
{
typedef TSharedPtr<FJsonObject> FObj;

/** Our exporters write plain little-endian buffers: floats, bytes and unsigned indices. */
struct FGlb
{
	TArray<uint8> Bytes;
	FObj Json;
	int64 Bin = 0;

	bool Load(const FString& File)
	{
		if (!FFileHelper::LoadFileToArray(Bytes, *File) || Bytes.Num() < 28 || FMemory::Memcmp(Bytes.GetData(), "glTF", 4) != 0) return false;
		uint32 Len; FMemory::Memcpy(&Len, Bytes.GetData() + 12, 4);
		if ((int64)Len + 28 > Bytes.Num()) return false;
		const FUTF8ToTCHAR Text((const ANSICHAR*)Bytes.GetData() + 20, Len);
		Bin = 28 + Len;
		return FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(FString(Text.Length(), Text.Get())), Json) && Json.IsValid();
	}
	const TArray<TSharedPtr<FJsonValue>>& List(const TCHAR* Key) const
	{
		static const TArray<TSharedPtr<FJsonValue>> None;
		const TArray<TSharedPtr<FJsonValue>>* L;
		return Json->TryGetArrayField(Key, L) ? *L : None;
	}
	/** Every value of an accessor as floats; whole-number colours become 0 to 1. */
	bool Read(int32 Accessor, int32& Width, TArray<float>& Out) const
	{
		const FObj A = List(TEXT("accessors"))[Accessor]->AsObject(), V = List(TEXT("bufferViews"))[A->GetIntegerField(TEXT("bufferView"))]->AsObject();
		const FString Type = A->GetStringField(TEXT("type"));
		Width = Type == TEXT("SCALAR") ? 1 : Type == TEXT("VEC2") ? 2 : Type == TEXT("VEC3") ? 3 : 4;
		const int32 Kind = A->GetIntegerField(TEXT("componentType")), Size = Kind == 5126 || Kind == 5125 ? 4 : Kind == 5123 ? 2 : 1, Count = A->GetIntegerField(TEXT("count"));
		int32 Stride = 0, Off = 0, Start = 0;
		V->TryGetNumberField(TEXT("byteStride"), Stride); V->TryGetNumberField(TEXT("byteOffset"), Off); A->TryGetNumberField(TEXT("byteOffset"), Start);
		if (!Stride) Stride = Size * Width;
		const int64 From = Bin + Off + Start;
		if (Count <= 0 || From + (int64)Stride * (Count - 1) + Size * Width > Bytes.Num()) return false;
		bool bNorm = false; A->TryGetBoolField(TEXT("normalized"), bNorm);
		Out.SetNumUninitialized(Count * Width);
		for (int32 I = 0; I < Count; ++I) for (int32 K = 0; K < Width; ++K)
		{
			const uint8* P = Bytes.GetData() + From + (int64)Stride * I + K * Size;
			float& F = Out[I * Width + K];
			if (Kind == 5126) FMemory::Memcpy(&F, P, 4);
			else if (Kind == 5125) { uint32 U; FMemory::Memcpy(&U, P, 4); F = U; }   // Exact up to 16 million, far more than any of our meshes has.
			else if (Kind == 5123) { uint16 U; FMemory::Memcpy(&U, P, 2); F = bNorm ? U / 65535.f : U; }
			else F = bNorm ? *P / 255.f : *P;
		}
		return true;
	}
};

FVector3f Turn(const float* P) { return FVector3f(P[0], P[2], P[1]); }

/** Collects triangles for one static mesh. */
struct FMaker
{
	FMeshDescription D;
	TMap<FString, FPolygonGroupID> Groups;
	TArray<FString> Order;
	int32 Tris = 0, Channels = 1;

	FMaker() { FStaticMeshAttributes(D).Register(); }

	bool Add(const FGlb& G, const FObj& Mesh, const FVector3f& Shift)
	{
		FStaticMeshAttributes A(D);
		for (const auto& PV : Mesh->GetArrayField(TEXT("primitives")))
		{
			const FObj P = PV->AsObject(), At = P->GetObjectField(TEXT("attributes"));
			TArray<float> Pos, Nrm, Col, Idx, Uv[3]; int32 W = 0, CW = 0, IW = 0; bool bUv[3] = { false, false, false };
			if (!G.Read(At->GetIntegerField(TEXT("POSITION")), W, Pos) || !G.Read(At->GetIntegerField(TEXT("NORMAL")), W, Nrm) || !G.Read(P->GetIntegerField(TEXT("indices")), IW, Idx)) return false;
			int32 N = 0;
			for (int32 C = 0; C < 3; ++C) if (At->TryGetNumberField(FString::Printf(TEXT("TEXCOORD_%d"), C), N)) { bUv[C] = G.Read(N, W, Uv[C]); Channels = FMath::Max(Channels, C + 1); }
			const bool bCol = At->TryGetNumberField(TEXT("COLOR_0"), N) && G.Read(N, CW, Col);
			A.GetVertexInstanceUVs().SetNumChannels(Channels);

			int32 Mat = -1; P->TryGetNumberField(TEXT("material"), Mat);
			const FString Slot = Mat < 0 ? TEXT("none") : G.List(TEXT("materials"))[Mat]->AsObject()->GetStringField(TEXT("name"));
			FPolygonGroupID* Known = Groups.Find(Slot);
			const FPolygonGroupID Group = Known ? *Known : Groups.Add(Slot, D.CreatePolygonGroup());
			if (!Known) { Order.Add(Slot); A.GetPolygonGroupMaterialSlotNames()[Group] = *Slot; }

			auto VPos = A.GetVertexPositions(); auto VN = A.GetVertexInstanceNormals(); auto VT = A.GetVertexInstanceTangents(); auto VS = A.GetVertexInstanceBinormalSigns(); auto VU = A.GetVertexInstanceUVs(); auto VC = A.GetVertexInstanceColors();
			TMap<FVector3f, FVertexID> Same;
			TArray<FVertexInstanceID> Inst;
			TArray<FVertexID> Vert;
			for (int32 I = 0; I < Pos.Num() / 3; ++I)
			{
				const FVector3f Q = (Turn(&Pos[I * 3]) + Shift) * 100.f, Nn = Turn(&Nrm[I * 3]).GetSafeNormal();
				const FVertexID* Old = Same.Find(Q);
				const FVertexID V = Old ? *Old : Same.Add(Q, D.CreateVertex());
				VPos[V] = Q;
				const FVertexInstanceID X = D.CreateVertexInstance(V);
				VN[X] = Nn;
				VT[X] = (FMath::Abs(Nn.Z) < .9f ? FVector3f(0, 0, 1) : FVector3f(0, 1, 0)).Cross(Nn).GetSafeNormal();
				VS[X] = 1.f;
				for (int32 C = 0; C < Channels; ++C) VU.Set(X, C, C < 3 && bUv[C] ? FVector2f(Uv[C][I * 2], Uv[C][I * 2 + 1]) : FVector2f::ZeroVector);
				// The mesh builder turns colours into sRGB, so undo that here: the shader gets the numbers that are in the file.
				const FLinearColor Lc = bCol ? FLinearColor::FromSRGBColor(FLinearColor(Col[I * CW], Col[I * CW + 1], Col[I * CW + 2]).ToFColor(false)) : FLinearColor::White;
				VC[X] = FVector4f(Lc.R, Lc.G, Lc.B, 1.f);
				Inst.Add(X); Vert.Add(V);
			}
			for (int32 T = 0; T + 2 < Idx.Num(); T += 3)
			{
				const int32 I0 = Idx[T], I1 = Idx[T + 1], I2 = Idx[T + 2];
				if (Vert[I0] == Vert[I1] || Vert[I1] == Vert[I2] || Vert[I0] == Vert[I2]) continue;
				D.CreateTriangle(Group, { Inst[I0], Inst[I1], Inst[I2] });
				++Tris;
			}
		}
		return true;
	}

	bool Save(const FString& Folder, const FString& Name, const FString& Materials, bool bNanite)
	{
		if (!Tris) return false;
		const FString Path = Folder / Name;
		UPackage* Package = CreatePackage(*Path);
		Package->FullyLoad();
		UStaticMesh* Mesh = FindObject<UStaticMesh>(Package, *Name);
		if (!Mesh) Mesh = NewObject<UStaticMesh>(Package, *Name, RF_Public | RF_Standalone);
		Mesh->SetNumSourceModels(1);
		FMeshBuildSettings& B = Mesh->GetSourceModel(0).BuildSettings;
		B.bRecomputeNormals = false; B.bRecomputeTangents = false; B.bGenerateLightmapUVs = false; B.bRemoveDegenerates = false;
		B.bUseFullPrecisionUVs = Channels > 1;   // Walls keep metres in their UVs.
		FMeshNaniteSettings Nanite = Mesh->GetNaniteSettings();
		Nanite.bEnabled = bNanite;
		const bool bTree = Name.StartsWith(TEXT("SM_tree_"));
		if (bTree) Nanite.ShapePreservation = ENaniteShapePreservation::PreserveArea;   // Twigs grow thicker with distance; otherwise the crown fades away.
		// Feet and wheels stand on the fallback mesh. Left to itself the engine thins it out, and cars sink up to a metre into the street that is drawn.
		if (Name.EndsWith(TEXT("_terrain")) || Name.EndsWith(TEXT("_decks")) || Name.EndsWith(TEXT("_bank")))
		{
			Nanite.GenerateFallback = ENaniteGenerateFallback::Enabled;
			Nanite.FallbackTarget = ENaniteFallbackTarget::RelativeError;
			Nanite.FallbackRelativeError = 0.f;
		}
		Mesh->SetNaniteSettings(Nanite);
		Mesh->GetStaticMaterials().Reset();
		for (const FString& Slot : Order)
		{
			const FString M = Materials + Slot, Asset = FPackageName::GetShortName(M);
			UMaterialInterface* Mat = LoadObject<UMaterialInterface>(nullptr, *(M + TEXT(".") + Asset));
			if (!Mat) UE_LOG(LogTemp, Warning, TEXT("EARTHLOG no material %s for %s"), *M, *Name);
			Mesh->GetStaticMaterials().Add(FStaticMaterial(Mat, *Slot, *Slot));
		}
		Mesh->CreateMeshDescription(0, MoveTemp(D));
		Mesh->CommitMeshDescription(0);
		Mesh->CreateBodySetup();
		Mesh->GetBodySetup()->CollisionTraceFlag = CTF_UseComplexAsSimple;
		if (Name.EndsWith(TEXT("_far")) || Name.EndsWith(TEXT("_leaves")))   // Nobody gets there: no collision, no ray tracing.
		{
			Mesh->GetBodySetup()->CollisionTraceFlag = CTF_UseSimpleAsComplex;
			Mesh->bSupportRayTracing = false;
		}
		if (bTree)   // Bump into the trunk only.
		{
			UBodySetup* Body = Mesh->GetBodySetup();
			Body->CollisionTraceFlag = CTF_UseSimpleAsComplex;
			Body->AggGeom.EmptyElements();
			FKSphylElem Trunk(22.f, 400.f);
			Trunk.Center = FVector(0, 0, 200);
			Body->AggGeom.SphylElems.Add(Trunk);
		}
		Mesh->Build(true);
		Package->MarkPackageDirty();
		FSavePackageArgs Args;
		Args.TopLevelFlags = RF_Public | RF_Standalone;
		return UPackage::SavePackage(Package, Mesh, *FPackageName::LongPackageNameToFilename(Path, FPackageName::GetAssetPackageExtension()), Args);
	}
};
}

FString UEarthImport::ImportGlb(const FString& File, const FString& Folder, const FString& Asset, const FString& Materials, bool bParts, bool bNanite)
{
	FGlb G;
	if (!G.Load(File)) return FString();
	const auto& Nodes = G.List(TEXT("nodes")); const auto& Meshes = G.List(TEXT("meshes"));

	// Our files only ever move a part, they never turn or scale it.
	TArray<FVector3f> At; At.Init(FVector3f::ZeroVector, Nodes.Num());
	TArray<int32> Parent; Parent.Init(-1, Nodes.Num());
	for (int32 I = 0; I < Nodes.Num(); ++I)
	{
		const FObj N = Nodes[I]->AsObject(); const TArray<TSharedPtr<FJsonValue>>* L;
		if (N->HasField(TEXT("rotation")) || N->HasField(TEXT("scale")) || N->HasField(TEXT("matrix"))) UE_LOG(LogTemp, Warning, TEXT("EARTHLOG %s: a part is turned or scaled, which is ignored"), *File);
		if (N->TryGetArrayField(TEXT("translation"), L)) { const float T[3] = { (float)(*L)[0]->AsNumber(), (float)(*L)[1]->AsNumber(), (float)(*L)[2]->AsNumber() }; At[I] = Turn(T); }
		if (N->TryGetArrayField(TEXT("children"), L)) for (const auto& C : *L) Parent[(int32)C->AsNumber()] = I;
	}
	FMaker All; FString Out;
	for (int32 I = 0; I < Nodes.Num(); ++I)
	{
		const FObj N = Nodes[I]->AsObject(); int32 M = -1;
		if (!N->TryGetNumberField(TEXT("mesh"), M)) continue;
		FVector3f Where = FVector3f::ZeroVector;
		for (int32 K = I; K >= 0; K = Parent[K]) Where += At[K];
		const FString Name = N->GetStringField(TEXT("name"));
		if (bParts)
		{
			FMaker One;
			if (!One.Add(G, Meshes[M]->AsObject(), FVector3f::ZeroVector) || !One.Save(Folder, Asset + TEXT("_") + Name, Materials, bNanite)) return FString();
		}
		else if (!All.Add(G, Meshes[M]->AsObject(), Where)) return FString();
		Out += FString::Printf(TEXT("%s\"%s\":[%.2f,%.2f,%.2f]"), Out.IsEmpty() ? TEXT("") : TEXT(","), *Name, Where.X * 100, Where.Y * 100, Where.Z * 100);
	}
	if (!bParts && !All.Save(Folder, Asset, Materials, bNanite)) return FString();
	return TEXT("{") + Out + TEXT("}");
}

bool UEarthImport::FillStack(UTexture2DArray* Stack, const TArray<UTexture2D*>& Pictures)
{
	if (!Stack || !Pictures.Num() || Pictures.Contains(nullptr)) return false;
	Stack->SourceTextures.Reset();
	for (UTexture2D* T : Pictures) Stack->SourceTextures.Add(T);
	const bool bOk = Stack->UpdateSourceFromSourceTextures(true);
	Stack->SourceTextures.Reset();   // Without an edit event, which would empty the stack.
	Stack->SRGB = false;
	Stack->CompressionSettings = TC_BC7;
	Stack->MipGenSettings = TMGS_FromTextureGroup;
	Stack->AddressX = Stack->AddressY = TA_Wrap;
	Stack->UpdateResource();
	Stack->MarkPackageDirty();
	return bOk && Stack->Source.GetNumSlices() == Pictures.Num();
}
