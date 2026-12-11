import assert from "node:assert/strict";
import { describe, it } from "node:test";
// Node runs the .ts file directly and needs the extension; tsc does not allow it.
// @ts-expect-error TS5097
import { funnelChannel, funnelPage, isFunnelStep } from "./funnelSteps.ts";

const SITE = "stralkastarpolering.se";

describe("funnelPage", () => {
  it("keeps plain paths and strips query, hash and trailing slash", () => {
    assert.equal(funnelPage("/"), "/");
    assert.equal(funnelPage("/priser/?gclid=abc#booking"), "/priser");
    assert.equal(funnelPage("/en/Prices"), "/en/prices");
  });
  it("rejects anything that is not a site path", () => {
    assert.equal(funnelPage("https://evil.example/x"), null);
    assert.equal(funnelPage("/hej på dig"), null);
    assert.equal(funnelPage("/" + "a".repeat(100)), null);
    assert.equal(funnelPage(42), null);
  });
});

describe("funnelChannel", () => {
  it("counts AI assistants as their own channel, also without a referrer", () => {
    assert.equal(funnelChannel("?utm_source=chatgpt.com", "", SITE), "ai_assistant");
    assert.equal(funnelChannel("", "https://chatgpt.com/", SITE), "ai_assistant");
    assert.equal(funnelChannel("", "https://www.perplexity.ai/search", SITE), "ai_assistant");
    assert.equal(funnelChannel("", "https://gemini.google.com/", SITE), "ai_assistant");
    assert.equal(funnelChannel("?utm_source=Perplexity", "", SITE), "ai_assistant");
  });
  it("treats a tagged visit without referrer as referral, and ads still win", () => {
    assert.equal(funnelChannel("?utm_source=reco", "", SITE), "referral");
    assert.equal(funnelChannel("?utm_source=stralkastarpolering.se", "", SITE), "direct");
    assert.equal(funnelChannel("?utm_source=google", "", SITE), "organic_search");
    assert.equal(funnelChannel("", "https://myopenai.com.evil.se/", SITE), "referral");
    assert.equal(funnelChannel("", "https://xclaude.ai/", SITE), "referral");
    assert.equal(funnelChannel("?gclid=x&utm_source=chatgpt.com", "", SITE), "google_ads");
  });
  it("counts every Google Ads click marker as paid", () => {
    for (const q of ["?gclid=x", "?gbraid=x", "?wbraid=x", "?gad_source=1", "?utm_medium=cpc"]) {
      assert.equal(funnelChannel(q, "https://www.google.com/", SITE), "google_ads");
    }
  });
  it("splits organic, referral and direct", () => {
    assert.equal(funnelChannel("", "https://www.google.se/", SITE), "organic_search");
    assert.equal(funnelChannel("", "https://facebook.com/", SITE), "referral");
    assert.equal(funnelChannel("", "", SITE), "direct");
    assert.equal(funnelChannel("", "https://www.stralkastarpolering.se/priser", SITE), "direct");
    assert.equal(funnelChannel("", "not a url", SITE), "direct");
  });
});

describe("isFunnelStep", () => {
  it("only accepts known steps", () => {
    assert.equal(isFunnelStep("date_picked"), true);
    assert.equal(isFunnelStep("name_typed"), false);
  });
});
