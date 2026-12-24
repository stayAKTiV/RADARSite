import assert from "node:assert/strict";
import { normalizeArticleInput } from "@/app/api/studio/route";
import { buildArticleJsonLd, serializeJsonLd } from "@/lib/article-schema";

const added = normalizeArticleInput({
  id: "workflow-test",
  title: "Abuja Afrobeats Signal",
  slug: "abuja-afrobeats-signal",
  excerpt: "A first draft.",
  bodyHtml: "<p>Abuja music and Afrobeats.</p>",
  editorialType: "Spotlight",
  projectSection: "Motherland",
  tags: ["manual-approved"],
  tagsApproved: ["manual-approved"],
  categories: ["RADARArticles"],
  featuredImage: "https://cdn.example/cover.webp",
  featuredImageAlt: "Artist portrait",
  featuredImageCaption: "A verified caption",
  author: "Editorial Desk",
  status: "draft",
  date: "2026-09-29",
  metaTitle: "Abuja Signal",
  metaDescription: "A metadata description.",
  canonicalUrl: "https://radar.example/articles/abuja-afrobeats-signal",
  socialImage: "https://cdn.example/social.webp",
});
assert.equal(added.status, "draft");
assert.equal(added.editorialType, "Spotlight");
assert.equal(added.author, "Editorial Team, REM", "general RADARCharts entries use the editorial-team profile");

const edited = normalizeArticleInput({ id: "workflow-test", title: "Abuja Afrobeats Signal — Updated", bodyHtml: "<p>Updated Abuja music story.</p>" }, added);
assert.equal(edited.title, "Abuja Afrobeats Signal — Updated");
assert.equal(edited.status, "draft");
for (const key of ["excerpt", "projectSection", "author", "date", "featuredImage", "featuredImageAlt", "featuredImageCaption", "metaTitle", "metaDescription", "canonicalUrl", "socialImage"] as const) {
  assert.equal(edited[key], added[key], `${key} must survive an unrelated partial edit`);
}
assert.equal(edited.editorialType, added.editorialType, "taxonomy must survive an unrelated partial edit");
assert.deepEqual(edited.categories, added.categories);
assert.deepEqual(edited.tagsApproved, ["manual-approved"], "approved tags must survive an edit payload that omits tag fields");
assert.deepEqual(edited.tags, ["manual-approved"], "manual tags must survive an edit payload that omits tag fields");

const selected = normalizeArticleInput({ id: "workflow-test", excerpt: "Changed deck", metaDescription: "Changed SEO description", status: "published" }, edited);
assert.equal(selected.excerpt, "Changed deck");
assert.equal(selected.metaDescription, "Changed SEO description");
assert.equal(selected.status, "published");
assert.equal(selected.featuredImage, added.featuredImage);

const cleared = normalizeArticleInput({ id: "workflow-test", featuredImageCaption: null, socialImage: null }, selected);
assert.equal(cleared.featuredImageCaption, "");
assert.equal(cleared.socialImage, "");
assert.equal(cleared.featuredImage, added.featuredImage);
assert.equal(cleared.metaTitle, added.metaTitle);

const magazine = normalizeArticleInput({ ...edited, editorialType: "Magazine", magazineSubtype: "Special Episode" }, edited);
assert.equal(magazine.editorialType, "Magazine");
assert.equal(magazine.magazineSubtype, "Special Episode");
assert.throws(() => normalizeArticleInput({ ...edited, editorialType: "Magazine", magazineSubtype: "" }, edited), /requires/);

const pressSchema = buildArticleJsonLd({ ...added, editorialType: "Press", tags: ["Afrobeats"] });
const spotlightSchema = buildArticleJsonLd({ ...added, editorialType: "Spotlight", projectSection: "Motherland" });
const magazineSchema = buildArticleJsonLd({ ...added, editorialType: "Magazine", magazineSubtype: "Special Episode" });
const canonicalSchema = buildArticleJsonLd({ ...added, canonicalUrl: "https://remradar.com/editorial/verified-canonical" });
assert.equal(pressSchema["@type"], "Article");
assert.equal(pressSchema.articleSection, "Press");
assert.equal(spotlightSchema.articleSection, "Spotlight");
assert.deepEqual(spotlightSchema.about, { "@type": "Thing", name: "Motherland" });
assert.equal(magazineSchema.articleSection, "Magazine");
assert.equal(magazineSchema.genre, "Special Episode");
assert.equal(pressSchema.keywords, "Afrobeats");
assert.equal(canonicalSchema.url, "https://remradar.com/editorial/verified-canonical");
assert.equal(canonicalSchema["@id"], "https://remradar.com/editorial/verified-canonical#article");
assert.equal((canonicalSchema.mainEntityOfPage as { "@id": string })["@id"], canonicalSchema.url);
assert.equal((pressSchema.author as { "@type": string })["@type"], "Organization");
const newsletter = normalizeArticleInput({ id: "newsletter-policy", slug: "newsletter", title: "RADARCharts Newsletter – New Year", editorialType: "Spotlight", bodyHtml: "<p>Newsletter update.</p>" });
assert.equal(newsletter.author, "CZA OF REM, Founder", "only newsletter entries use the founder byline");
const ordinaryNewsletterMention = normalizeArticleInput({ id: "newsletter-mention", slug: "ordinary-story", title: "An ordinary editorial", excerpt: "Sign up for our newsletter for more updates.", editorialType: "Spotlight" });
assert.equal(ordinaryNewsletterMention.author, "Editorial Team, REM", "a newsletter mention in descriptive copy does not make an article a newsletter");
const newsletterSchema = buildArticleJsonLd(newsletter);
const newsletterAuthor = newsletterSchema.author as { "@type": string; name: string; jobTitle: string; affiliation: { "@type": string; name: string }; url: string };
assert.equal(newsletterAuthor["@type"], "Person");
assert.equal(newsletterAuthor.name, "CZA OF REM");
assert.equal(newsletterAuthor.jobTitle, "Founder");
assert.equal(newsletterAuthor.affiliation.name, "Adhoc web team for remRADAR");
const nonNewsletterFounderAttempt = normalizeArticleInput({ ...added, id: "non-newsletter-author", slug: "general-editorial", title: "General editorial", author: "CZA OF REM, Founder" });
assert.equal(nonNewsletterFounderAttempt.author, "Editorial Team, REM", "the founder byline cannot be assigned to a non-newsletter");

const hostile = serializeJsonLd({ headline: "</script><script>alert('x')</script> & <tag>" });
assert.ok(!hostile.includes("</script>"), "serialized JSON-LD must not contain a raw closing script tag");
assert.ok(hostile.includes("\\u003c/script\\u003e"), "script delimiters must be escaped as JSON data");
const reparsed = JSON.parse(hostile) as { headline: string };
assert.equal(reparsed.headline, "</script><script>alert('x')</script> & <tag>");

console.log(JSON.stringify({ add: "PASS", partialUpdatePreservation: "PASS", selectedFieldUpdate: "PASS", explicitClear: "PASS", taxonomy: "PASS", approvedTagPreservation: "PASS", pressJsonLd: "PASS", spotlightJsonLd: "PASS", magazineJsonLd: "PASS", canonicalConsistency: "PASS", jsonLdScriptSafety: "PASS", databaseContacted: false, productionModified: false }, null, 2));
