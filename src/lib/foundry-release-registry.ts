export const foundryReleaseRepositories = {
  remradar: "stayAKTiV/RADARSite",
  radarme: "stayAKTiV/RADARMe",
  recode: "remRADAR/reCODE",
  ipman: "remRADAR/iPMan",
} as const;

export type FoundryApplicationSlug = keyof typeof foundryReleaseRepositories;
export type FoundryReleaseVerificationStatus = "NOT_PUBLISHED" | "DRAFT" | "VERIFIED" | "REVOKED";
export type FoundryReleasePlatform = "Android phone" | "Android TV" | "Web" | "PWA";

export type FoundryReleaseArtifact = {
  platform: FoundryReleasePlatform;
  deviceMatrix: string[];
  url: string;
  sha256: string;
};

export type FoundryReleaseRecord = {
  application: FoundryApplicationSlug;
  repository: string;
  version: string | null;
  buildDate: string | null;
  sourceCommit: string | null;
  releaseNotes: string;
  verificationStatus: FoundryReleaseVerificationStatus;
  artifacts: FoundryReleaseArtifact[];
  releaseUrl?: string;
  verifiedAt?: string;
  notes?: string;
};

const sourceCommitPattern = /^[0-9a-f]{40}$/;
const sha256Pattern = /^[0-9a-f]{64}$/;
const repositoryPattern = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

function unpublishedRelease(application: FoundryApplicationSlug, notes: string): FoundryReleaseRecord {
  return {
    application,
    repository: foundryReleaseRepositories[application],
    version: null,
    buildDate: null,
    sourceCommit: null,
    releaseNotes: notes,
    verificationStatus: "NOT_PUBLISHED",
    artifacts: [],
    notes,
  };
}

export const foundryReleaseRegistry: FoundryReleaseRecord[] = [
  unpublishedRelease(
    "remradar",
    "The remRADAR web experience is live at https://remradar.com. No signed Android release has been published; temporary GitHub Actions debug artifacts are not distribution artifacts.",
  ),
  unpublishedRelease(
    "radarme",
    "No verified GitHub release package is published. The repository remains a prototype until authentication, backend services, and release validation are complete.",
  ),
  unpublishedRelease(
    "recode",
    "No verified GitHub release package is published. Native Android compilation and physical-device validation remain unverified.",
  ),
  unpublishedRelease(
    "ipman",
    "No verified GitHub release package is published. Android TV artifacts must come from an authorized release pipeline with provenance and checksums.",
  ),
];

export function getFoundryRelease(slug: string): FoundryReleaseRecord | undefined {
  return foundryReleaseRegistry.find((record) => record.application === slug);
}

export function isAllowedFoundryArtifactUrl(repository: string, value: string): boolean {
  if (!repositoryPattern.test(repository)) return false;
  try {
    const url = new URL(value);
    const prefix = `/${repository}/releases/download/`;
    return url.protocol === "https:"
      && url.hostname === "github.com"
      && !url.username
      && !url.password
      && !url.port
      && !url.search
      && !url.hash
      && url.pathname.startsWith(prefix)
      && url.pathname.length > prefix.length;
  } catch {
    return false;
  }
}

export function isAllowedFoundryReleasePageUrl(repository: string, value: string): boolean {
  if (!repositoryPattern.test(repository)) return false;
  try {
    const url = new URL(value);
    const prefix = `/${repository}/releases/`;
    return url.protocol === "https:"
      && url.hostname === "github.com"
      && !url.username
      && !url.password
      && !url.port
      && !url.search
      && !url.hash
      && url.pathname.startsWith(prefix)
      && url.pathname.length > prefix.length;
  } catch {
    return false;
  }
}

export function validateFoundryReleaseRecord(record: FoundryReleaseRecord): string[] {
  const errors: string[] = [];
  if (record.repository !== foundryReleaseRepositories[record.application]) {
    errors.push("repository does not match the application registry");
  }
  if (record.verificationStatus === "NOT_PUBLISHED") {
    if (record.artifacts.length > 0) errors.push("unpublished records cannot contain artifacts");
    if (record.releaseUrl) errors.push("unpublished records cannot contain a release URL");
    return errors;
  }
  if (record.verificationStatus === "REVOKED") return errors;
  if (!record.version?.trim()) errors.push("version is required");
  if (!record.buildDate || Number.isNaN(Date.parse(record.buildDate))) errors.push("buildDate must be an ISO-compatible date");
  if (!record.sourceCommit || !sourceCommitPattern.test(record.sourceCommit)) errors.push("sourceCommit must be a full lowercase Git SHA");
  if (!record.releaseNotes.trim()) errors.push("releaseNotes are required");
  if (record.artifacts.length === 0) errors.push("at least one artifact is required");
  if (record.verificationStatus === "VERIFIED" && (!record.verifiedAt || Number.isNaN(Date.parse(record.verifiedAt)))) {
    errors.push("verifiedAt must be an ISO-compatible date");
  }
  if (record.releaseUrl && !isAllowedFoundryReleasePageUrl(record.repository, record.releaseUrl)) {
    errors.push("releaseUrl must be an HTTPS GitHub release page for the registered repository");
  }
  for (const artifact of record.artifacts) {
    if (!artifact.deviceMatrix.length || artifact.deviceMatrix.some((device) => !device.trim())) {
      errors.push(`artifact ${artifact.url} must declare a device matrix`);
    }
    if (!sha256Pattern.test(artifact.sha256)) errors.push(`artifact ${artifact.url} must contain a lowercase SHA-256 checksum`);
    if (!isAllowedFoundryArtifactUrl(record.repository, artifact.url)) {
      errors.push(`artifact ${artifact.url} is not an allowed GitHub release download URL`);
    }
  }
  return errors;
}

export function getVerifiedFoundryRelease(slug: string): FoundryReleaseRecord | undefined {
  const record = getFoundryRelease(slug);
  if (!record || record.verificationStatus !== "VERIFIED") return undefined;
  return validateFoundryReleaseRecord(record).length === 0 ? record : undefined;
}

export async function verifyFoundryArtifactChecksum(data: Uint8Array, expectedSha256: string): Promise<boolean> {
  if (!sha256Pattern.test(expectedSha256)) return false;
  const bytes = new Uint8Array(data.byteLength);
  bytes.set(data);
  const digest = await crypto.subtle.digest("SHA-256", bytes.buffer);
  const actual = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return actual === expectedSha256;
}

export type FoundryAndroidManifestArtifact = {
  file: string;
  bytes: number;
  sha256: string;
};

export type FoundryAndroidBuildManifest = {
  builtAt: string;
  gitSha: string;
  gitBranch: string;
  dirtyFiles: number;
  minSdk: number;
  targetSdk: number;
  compileSdk: number;
  flavours: string[];
  apks: FoundryAndroidManifestArtifact[];
  bundles?: FoundryAndroidManifestArtifact[];
};

function androidPlatformForFile(file: string): FoundryReleasePlatform {
  if (file.includes("-tv-")) return "Android TV";
  if (file.includes("-mobile-")) return "Android phone";
  throw new Error(`cannot determine platform for ${file}`);
}

export function foundryReleaseRecordFromAndroidManifest(
  application: FoundryApplicationSlug,
  manifest: FoundryAndroidBuildManifest,
  options: { version: string; releaseTag: string; releaseNotes: string; releaseUrl?: string },
): FoundryReleaseRecord {
  if (manifest.dirtyFiles !== 0) throw new Error("release manifest must come from a clean source tree");
  if (!sourceCommitPattern.test(manifest.gitSha)) throw new Error("release manifest must contain a full lowercase Git SHA");
  if (Number.isNaN(Date.parse(manifest.builtAt))) throw new Error("release manifest build date is invalid");
  if (!options.version.trim() || !options.releaseTag.trim() || !options.releaseNotes.trim()) throw new Error("version, release tag, and release notes are required");
  const files = [...manifest.apks, ...(manifest.bundles ?? [])];
  if (files.length === 0 || new Set(files.map((artifact) => artifact.file)).size !== files.length) throw new Error("release manifest must contain unique artifacts");
  for (const artifact of files) {
    if (!/^[A-Za-z0-9._-]+$/.test(artifact.file) || !Number.isFinite(artifact.bytes) || artifact.bytes < 0 || !sha256Pattern.test(artifact.sha256)) {
      throw new Error(`invalid Android manifest artifact: ${artifact.file}`);
    }
  }
  const repository = foundryReleaseRepositories[application];
  const tag = encodeURIComponent(options.releaseTag);
  const artifacts = manifest.apks.map((artifact): FoundryReleaseArtifact => {
    const platform = androidPlatformForFile(artifact.file);
    return {
      platform,
      deviceMatrix: [platform],
      url: `https://github.com/${repository}/releases/download/${tag}/${encodeURIComponent(artifact.file)}`,
      sha256: artifact.sha256,
    };
  });
  const record: FoundryReleaseRecord = {
    application,
    repository,
    version: options.version,
    buildDate: manifest.builtAt,
    sourceCommit: manifest.gitSha,
    releaseNotes: options.releaseNotes,
    verificationStatus: "DRAFT",
    artifacts,
    releaseUrl: options.releaseUrl ?? `https://github.com/${repository}/releases/tag/${tag}`,
  };
  const errors = validateFoundryReleaseRecord(record);
  if (errors.length) throw new Error(errors.join("; "));
  return record;
}

export async function verifyFoundryAndroidManifest(
  manifest: FoundryAndroidBuildManifest,
  files: ReadonlyMap<string, Uint8Array>,
): Promise<boolean> {
  if (manifest.dirtyFiles !== 0 || !sourceCommitPattern.test(manifest.gitSha) || Number.isNaN(Date.parse(manifest.builtAt))) return false;
  const artifacts = [...manifest.apks, ...(manifest.bundles ?? [])];
  if (artifacts.length === 0 || new Set(artifacts.map((artifact) => artifact.file)).size !== artifacts.length) return false;
  for (const artifact of artifacts) {
    if (!/^[A-Za-z0-9._-]+$/.test(artifact.file) || !Number.isFinite(artifact.bytes) || artifact.bytes < 0) return false;
    const data = files.get(artifact.file);
    if (!data || data.byteLength !== artifact.bytes || !await verifyFoundryArtifactChecksum(data, artifact.sha256)) return false;
  }
  return true;
}
