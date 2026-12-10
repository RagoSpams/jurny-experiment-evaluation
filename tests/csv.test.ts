import { test } from "node:test";
import assert from "node:assert/strict";
import { csvCell, parseCustomers, sampleCsv } from "../src/lib/csv";
const header = "customer_id,variant,input,converted\n";
test("question/response CSV preserves ground truth separately from optional context", () => {
  const rows = parseCustomers(
    'customer_id,variant,question,customer_response,converted,input\na,A,"Would you buy, today?","I bought it, yes",1,Returning visitor\nb,B,"Free shipping?","No thanks",0,Mobile visitor',
  );
  assert.equal(rows[0].question, "Would you buy, today?");
  assert.equal(rows[0].customer_response, "I bought it, yes");
  assert.equal(rows[0].input, "Returning visitor");
  assert.throws(
    () =>
      parseCustomers(
        "customer_id,variant,question,customer_response,converted\na,A,Offer?,,1\nb,B,Offer?,No,0",
      ),
    /customer_response/,
  );
});
test("CSV handles BOM, commas, quoted multiline inputs, and reordered fields", () => {
  const rows = parseCustomers(
    '\ufeffconverted,input,variant,customer_id\r\n1,"Returning customer,\nemail offer",A,c1\r\n0,"Mobile ""visitor""",B,c2',
  );
  assert.equal(rows[0].input, "Returning customer,\nemail offer");
  assert.equal(rows[1].input, 'Mobile "visitor"');
  assert.equal(rows[0].converted, 1);
});
test("validation rejects duplicate customers across variants and nonbinary outcomes", () => {
  assert.throws(
    () => parseCustomers(header + "c1,A,offer,1\nc1,B,offer,0"),
    /duplicate/,
  );
  assert.throws(
    () => parseCustomers(header + "c1,A,offer,yes\nc2,B,offer,0"),
    /converted must/,
  );
  assert.throws(() => parseCustomers(header + "c1,A,offer,1"), /both variants/);
  assert.throws(
    () => parseCustomers(header + "c1,C,offer,1\nc2,B,offer,0"),
    /variant must/,
  );
  assert.throws(
    () =>
      parseCustomers(
        "customer_id,variant,input,converted,extra\nc1,A,offer,1,x",
      ),
    /Required columns/,
  );
});
test("sample is valid, balanced, and has known actual outcomes", () => {
  const rows = parseCustomers(sampleCsv());
  assert.equal(rows.length, 240);
  assert.equal(
    rows.filter((r) => r.variant === "A").reduce((n, r) => n + r.converted, 0),
    42,
  );
  assert.equal(
    rows.filter((r) => r.variant === "B").reduce((n, r) => n + r.converted, 0),
    60,
  );
});
test("CSV exports neutralize spreadsheet formulas and escape quotes", () => {
  assert.equal(
    csvCell(-1.5),
    '"-1.5"',
    "Trusted numeric signed errors stay numeric",
  );
  assert.equal(csvCell('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"');
  assert.equal(csvCell("ordinary, value"), '"ordinary, value"');
});
