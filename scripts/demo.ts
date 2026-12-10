import { spawn } from "node:child_process";
const port = process.env.APP_PORT || "3001";
const children = [
  spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "dev",
      "--hostname",
      "127.0.0.1",
      "--port",
      port,
    ],
    { stdio: "inherit", windowsHide: true },
  ),
  spawn(process.execPath, ["--import", "tsx", "scripts/worker.ts"], {
    stdio: "inherit",
    windowsHide: true,
  }),
];
let stopping = false;
function stop() {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
for (const child of children)
  child.on("exit", (code) => {
    if (!stopping) {
      console.error(
        `Demo process exited (${code}). Stop any existing server on port ${port}, or set APP_PORT.`,
      );
      stop();
      process.exitCode = code || 0;
    }
  });
console.log(`Jurny reviewer demo: http://127.0.0.1:${port}`);
