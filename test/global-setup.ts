import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const databasePath = resolve(root, "data/test.sqlite");
const databaseUrl = `file:${databasePath}`;

function removeDatabaseFiles() {
  for (const suffix of ["", "-journal", "-wal", "-shm"]) {
    rmSync(`${databasePath}${suffix}`, { force: true });
  }
}

export default async function setup() {
  mkdirSync(resolve(root, "data"), { recursive: true });
  removeDatabaseFiles();

  const prismaBinary = resolve(
    root,
    "node_modules/.bin",
    process.platform === "win32" ? "prisma.cmd" : "prisma",
  );

  execFileSync(
    prismaBinary,
    ["db", "push", "--skip-generate"],
    {
      env: { ...process.env, DATABASE_URL: databaseUrl },
      stdio: "pipe",
    },
  );

  return async () => {
    removeDatabaseFiles();
  };
}
