import { readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  foundryReleaseRecordFromAndroidManifest,
  verifyFoundryAndroidManifest,
  type FoundryAndroidBuildManifest,
} from "../src/lib/foundry-release-registry";

const [manifestPath, artifactDirectory, version, releaseTag] = process.argv.slice(2);
if (!manifestPath || !artifactDirectory || !version || !releaseTag) {
  console.error("Usage: tsx scripts/verify-foundry-android-release.ts <build-manifest.json> <artifact-directory> <version> <release-tag>");
  process.exit(1);
}

const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as FoundryAndroidBuildManifest;
const artifacts = [...manifest.apks, ...(manifest.bundles ?? [])];
const files = new Map<string, Uint8Array>();
for (const artifact of artifacts) {
  files.set(artifact.file, new Uint8Array(await readFile(join(artifactDirectory, artifact.file))));
}
if (!await verifyFoundryAndroidManifest(manifest, files)) {
  console.error("Android artifact verification failed: source provenance or SHA-256 checksum mismatch.");
  process.exit(1);
}
const record = foundryReleaseRecordFromAndroidManifest("remradar", manifest, {
  version,
  releaseTag,
  releaseNotes: `Local artifact verification passed for ${version} at source ${manifest.gitSha}. Release publication remains a separate founder action.`,
});
console.log(JSON.stringify({ localArtifactVerification: "PASSED", publicationStatus: "DRAFT_NOT_PUBLISHED", record }, null, 2));
