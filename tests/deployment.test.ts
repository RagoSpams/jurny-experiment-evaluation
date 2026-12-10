import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { proxy } from "../src/proxy";
import { getProvider } from "../src/evaluation/providers";
import { predict } from "../src/lib/blackbox";

test("public demo fails closed if configured with a paid or genuine provider", async () => {
  const previous = {
    demo: process.env.DEMO_MODE,
    primary: process.env.SIMULATION_PROVIDER,
    legacy: process.env.BLACKBOX_MODE,
  };
  process.env.DEMO_MODE = "true";
  process.env.SIMULATION_PROVIDER = "http";
  process.env.BLACKBOX_MODE = "stub";
  try {
    assert.equal(
      (await proxy(new NextRequest("https://demo.example/"))).status,
      503,
    );
    assert.throws(() => getProvider("http"), /Only mock/);
    await assert.rejects(
      predict(
        {
          request_id: "test",
          variant: "A",
          scenario: "Fictional checkout",
          audience: "Fictional shoppers",
          population_size: 10,
        },
        "http",
      ),
      /Only mock/,
    );
  } finally {
    for (const [key, value] of [
      ["DEMO_MODE", previous.demo],
      ["SIMULATION_PROVIDER", previous.primary],
      ["BLACKBOX_MODE", previous.legacy],
    ]) {
      if (value === undefined) delete process.env[key!];
      else process.env[key!] = value;
    }
  }
});

test("every mutation, including retained legacy endpoints, rejects cross-site requests", async () => {
  for (const path of [
    "/api/experiments",
    "/api/datasets",
    "/api/runs",
    "/api/demo",
  ]) {
    const r = await proxy(
      new NextRequest("https://demo.example" + path, {
        method: "POST",
        headers: {
          host: "demo.example",
          origin: "https://attacker.example",
          "sec-fetch-site": "cross-site",
        },
      }),
    );
    assert.equal(r.status, 403);
  }
});
