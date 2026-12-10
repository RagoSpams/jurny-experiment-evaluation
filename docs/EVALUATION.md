# Evaluation methodology: conversion-v2

All formulas are deterministic code. Rates are fractions in [0,1]; multiplying a rate difference by 100 yields percentage points (pp).

## Per-variant metrics

For variant v, human sample n_v and conversions c_v:

- Actual conversion: p_v = c_v / n_v.
- Predicted aggregate conversion: q_v, returned by the provider.
- Actual non-conversion: 1 − p_v.
- Predicted non-conversion: 1 − q_v.
- Signed prediction error: q_v − p_v. Positive means overprediction.
- Absolute prediction error: |q_v − p_v|.

The primary per-experiment **mean absolute conversion error** is (|q_A−p_A| + |q_B−p_B|)/2. Both arms have equal weight, regardless of human sample sizes. Mean signed error uses the same mean without absolute values.

These are aggregate probability errors, not individual classification accuracy. The product never invents an accuracy percentage by subtracting error from 100.

## Lift and winners

- Actual absolute lift: p_B − p_A.
- Predicted absolute lift: q_B − q_A.
- Actual relative lift: (p_B − p_A)/p_A.
- Predicted relative lift: (q_B − q_A)/q_A.
- Absolute lift prediction error: |(q_B−q_A) − (p_B−p_A)|.

Relative lift is undefined when its A baseline is zero or unavailable; it is shown as Undefined. An absolute lift of +4 pp is different from a relative lift of +33.33%.

The observed winner is the higher observed rate. The predicted winner is the higher predicted rate. A difference below 1e−12 is treated as a tie to avoid floating-point noise; ties are a distinct outcome, and winner agreement requires the same outcome. This agreement is not a statistical-significance claim.

## Required worked example

| Metric                           | Result        |
| -------------------------------- | ------------- |
| Actual A / B                     | 12% / 16%     |
| Predicted A / B                  | 13% / 17%     |
| Absolute A / B error             | 1 pp / 1 pp   |
| Mean absolute conversion error   | 1 pp          |
| Mean signed error                | +1 pp         |
| Actual / predicted absolute lift | +4 pp / +4 pp |
| Actual relative lift             | 33.33%        |
| Predicted relative lift          | 30.77%        |
| Absolute lift prediction error   | 0 pp          |
| Observed / predicted winner      | B / B         |
| Winner agreement                 | Match         |

This exact example is tested in `tests/evaluation.test.ts` and appears in the seeded checkout report.

## Missing, invalid and incomplete data

Input requires a positive integer human sample size and integer conversions in [0,n] for both arms, or no ground truth for either arm. Negative/fractional counts, impossible conversions, malformed dates, invalid rates and one-sided ground truth are rejected. The calculation helper treats 0/0 as unavailable; it does not fabricate zero conversion. Missing ground truth is reported as **Prediction only** and excluded from validated benchmarks.

A failed or pending arm has no predicted rate, not zero. Known human data and successful arm predictions remain inspectable. MAE, mean signed error, predicted lift and winner agreement require their needed data. A validated complete evaluation needs both actual and predicted rates for both arms.

## Human statistical uncertainty

With z = 1.95996398454, the Wilson interval for p=c/n has center:

(p + z²/(2n)) / (1 + z²/n)

and half-width:

z × sqrt(p(1−p)/n + z²/(4n²)) / (1 + z²/n).

Bounds are clipped to [0,1]. The observed lift interval uses the Newcombe difference of independent Wilson bounds. If A has bounds [L_A,U_A] and B has [L_B,U_B], the interval for d=p_B−p_A is:

- Lower: d − sqrt((p_B−L_B)² + (U_A−p_A)²).
- Upper: d + sqrt((U_B−p_B)² + (p_A−L_A)²).

Bounds are clipped to [−1,1]. A supported human winner is reported only when that interval excludes zero; otherwise it is Inconclusive. Independent customer observations, consistent outcome windows and valid sampling/allocation are assumptions. Multiple-testing adjustments are not implemented.

Synthetic population size never establishes statistical confidence about human behavior or model quality. Provider/persona uncertainty is not estimated by these human intervals.

## Benchmark aggregation and comparability

1. Filter experiments by analysis date and selected configurations.
2. Select the latest completed, validated run for each immutable experiment/provider-version/configuration. Pending, failed, partial and prediction-only runs do not contribute; a newer failure does not erase an older validated result.
3. Macro-average per-experiment MAE, signed error and lift error. Each selected experiment/configuration pair has equal weight. Human sample-size weighting is not used.
4. Winner agreement rate is matching observed/predicted outcomes divided by the number of validated pairs, including ties.
5. For ranking, intersect coverage on experiment ID, immutable version and seed across all selected configurations/provider groups. Display each configuration's total coverage and common coverage. A selected configuration with no completed coverage prevents a common-set ranking.

Overall summary values cover the selected latest validated pairs; ranked common-set values are separate. Equal coverage alone does not guarantee comparability if populations, conversion definitions or experiments differ; immutable snapshots make that context inspectable.

## Time and deterioration

Analysis date is experiment end date, then start date, then creation date. Inclusive date filters scope experiments and every displayed aggregation consistently. Monthly trends use these experiment dates, not arbitrary execution dates. Recent-versus-prior summaries compare the two latest populated months in the selected view.

Changes in case mix and coverage can change these averages. Higher MAE or signed overprediction is a reason to inspect contributing experiments, not proof of drift, overfitting or a need to retrain. No alerts with arbitrary thresholds and no retraining are implemented.

## Limits of aggregate evaluation

Similar aggregate rates can conceal differences in individual behavior or subgroups. Rate evaluation does not establish response-text realism, causal validity, audience representativeness or future generalization. The sample data and stub outputs demonstrate the evaluation machinery only. No actual proprietary-model predictive-performance claim is made.
