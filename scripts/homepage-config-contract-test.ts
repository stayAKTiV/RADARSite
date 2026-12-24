import assert from "node:assert/strict";
import { COMMUNITY_CHANNEL_URL, defaultSiteConfig, normalizeSiteConfig } from "@/types/site-config";
import { defaultSiteOverrides, normalizeSiteOverrides } from "@/lib/site-overrides";

const oldAddress = "hello@radarcharts.com";
const oldNetAddress = "hello@radarcharts.net";
const newAddress = "hello@remradar.com";
const customAddress = "editor@example.org";

assert.equal(defaultSiteConfig.homepage.ctaSection.contactEmail, newAddress);
assert.equal(defaultSiteConfig.homepage.ctaSection.headline, "REMEMBER, stayAKTiV ALWAYS.");
assert.equal(COMMUNITY_CHANNEL_URL, "https://www.instagram.com/channel/Abb6oZ2Ug1FKhWyh/");
assert.equal(
  normalizeSiteConfig({
    homepage: {
      ...defaultSiteConfig.homepage,
      ctaSection: { ...defaultSiteConfig.homepage.ctaSection, headline: "Make some noise." },
    },
  }).homepage.ctaSection.headline,
  "REMEMBER, stayAKTiV ALWAYS.",
);
assert.equal(
  normalizeSiteConfig({
    homepage: {
      ...defaultSiteConfig.homepage,
      ctaSection: { ...defaultSiteConfig.homepage.ctaSection, headline: "REMEBER, stayAKTiV ALWAYS." },
    },
  }).homepage.ctaSection.headline,
  "REMEMBER, stayAKTiV ALWAYS.",
  "a stored misspelled CTA headline migrates to the corrected copy",
);
assert.equal(
  normalizeSiteConfig({
    homepage: {
      ...defaultSiteConfig.homepage,
      ctaSection: { ...defaultSiteConfig.homepage.ctaSection, contactEmail: oldAddress },
    },
  }).homepage.ctaSection.contactEmail,
  newAddress,
);
assert.equal(
  normalizeSiteConfig({
    homepage: {
      ...defaultSiteConfig.homepage,
      ctaSection: { ...defaultSiteConfig.homepage.ctaSection, contactEmail: customAddress },
    },
  }).homepage.ctaSection.contactEmail,
  customAddress,
);

assert.equal(defaultSiteOverrides.contactCTA.email, newAddress);
assert.equal(normalizeSiteOverrides({ contactCTA: { email: oldAddress } }).contactCTA.email, newAddress);
assert.equal(normalizeSiteConfig({ homepage: { ...defaultSiteConfig.homepage, ctaSection: { ...defaultSiteConfig.homepage.ctaSection, contactEmail: oldNetAddress } } }).homepage.ctaSection.contactEmail, newAddress);
assert.equal(normalizeSiteOverrides({ contactCTA: { email: oldNetAddress } }).contactCTA.email, newAddress);
assert.equal(normalizeSiteOverrides({ contactCTA: { email: customAddress } }).contactCTA.email, customAddress);

const expectedTickerText = ["LIQUID CAFÉ, CITY PARK WUSE-ABUJA", "10TH DECEMBER", "6PM"];
assert.deepEqual(defaultSiteConfig.tickers.ticker2_heroMarquee.items.map((item) => item.text), expectedTickerText);
const previousTickerText = ["NEW OFFICIAL SITE", "AKT!V", "ON THE RADAR"];
const legacyTicker = normalizeSiteConfig({
  tickers: {
    ...defaultSiteConfig.tickers,
    ticker2_heroMarquee: {
      ...defaultSiteConfig.tickers.ticker2_heroMarquee,
      items: defaultSiteConfig.tickers.ticker2_heroMarquee.items.map((item, index) => ({ ...item, text: previousTickerText[index] || item.text })),
    },
  },
});
assert.deepEqual(legacyTicker.tickers.ticker2_heroMarquee.items.map((item) => item.text), expectedTickerText, "saved legacy defaults migrate to the new ticker copy");
const customTicker = normalizeSiteConfig({
  tickers: {
    ...defaultSiteConfig.tickers,
    ticker2_heroMarquee: { ...defaultSiteConfig.tickers.ticker2_heroMarquee, items: [{ id: "custom", text: "Custom campaign", icon: "*", linkUrl: "/custom" }] },
  },
});
assert.deepEqual(customTicker.tickers.ticker2_heroMarquee.items.map((item) => item.text), ["Custom campaign"], "custom ticker copy is preserved");

console.log("Homepage config contract passed: new ticker default, legacy migration, and custom values preserved.");
