import { test } from "node:test";
import assert from "node:assert/strict";
import { parseExperiment, parseExperimentFile } from "../src/evaluation/schema";
import { demoInputs } from "../src/evaluation/fixtures";
const valid = demoInputs()[0];
test("aggregate JSON supports records, arrays and envelopes with derived rates", () => {
  for (const value of [valid, [valid], { experiments: [valid] }])
    assert.equal(
      parseExperimentFile(JSON.stringify(value), "json")[0].variant_a.actual!
        .conversions,
      120,
    );
  assert.equal(
    parseExperiment({
      ...valid,
      variant_a: { ...valid.variant_a, actual: null },
      variant_b: { ...valid.variant_b, actual: null },
    }).variant_a.actual,
    null,
  );
});
test("manual validation rejects impossible counts, missing arms, bad URLs and dates", () => {
  for (const actual of [
    { participants: 0, conversions: 0 },
    { participants: -1, conversions: 0 },
    { participants: 10, conversions: 11 },
    { participants: 10, conversions: 1.5 },
  ])
    assert.throws(() =>
      parseExperiment({ ...valid, variant_a: { ...valid.variant_a, actual } }),
    );
  assert.throws(() => parseExperiment({ ...valid, name: "" }));
  assert.throws(() =>
    parseExperiment({
      ...valid,
      variant_b: { ...valid.variant_b, actual: null },
    }),
  );
  assert.throws(() =>
    parseExperiment({
      ...valid,
      variant_a: { ...valid.variant_a, url: "javascript:alert(1)" },
    }),
  );
  assert.throws(() => parseExperiment({ ...valid, start_date: "2026-02-30" }));
  assert.throws(() =>
    parseExperiment({
      ...valid,
      start_date: "2026-11-10",
      end_date: "2026-10-01",
    }),
  );
});
test("CSV handles quoted records, validates optional rates and rejects duplicates", () => {
  const header =
    "name,product_context,conversion_objective,variant_a_description,participants_a,conversions_a,variant_b_description,participants_b,conversions_b,actual_rate_a";
  const row =
    '"Checkout, mobile",Online shop,Purchase,Original checkout,100,12,Simplified checkout,100,16,0.12';
  const csv = `\ufeff${header}\r\n${row}`;
  assert.equal(parseExperimentFile(csv, "csv")[0].name, "Checkout, mobile");
  assert.throws(
    () => parseExperimentFile(csv.replace("0.12", "12"), "csv"),
    /matching the counts/,
  );
  assert.throws(
    () => parseExperimentFile(`${csv}\r\n${row}`, "csv"),
    /duplicate/,
  );
  assert.throws(
    () => parseExperimentFile(header + ",name\n" + row + ",another", "csv"),
    /duplicate/,
  );
  assert.throws(
    () => parseExperimentFile(csv.replace(",100,12,", ",10x,12,"), "csv"),
    /whole number/,
  );
  assert.throws(
    () => parseExperimentFile("not-json", "json"),
    /could not be read/,
  );
  assert.throws(() => parseExperimentFile("[]", "json"), /1–100/);
});
