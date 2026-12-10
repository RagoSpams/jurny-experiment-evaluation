import { parseCustomers, sampleCsv } from "./csv";
import { demoExperiment } from "./experiment";
import { createRun, saveDataset } from "./repository";
import { DEMO_DATASET_ID, DEMO_RUN_ID } from "./demo-ids";
export { DEMO_DATASET_ID, DEMO_RUN_ID } from "./demo-ids";
export async function prepareDemo() {
  const dataset = await saveDataset(
    "Jurny demo · Shipping experience",
    parseCustomers(sampleCsv()),
    "sample",
    DEMO_DATASET_ID,
  );
  const id = await createRun(
    dataset.id,
    "Demo · Standard vs free shipping",
    demoExperiment,
    { id: DEMO_RUN_ID, mode: "stub" },
  );
  return { dataset, id };
}
