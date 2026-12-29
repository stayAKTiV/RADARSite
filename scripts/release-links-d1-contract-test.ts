/**
 * D1 contract test for release links.
 *
 * The Worker runs with DATABASE_PROVIDER=d1 and no DATABASE_URL; the admin
 * "save panel" path must not hit `databaseSql()` (which throws under d1).
 * This test swaps in a minimal in-memory D1 binding and drives the same
 * upsert/list/get functions the API route calls.
 */
import assert from "node:assert/strict";

type Row = Record<string, unknown>;
const tables: Record<string, { columns: string[]; unique: string[]; rows: Row[] }> = {};

function makeStatement(sql: string) {
  const params: unknown[] = [];
  const stmt = {
    bind(...values: unknown[]) { params.push(...values); return stmt; },
    async first<T>() { const rows = (await stmt.all<T>()).results || []; return rows[0] ?? null; },
    async all<T>() { return { results: execute(sql, params) as T[], success: true }; },
    async run() { execute(sql, params); return { success: true }; },
  };
  return stmt;
}

function execute(sql: string, params: unknown[]): Row[] {
  const text = sql.trim().toUpperCase();
  if (text.startsWith("CREATE TABLE")) {
    const created = /CREATE TABLE(?:\s+IF NOT EXISTS)?\s+([A-Z_]+)/i.exec(sql)?.[1]?.toLowerCase();
    if (!created) return [];
    if (!tables[created]) {
      const cols = [...sql.matchAll(/^\s*([a-z_]+)\s+(?:TEXT|INTEGER|REAL|BLOB|BOOLEAN)/gim)].map((m) => m[1].toLowerCase());
      tables[created] = { columns: cols, unique: [], rows: [] };
    }
    return [];
  }
  const tableName = /(?:INTO|FROM|UPDATE)\s+([A-Z_]+)/.exec(text)?.[1]?.toLowerCase();
  if (!tableName) return [];
  const table = tables[tableName];
  if (!table) throw new Error(`no such table: ${tableName}`);
  if (text.startsWith("SELECT")) {
    const where = /WHERE\s+(.+?)(?:\s+ORDER BY|\s+LIMIT|$)/i.exec(sql)?.[1];
    let rows = table.rows;
    if (where) {
      const clauses = where.split(/\s+AND\s+/i);
      rows = rows.filter((row) => clauses.every((clause) => {
        const [col, rawValue] = clause.split(/\s*=\s*/);
        const value = rawValue?.trim().startsWith("?")
          ? params.shift()
          : rawValue?.trim().replace(/^'|'$/g, "");
        return String(row[col.replace(/["`]/g, "").trim()]) === String(value);
      }));
    }
    const selectList = /SELECT\s+(.+?)\s+FROM/i.exec(sql)?.[1] || "";
    const aliases = selectList.split(",").map((part) => {
      const match = /^\s*([a-z_]+)\s+AS\s+"?([a-zA-Z_]+)"?\s*$/i.exec(part);
      return match ? { source: match[1].toLowerCase(), alias: match[2] } : null;
    }).filter(Boolean) as { source: string; alias: string }[];
    if (aliases.length) {
      return rows.map((row) => {
        const mapped: Row = { ...row };
        for (const { source, alias } of aliases) mapped[alias] = row[source];
        return mapped;
      });
    }
    return rows;
  }
  if (text.startsWith("INSERT")) {
    const cols = /\(([^)]+)\)/.exec(sql)?.[1]?.split(",").map((c) => c.replace(/[`"]/g, "").trim().toLowerCase()) || [];
    const row: Row = {};
    cols.forEach((col, index) => { row[col] = params[index] ?? null; });
    const existingIndex = table.rows.findIndex((candidate) => candidate.slug && candidate.slug === row.slug);
    if (existingIndex >= 0) table.rows[existingIndex] = row; else table.rows.push(row);
    return [];
  }
  if (text.startsWith("UPDATE")) {
    const setPart = /SET\s+(.+?)\s+WHERE/i.exec(sql)?.[1] || "";
    const sets = setPart.split(",").map((s) => s.trim().split(/\s*=\s*/)[0]);
    const idValue = params[params.length - 1];
    const row = table.rows.find((candidate) => String(candidate.id) === String(idValue));
    if (row) sets.forEach((col, index) => { row[col.replace(/["`]/g, "")] = params[index]; });
    return [];
  }
  return [];
}

const fakeEnv = { env: { RADAR_DB: { prepare: (sql: string) => makeStatement(sql) } } };
const originalProvider = process.env.DATABASE_PROVIDER;
const originalDatabaseUrl = process.env.DATABASE_URL;
let injected = false;
try {
  process.env.DATABASE_PROVIDER = "d1";
  delete process.env.DATABASE_URL;
  // Inject the in-memory D1 binding through the helper's test hook.
  const { setD1DatabaseForTests } = await import("@/lib/d1-database");
  setD1DatabaseForTests(fakeEnv.env.RADAR_DB as never);
  injected = true;

  const { upsertReleaseLink, listReleaseLinks, getReleaseLink } = await import("@/lib/release-links");
  const saved = await upsertReleaseLink({
    id: "source-rokstaa", slug: "rokstaa", title: "Rokstaa", artist: "Manchanggg", releaseDate: "2026-12-01",
    coverImage: "https://example.com/cover.jpg", sourceUrl: "https://example.com/release", sourceTitle: "Manchanggg — Rokstaa",
    platformLinks: [{ name: "Spotify", href: "https://open.spotify.com/album/x", tone: "spotify", verification: "source", kind: "presave" }],
    status: "published", updatedAt: new Date().toISOString(),
  } as never);
  assert.equal(saved.slug, "rokstaa");
  const listed = await listReleaseLinks();
  assert.ok(listed.some((item) => item.slug === "rokstaa"), "saved release link must appear in listReleaseLinks");
  const one = await getReleaseLink("rokstaa");
  assert.ok(one, "release link must be readable by slug");
  assert.equal(one?.platformLinks?.[0]?.name, "Spotify");
  console.log("Release-links D1 contract passed: upsert, list and get work with DATABASE_PROVIDER=d1 and no DATABASE_URL.");
} finally {
  if (originalProvider === undefined) delete process.env.DATABASE_PROVIDER; else process.env.DATABASE_PROVIDER = originalProvider;
  if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = originalDatabaseUrl;
  void injected;
}
