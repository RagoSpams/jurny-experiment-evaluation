import { test } from "node:test";
import assert from "node:assert/strict";
import { percent, pp } from "../src/lib/format";
test("rates and percentage-point errors round decimal ties consistently", () => {
  assert.equal(
    pp((Math.abs(0.326 - 0.35) + Math.abs(0.471 - 0.5)) / 2),
    "2.7 pp",
  );
  assert.equal(percent(1 / 3), "33.3%");
  assert.equal(pp(-0.0265, true), "-2.7 pp");
  assert.equal(pp(0.15, true), "+15.0 pp");
  assert.equal(percent(null), "—");
});
