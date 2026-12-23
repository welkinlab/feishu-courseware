import { execFileSync, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { PrismaClient } from "@prisma/client";

const root = process.cwd();
const baseUrl = "http://127.0.0.1:3100";
const databasePath = resolve(root, "data/e2e.sqlite");
const databaseUrl = `file:${databasePath}`;
const prismaBinary = resolve(
  root,
  "node_modules/.bin",
  process.platform === "win32" ? "prisma.cmd" : "prisma",
);
const nextBinary = resolve(
  root,
  "node_modules/.bin",
  process.platform === "win32" ? "next.cmd" : "next",
);

const env = {
  ...process.env,
  DATABASE_URL: databaseUrl,
  NODE_ENV: "development",
  SITE_ORIGIN: baseUrl,
  DEMO_OTP: "true",
  OTP_PEPPER: ["e2e", "only", "pepper"].join("-"),
  TRUST_PROXY: "false",
  FEISHU_APP_ID: "",
  FEISHU_APP_SECRET: "",
  FEISHU_ARTICLES_TTL_MS: "300000",
};

function removeDatabaseFiles() {
  for (const suffix of ["", "-journal", "-wal", "-shm"]) {
    rmSync(`${databasePath}${suffix}`, { force: true });
  }
}

function prepareDatabase() {
  mkdirSync(resolve(root, "data"), { recursive: true });
  removeDatabaseFiles();
  execFileSync(prismaBinary, ["db", "push", "--skip-generate"], {
    env,
    stdio: "pipe",
  });
}

async function seedUsers() {
  const prisma = new PrismaClient({
    datasources: { db: { url: databaseUrl } },
  });
  const now = BigInt(Date.now());
  const users = [
    { phone: "13800138000", role: "ADMIN" },
    { phone: "13900139000", role: "READER" },
  ];

  try {
    for (const user of users) {
      await prisma.user.upsert({
        where: { phone: user.phone },
        update: {
          role: user.role,
          disabledAt: null,
          updatedAt: now,
        },
        create: {
          id: randomUUID(),
          phone: user.phone,
          role: user.role,
          createdAt: now,
          updatedAt: now,
        },
      });
    }
  } finally {
    await prisma.$disconnect();
  }
}

function startServer() {
  const server = spawn(
    nextBinary,
    ["dev", "-p", "3100", "-H", "127.0.0.1"],
    {
      env,
      detached: process.platform !== "win32",
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  server.stdout.pipe(process.stdout);
  server.stderr.pipe(process.stderr);
  return server;
}

async function waitForServer(server) {
  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) {
      throw new Error(`Next 服务提前退出，退出码 ${server.exitCode}`);
    }
    try {
      const response = await fetch(baseUrl);
      if (response.ok) return;
    } catch {
      // 服务尚未监听
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 500));
  }
  throw new Error("等待 Next 服务启动超时");
}

function stopServer(server) {
  if (!server || server.exitCode !== null) return;
  try {
    process.kill(
      process.platform === "win32" ? server.pid : -server.pid,
      "SIGTERM",
    );
  } catch {
    // 进程可能已经退出
  }
}

async function runEgo() {
  const source = readFileSync(
    resolve(root, "test/e2e/courseware.e2e.mjs"),
    "utf8",
  );
  const child = spawn("ego-browser", ["nodejs"], {
    stdio: ["pipe", "inherit", "inherit"],
  });
  child.stdin.end(source);

  const code = await new Promise((resolveExit, reject) => {
    child.on("error", reject);
    child.on("exit", (exitCode) => resolveExit(exitCode ?? 1));
  });
  if (code !== 0) throw new Error(`ego-browser 退出码 ${code}`);
}

let server;
try {
  prepareDatabase();
  await seedUsers();
  server = startServer();
  await waitForServer(server);
  await runEgo();
} finally {
  stopServer(server);
  removeDatabaseFiles();
}
