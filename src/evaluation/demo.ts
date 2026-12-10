import { saveExperiments, queueEvaluation } from "./repository";
import { demoId, demoInputs } from "./fixtures";
export async function prepareExperimentSuite() {
  const experiments = await saveExperiments(
    demoInputs(),
    "demo",
    demoInputs().map((_, i) => demoId(i)),
  );
  const runIds: string[] = [];
  for (let i = 0; i < experiments.length; i++) {
    const id = demoId(100 + i);
    runIds.push(
      (await queueEvaluation(experiments[i].id, "reference-v1", 42, id, {
        id,
        providerId: "stub",
      }))!,
    );
    if (i < 4) {
      const candidate = demoId(200 + i);
      runIds.push(
        (await queueEvaluation(
          experiments[i].id,
          "candidate-v2",
          42,
          candidate,
          { id: candidate, providerId: "stub" },
        ))!,
      );
    }
  }
  const examples = [
    { index: 1, configuration: "overpredict" },
    { index: 3, configuration: "underpredict" },
    { index: 5, configuration: "wrong-winner" },
    { index: 0, configuration: "tie" },
    { index: 4, configuration: "failure-once" },
    { index: 0, configuration: "transient" },
  ];
  for (let i = 0; i < examples.length; i++) {
    const e = examples[i],
      id = demoId(300 + i);
    runIds.push(
      (await queueEvaluation(experiments[e.index].id, e.configuration, 42, id, {
        id,
        providerId: "stub",
      }))!,
    );
  }
  return { experiments: experiments.length, runs: runIds.length };
}
