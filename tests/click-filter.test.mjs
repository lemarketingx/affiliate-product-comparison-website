import { test } from "node:test";
import assert from "node:assert/strict";
import { isAutomatedClick } from "../lib/click-filter.ts";

const req = (headers, method = "GET") => new Request("https://example.test/go/1234", { method, headers });
const PHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

test("a shopper's browser is counted", () => {
  assert.equal(isAutomatedClick(req({ "user-agent": PHONE })), false);
});

test("an in-app browser from a social channel is counted", () => {
  assert.equal(isAutomatedClick(req({ "user-agent": PHONE + " Instagram 300.0 [FBAN/FBIOS]" })), false);
});

test("crawlers, previewers, scripts and automated browsers are not counted", () => {
  for (const agent of ["Googlebot/2.1", "facebookexternalhit/1.1", "TelegramBot (like TwitterBot)", "curl/8.0", "Mozilla/5.0 HeadlessChrome/140.0", ""])
    assert.equal(isAutomatedClick(req({ "user-agent": agent })), true, agent || "(no user agent)");
});

test("prefetch and HEAD are not counted", () => {
  assert.equal(isAutomatedClick(req({ "user-agent": PHONE, "sec-purpose": "prefetch;prerender" })), true);
  assert.equal(isAutomatedClick(req({ "user-agent": PHONE }, "HEAD")), true);
});
