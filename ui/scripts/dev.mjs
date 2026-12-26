import { spawn } from "node:child_process";
import path from "node:path";

const rootDir = process.cwd();
const tsxCli = path.join(rootDir, "node_modules", "tsx", "dist", "cli.mjs");
const viteCli = path.join(rootDir, "node_modules", "vite", "bin", "vite.js");

const server = spawn(process.execPath, [tsxCli, "watch", "server/index.ts"], {
  stdio: ["pipe", "inherit", "inherit"],
});

const client = spawn(process.execPath, [viteCli], {
  stdio: ["pipe", "inherit", "inherit"],
});

function shutdown() {
  server.kill();
  client.kill();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
