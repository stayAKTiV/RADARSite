import assert from "node:assert/strict";
import { absoluteUrl, canonicalPath, SITE_URL, websiteStructuredData } from "../src/lib/seo";

assert.equal(SITE_URL, "https://remradar.com", "remradar.com is the sole canonical site origin");
assert.equal(absoluteUrl("/about"), "https://remradar.com/about", "relative URLs resolve on the new origin");
assert.equal(canonicalPath("https://remradar.com/about?utm_source=legacy#story", "/fallback"), "/about");
assert.equal(canonicalPath("https://www.remradar.com/about", "/fallback"), "/about");
assert.equal(canonicalPath("https://radarcharts.net/about?utm_source=legacy#story", "/fallback"), "/about", "legacy canonical URLs migrate to the new host");
assert.equal(canonicalPath("https://www.radarcharts.net/about", "/fallback"), "/about", "legacy www URLs migrate to the new host");
assert.equal(canonicalPath("http://radarcharts.net/about", "/fallback"), "/about", "legacy HTTP URLs migrate to HTTPS canonical paths");
assert.equal(canonicalPath("https://untrusted.example/about", "/fallback"), "/fallback", "external canonical overrides are rejected");
assert.equal(websiteStructuredData().url, "https://remradar.com", "WebSite JSON-LD uses the new canonical origin");

console.log("Domain migration contract passed: remradar.com canonical, legacy URLs normalized, external canonical hosts rejected.");
