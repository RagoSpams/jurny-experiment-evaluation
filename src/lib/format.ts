// Rates and lifts are bounded fractions. Round decimal ties consistently despite
// binary floating-point noise, including 2.65 pp computed as 2.649999999999999.
function rateValue(n: number): string {
  const rounded = Math.round(Math.abs(n) * 1000 + 1e-9) / 10;
  return `${n < 0 && rounded > 0 ? "-" : ""}${rounded.toFixed(1)}`;
}
export const percent = (n: number | null) =>
  n === null ? "—" : `${rateValue(n)}%`;
export const pp = (n: number | null, signed = false) =>
  n === null ? "—" : `${signed && n > 0 ? "+" : ""}${rateValue(n)} pp`;
