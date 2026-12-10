import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
const paths = execFileSync(
  "git",
  ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
  { encoding: "utf8" },
)
  .split("\0")
  .filter(Boolean);
const rules = [
  /\bAKIA[A-Z0-9]{16}\b/,
  /\bgh[pousr]_[A-Za-z0-9]{30,}\b/,
  /\bsk-(?:proj-)?[A-Za-z0-9_-]{35,}\b/,
  /\b(?:vcp|sb_secret)_[A-Za-z0-9_-]{25,}\b/,
  /\beyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\b/,
  /postgres(?:ql)?:\/\/[^\s"'<>]*:[^\s"'<>]+@[^\s"'<>]*(?:neon\.tech|supabase\.(?:co|com)|rds\.amazonaws\.com)/,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
];
const machinePath =
  /(?:[A-Z]:[\\/](?:Users|Documents and Settings)[\\/]|\/(?:Users|home)\/)[A-Za-z0-9_.-]+[\\/]/;
const findings: string[] = [];
for (const path of paths) {
  if (!/\.(ts|tsx|js|mjs|json|md|yml|yaml|ps1|sh|example|txt|sql)$/.test(path))
    continue;
  const text = readFileSync(path, "utf8");
  if (rules.some((rule) => rule.test(text)) || machinePath.test(text))
    findings.push(path);
}
if (findings.length) {
  console.error("Potential secrets detected in:", findings.join(", "));
  process.exitCode = 1;
} else
  console.log(
    `PASS: scanned ${paths.length} submitted file paths; no supported credential/private-key patterns found. .env.local is ignored. This is a best-effort pattern scan, not a security certification.`,
  );
