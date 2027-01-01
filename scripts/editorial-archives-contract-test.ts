import assert from "node:assert/strict";
import type { CmsRecord } from "@/lib/content-server";
import { paginateRecords, recordsForEditorialType, recordsForMagazineSubtype, recordsForProject, sortEditorialRecords } from "@/lib/editorial-archives";
import { deriveEditorialTaxonomy } from "@/lib/cms-taxonomy";

const fixture: CmsRecord[] = [
  { slug: "legacy-press", title: "Legacy press", editorialType: "article", categories: ["RADARArticles"], date: "2026-01-01", sourceUrl: "https://remradar.wordpress.com/2026/01/01/legacy" },
  { slug: "current-press", title: "Current press", editorialType: "article", categories: ["RADARArticles"], date: "2025-01-01", sourceUrl: "https://radarcharts.net/2025/01/01/current" },
  { slug: "artist-spotlight", title: "Artist Spotlight: Example", editorialType: "interview", categories: ["MOTHERLand", "RADARArticles"], date: "2026-02-01", sourceUrl: "https://remradar.wordpress.com/2026/02/01/spotlight" },
  { slug: "magazine-special", title: "Special episode", editorialType: "magazine", categories: ["TALK TO US: Special Guest Episodes"], date: "2026-03-01", sourceUrl: "https://remradar.wordpress.com/2026/03/01/special" },
  { slug: "magazine-episode", title: "Magazine episode", editorialType: "magazine", categories: ["TALK TO US: Magazine Series"], date: "2026-04-01", sourceUrl: "https://remradar.wordpress.com/2026/04/01/episode" },
  { slug: "draft-press", title: "Private draft", editorialType: "article", status: "draft", categories: ["RADARArticles"], date: "2026-05-01", sourceUrl: "https://radarcharts.net/2026/05/01/draft" },
];

const press = recordsForEditorialType(fixture, "Press");
const spotlight = recordsForEditorialType(fixture, "Spotlight");
const magazine = recordsForEditorialType(fixture, "Magazine");
assert.deepEqual(press.map((item) => item.slug), ["current-press", "legacy-press"]);
assert.deepEqual(spotlight.map((item) => item.slug), ["artist-spotlight"]);
assert.deepEqual(magazine.map((item) => item.slug), ["magazine-episode", "magazine-special"]);
assert.equal(recordsForMagazineSubtype(fixture, "Special Episode")[0]?.slug, "magazine-special");
assert.equal(recordsForMagazineSubtype(fixture, "Magazine Episode")[0]?.slug, "magazine-episode");
const notionEditorialRecords: CmsRecord[] = [
  { slug: "notion-press-older", title: "Older Notion Press article", editorialType: "Press", sourceProvider: "notion", status: "published", date: "2026-10-13" },
  { slug: "notion-press-newest", title: "Newest Notion Press article", editorialType: "Press", sourceProvider: "notion", status: "published", date: "2026-10-24" },
  { slug: "notion-spotlight", title: "Published Notion Spotlight article", editorialType: "Spotlight", sourceProvider: "notion", status: "published", date: "2026-11-03T13:20:00.000Z", tags: ["Artist Spotlight", "MOTHERLand"] },
];
const adminPressRecord: CmsRecord = {
  slug: "styling-is-choosing-life-with-aye-lawa-feat-wyza",
  title: "Published admin Press article",
  editorialType: "Press",
  sourceProvider: "radarsite",
  status: "published",
};
const noStressRecord: CmsRecord = {
  slug: "neomah-teams-up-with-octobersrich-on-no-stress",
  title: "NEOMAH Teams Up with OCTOBERSRICH on No Stress",
  editorialType: "article",
  sourceProvider: "radarsite",
  status: "published",
  categories: ["RADARArticles"],
};
assert.equal(deriveEditorialTaxonomy(noStressRecord).projectSection, "Motherland", "No Stress has explicit Motherland project membership");
assert.ok(recordsForProject([noStressRecord]).some((item) => item.slug === noStressRecord.slug), "No Stress appears in the Motherland archive");
assert.equal(recordsForEditorialType([adminPressRecord], "Press")[0]?.slug, adminPressRecord.slug, "published admin CMS content appears in Press");
assert.deepEqual(recordsForEditorialType(notionEditorialRecords, "Press").map((item) => item.slug), ["notion-press-newest", "notion-press-older"]);
assert.deepEqual(recordsForEditorialType(notionEditorialRecords, "Spotlight").map((item) => item.slug), ["notion-spotlight"]);
const prioritizedPress = recordsForEditorialType([...fixture, ...notionEditorialRecords], "Press");
assert.deepEqual(prioritizedPress.map((item) => item.slug), ["notion-press-newest", "notion-press-older", "current-press", "legacy-press"]);
assert.deepEqual(paginateRecords(prioritizedPress, 1, 2).items.map((item) => item.slug), ["notion-press-newest", "notion-press-older"], "newest Notion Press articles lead page 1");
const currentSpotlight: CmsRecord = { slug: "current-spotlight", title: "Current Spotlight", editorialType: "Spotlight", date: "2026-11-01", sourceUrl: "https://radarcharts.net/2026/11/01/current-spotlight" };
const prioritizedSpotlight = recordsForEditorialType([currentSpotlight, ...notionEditorialRecords], "Spotlight");
assert.deepEqual(prioritizedSpotlight.map((item) => item.slug), ["notion-spotlight", "current-spotlight"], "Notion Spotlight articles lead the Spotlight archive");
assert.deepEqual(paginateRecords(prioritizedSpotlight, 1, 1).items.map((item) => item.slug), ["notion-spotlight"], "newest Notion Spotlight article leads page 1");
const motherlandRecords = recordsForProject([...fixture, ...notionEditorialRecords]);
assert.ok(motherlandRecords.some((item) => item.slug === "notion-spotlight"), "MOTHERLand-tagged Spotlight also appears in the Motherland archive");
assert.ok(motherlandRecords.some((item) => item.slug === "artist-spotlight"), "existing Motherland archive records remain visible");
assert.deepEqual(recordsForProject(fixture).map((item) => item.slug), ["artist-spotlight"]);
assert.equal(paginateRecords(press, 1, 1).pageCount, 2);
assert.deepEqual(paginateRecords(press, 2, 1).items.map((item) => item.slug), ["legacy-press"]);
assert.deepEqual(sortEditorialRecords([...press]).map((item) => item.slug), ["current-press", "legacy-press"]);
const lagosInParisRecord: CmsRecord = {
  slug: "lagos-in-paris-return-with-don-t-a-celebration-of-freedom-on-the-dancefloor",
  title: "LAGOS IN PARIS: Return With Don't — A Celebration of Freedom on the Dancefloor",
  editorialType: "article",
  sourceProvider: "radarsite",
  status: "published",
  projectSection: "Motherland",
  categories: ["MOTHERLand", "RADARArticles"],
};
assert.ok(!recordsForProject([lagosInParisRecord]).some((item) => item.slug === lagosInParisRecord.slug), "LAGOS IN PARIS is excluded from the Motherland archive despite Motherland taxonomy");
assert.ok(!recordsForProject([lagosInParisRecord], "Motherland").some((item) => item.slug === lagosInParisRecord.slug), "LAGOS IN PARIS exclusion applies when project is passed explicitly");
assert.ok(recordsForProject([lagosInParisRecord, noStressRecord]).some((item) => item.slug === noStressRecord.slug), "exclusion does not affect other Motherland records");
console.log(JSON.stringify({ filtering: "PASS", motherlandOverlap: "PASS", noStressMotherland: "PASS", magazineSubtypes: "PASS", pagination: "PASS", notionFirstPress: "PASS", notionFirstSpotlight: "PASS", motherlandTaggedSpotlight: "PASS", currentBeforeLegacy: "PASS", draftsExcluded: "PASS", lagosInParisExcluded: "PASS" }, null, 2));
