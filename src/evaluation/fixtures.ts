import type { ExperimentInput } from "./domain";
export const demoDefinitions = [
  {
    key: "checkout",
    name: "Simplified checkout",
    date: "2026-09-12",
    objective: "Completed purchase within 7 days",
    a: "Original checkout with four steps and optional account creation.",
    b: "Simplified two-step checkout with guest purchase enabled.",
    n: 1000,
    ca: 120,
    cb: 160,
  },
  {
    key: "shipping",
    name: "Free shipping threshold",
    date: "2026-09-25",
    objective: "Completed purchase within 7 days",
    a: "Product page shows a shipping fee added at checkout.",
    b: "Product page clearly offers free shipping above $50.",
    n: 1000,
    ca: 210,
    cb: 280,
  },
  {
    key: "pricing",
    name: "Pricing page · October cohort",
    date: "2026-10-08",
    objective: "Started a paid subscription within 14 days",
    a: "Pricing page lists monthly plans with detailed feature comparisons.",
    b: "Pricing page highlights the recommended annual plan and savings.",
    n: 1000,
    ca: 230,
    cb: 270,
  },
  {
    key: "onboarding",
    name: "Guided subscription onboarding",
    date: "2026-10-21",
    objective: "Activated a paid subscription within 14 days",
    a: "Self-directed onboarding presents all setup options at once.",
    b: "Guided onboarding presents a short checklist and contextual help.",
    n: 1000,
    ca: 300,
    cb: 360,
  },
  {
    key: "pricing",
    name: "Pricing page · November cohort",
    date: "2026-11-10",
    objective: "Started a paid subscription within 14 days",
    a: "Pricing page lists monthly plans with detailed feature comparisons.",
    b: "Pricing page highlights the recommended annual plan and savings.",
    n: 1000,
    ca: 80,
    cb: 100,
  },
  {
    key: "cta",
    name: "Product page call to action",
    date: "2026-11-23",
    objective: "Completed purchase within 7 days",
    a: "Product page presents a standard Add to cart action.",
    b: "Product page presents a persistent Buy now action with total cost.",
    n: 1000,
    ca: 190,
    cb: 210,
  },
];
export function demoInputs(): ExperimentInput[] {
  return demoDefinitions.map((d) => ({
    name: d.name,
    description:
      "Fictional experiment for an independent technical take-home. Outcomes and provider predictions are illustrative fixtures.",
    product_context:
      "Fictional online commerce and subscription business; no real client relationship.",
    audience:
      "First-time and returning customers across mobile and desktop. Keep the same audience definition for both variants.",
    conversion_objective: d.objective,
    variant_a: {
      description: d.a,
      url: null,
      actual: { participants: d.n, conversions: d.ca },
    },
    variant_b: {
      description: d.b,
      url: null,
      actual: { participants: d.n, conversions: d.cb },
    },
    start_date: d.date,
    end_date: d.date,
    metadata: { fictional: true },
    fixture_key: d.key,
  }));
}
export function demoId(index: number) {
  return `d7a0e001-1000-4000-8000-${String(index + 1).padStart(12, "0")}`;
}
