import { Pool } from "pg";
const globalDb = globalThis as unknown as { jurnyPool?: Pool };
function connectionString() {
  if (!process.env.DATABASE_URL) return undefined;
  const url = new URL(process.env.DATABASE_URL);
  // Keep certificate and hostname verification explicit across pg versions.
  if (
    process.env.VERCEL ||
    ["require", "verify-ca", "prefer"].includes(
      url.searchParams.get("sslmode") || "",
    )
  )
    url.searchParams.set("sslmode", "verify-full");
  return url.toString();
}
export const db =
  globalDb.jurnyPool ??
  new Pool({
    connectionString: connectionString(),
    max: process.env.VERCEL ? 2 : 8,
    connectionTimeoutMillis: 10000,
    idleTimeoutMillis: 5000,
    statement_timeout: 15000,
    allowExitOnIdle: true,
  });
if (process.env.NODE_ENV !== "production") globalDb.jurnyPool = db;
// A database restart must not crash the web server or the durable worker because
// an idle pooled connection closed. Active queries still fail visibly and retry.
db.on("error", (error) =>
  console.error("Idle database connection closed:", error.name),
);
