export const configurationIds = [
  "reference-v1",
  "candidate-v2",
  "overpredict",
  "underpredict",
  "wrong-winner",
  "tie",
  "timeout",
  "failure",
  "failure-once",
  "transient",
] as const;
export const configurations = configurationIds.map((id) => ({
  id,
  label: (
    {
      "reference-v1": "Mock baseline v1",
      "candidate-v2": "Mock candidate v2",
      overpredict: "Overprediction fixture",
      underpredict: "Underprediction fixture",
      "wrong-winner": "Wrong-winner fixture",
      tie: "Tied-results fixture",
      timeout: "Timeout fixture",
      failure: "Failure fixture",
      "failure-once": "Failure then retry fixture",
      transient: "Transient-error fixture",
    } as Record<string, string>
  )[id],
}));
