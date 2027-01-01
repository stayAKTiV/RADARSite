import assert from "node:assert/strict";
import { foundryProducts } from "../src/lib/foundry-catalog";
import {
  foundryReleaseRegistry,
  foundryReleaseRecordFromAndroidManifest,
  getFoundryRelease,
  getVerifiedFoundryRelease,
  isAllowedFoundryArtifactUrl,
  validateFoundryReleaseRecord,
  verifyFoundryAndroidManifest,
  verifyFoundryArtifactChecksum,
  type FoundryAndroidBuildManifest,
  type FoundryReleaseRecord,
} from "../src/lib/foundry-release-registry";

assert.deepEqual(foundryReleaseRegistry.map((record) => record.application), foundryProducts.map((product) => product.slug));
assert.ok(foundryReleaseRegistry.every((record) => record.verificationStatus === "NOT_PUBLISHED"));
assert.ok(foundryReleaseRegistry.every((record) => record.artifacts.length === 0));
assert.equal(getVerifiedFoundryRelease("remradar"), undefined);
assert.equal(getFoundryRelease("unknown"), undefined);
assert.equal(isAllowedFoundryArtifactUrl(
  "stayAKTiV/RADARSite",
  "https://github.com/stayAKTiV/RADARSite/releases/download/v1.0.0/radarsite.apk",
), true);
assert.equal(isAllowedFoundryArtifactUrl(
  "stayAKTiV/RADARSite",
  "https://github.com/stayAKTiV/RADARSite/actions/runs/123/artifacts/456",
), false);
assert.equal(isAllowedFoundryArtifactUrl(
  "stayAKTiV/RADARSite",
  "https://evil.example/stayAKTiV/RADARSite/releases/download/v1.0.0/radarsite.apk",
), false);
assert.equal(isAllowedFoundryArtifactUrl(
  "stayAKTiV/RADARSite",
  "http://github.com/stayAKTiV/RADARSite/releases/download/v1.0.0/radarsite.apk",
), false);

const validRecord: FoundryReleaseRecord = {
  application: "remradar",
  repository: "stayAKTiV/RADARSite",
  version: "1.0.0",
  buildDate: "2027-01-01T00:00:00.000Z",
  sourceCommit: "0123456789abcdef0123456789abcdef01234567",
  releaseNotes: "Contract fixture only; not a published release.",
  verificationStatus: "VERIFIED",
  artifacts: [{
    platform: "Android TV",
    deviceMatrix: ["Android TV 14"],
    url: "https://github.com/stayAKTiV/RADARSite/releases/download/v1.0.0/radarsite-tv.apk",
    sha256: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  }],
  releaseUrl: "https://github.com/stayAKTiV/RADARSite/releases/tag/v1.0.0",
  verifiedAt: "2027-01-01T00:00:00.000Z",
};
assert.deepEqual(validateFoundryReleaseRecord(validRecord), []);
assert.ok(validateFoundryReleaseRecord({ ...validRecord, sourceCommit: "123" }).some((error) => error.includes("sourceCommit")));
assert.ok(validateFoundryReleaseRecord({ ...validRecord, artifacts: [{ ...validRecord.artifacts[0]!, sha256: "not-a-checksum" }] }).some((error) => error.includes("SHA-256")));
assert.ok(validateFoundryReleaseRecord({ ...validRecord, artifacts: [{ ...validRecord.artifacts[0]!, url: "https://github.com/stayAKTiV/RADARSite/actions/runs/123/artifacts/456" }] }).some((error) => error.includes("allowed")));
assert.ok(validateFoundryReleaseRecord({ ...validRecord, artifacts: [{ ...validRecord.artifacts[0]!, deviceMatrix: [] }] }).some((error) => error.includes("device matrix")));
assert.ok(validateFoundryReleaseRecord({ ...validRecord, verificationStatus: "NOT_PUBLISHED" }).some((error) => error.includes("unpublished")));

const abcSha256 = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
assert.equal(await verifyFoundryArtifactChecksum(new TextEncoder().encode("abc"), abcSha256), true);
assert.equal(await verifyFoundryArtifactChecksum(new TextEncoder().encode("abd"), abcSha256), false);
assert.equal(await verifyFoundryArtifactChecksum(new TextEncoder().encode("abc"), "invalid"), false);

const androidManifest: FoundryAndroidBuildManifest = {
  builtAt: "2027-01-01T00:00:00.000Z",
  gitSha: "0123456789abcdef0123456789abcdef01234567",
  gitBranch: "main",
  dirtyFiles: 0,
  minSdk: 24,
  targetSdk: 36,
  compileSdk: 36,
  flavours: ["mobile", "tv"],
  apks: [
    { file: "radarsite-mobile-release.apk", bytes: 3, sha256: abcSha256 },
    { file: "radarsite-tv-release.apk", bytes: 3, sha256: abcSha256 },
  ],
  bundles: [{ file: "radarsite-mobile-release.aab", bytes: 3, sha256: abcSha256 }],
};
const draftRecord = foundryReleaseRecordFromAndroidManifest("remradar", androidManifest, {
  version: "1.0.0",
  releaseTag: "v1.0.0",
  releaseNotes: "Contract fixture only; not a published release.",
});
assert.equal(draftRecord.verificationStatus, "DRAFT");
assert.deepEqual(draftRecord.artifacts.map((artifact) => artifact.platform), ["Android phone", "Android TV"]);
assert.deepEqual(validateFoundryReleaseRecord(draftRecord), []);
assert.throws(() => foundryReleaseRecordFromAndroidManifest("remradar", { ...androidManifest, dirtyFiles: 1 }, {
  version: "1.0.0",
  releaseTag: "v1.0.0",
  releaseNotes: "Dirty tree fixture.",
}), /clean source tree/);
const androidFiles = new Map<string, Uint8Array>([
  ["radarsite-mobile-release.apk", new TextEncoder().encode("abc")],
  ["radarsite-tv-release.apk", new TextEncoder().encode("abc")],
  ["radarsite-mobile-release.aab", new TextEncoder().encode("abc")],
]);
assert.equal(await verifyFoundryAndroidManifest(androidManifest, androidFiles), true);
assert.equal(await verifyFoundryAndroidManifest(androidManifest, new Map(androidFiles).set("radarsite-tv-release.apk", new TextEncoder().encode("tampered"))), false);
assert.equal(await verifyFoundryAndroidManifest({ ...androidManifest, apks: [{ ...androidManifest.apks[0]!, bytes: 4 }] }, androidFiles), false);
assert.equal(await verifyFoundryAndroidManifest({ ...androidManifest, apks: [{ ...androidManifest.apks[0]!, file: "../outside.apk" }] }, androidFiles), false);

console.log("REM Foundry release registry contract passed: provenance, URL allowlisting, device matrices, Android manifest verification, and checksum verification.");
