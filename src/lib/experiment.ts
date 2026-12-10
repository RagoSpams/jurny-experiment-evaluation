import { z } from "zod";
export const experimentSchema = z.object({
  scenario_a: z.string().trim().min(5).max(10000),
  scenario_b: z.string().trim().min(5).max(10000),
  audience: z.string().trim().min(5).max(5000),
  population_size: z.number().int().min(10).max(10000),
});
export const demoExperiment = {
  scenario_a:
    "A shopper sees a product page with a $5 shipping fee added at checkout. Would they complete the purchase?",
  scenario_b:
    "A shopper sees the same product page with free shipping shown before checkout. Would they complete the purchase?",
  audience:
    "Online shoppers considering a $50 product; a mix of first-time and returning visitors, mobile and desktop, with varied price sensitivity.",
  population_size: 1000,
};
