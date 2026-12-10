import { test } from "node:test";
import assert from "node:assert/strict";
import { guardMutation } from "../src/evaluation/api";
test("browser-facing Host remains authoritative when Next normalizes its internal URL", () => {
  const make = (origin: string, extra = {}) =>
    new Request("http://localhost:3010/api/experiments", {
      method: "POST",
      headers: {
        host: "127.0.0.1:3010",
        origin,
        "content-type": "application/json",
        ...extra,
      },
      body: "{}",
    });
  assert.doesNotThrow(() => guardMutation(make("http://127.0.0.1:3010")));
  assert.throws(
    () => guardMutation(make("https://attacker.invalid")),
    /Cross-origin/,
  );
  assert.throws(() => guardMutation(make("null")), /Cross-origin/);
  assert.throws(
    () =>
      guardMutation(
        make("http://127.0.0.1:3010", { "sec-fetch-site": "cross-site" }),
      ),
    /Cross-origin/,
  );
});
