import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { availableParallelism, tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

/**
 * Runs the browser tests, each run with its own port, database and files.
 * With no arguments, or only `--project`, the suite is split into parts that
 * run at the same time; with any others it's one run, passed on to Playwright.
 */
const PARTS_PER_BROWSER = 3;
const BROWSERS = ["chromium", "firefox"];

const args = process.argv.slice(2);
const children = new Set();
let interrupted;
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => {
  interrupted ??= signal;
  for (const child of children) child.kill(signal);
});

/** Asks the OS for an available port; Playwright then starts its own server on it. */
async function freePort() {
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const { port } = server.address();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return port;
}

/** Starts one Playwright run. `up` settles once its server answers (or the run ends); `done` gives its exit status. */
async function start(playwrightArgs, onOutput) {
  const port = await freePort();
  const directory = await mkdtemp(join(tmpdir(), "notion-task-manager-e2e-"));
  const child = spawn(process.execPath, ["node_modules/@playwright/test/cli.js", "test", ...playwrightArgs], {
    stdio: onOutput ? ["ignore", "pipe", "pipe"] : "inherit",
    env: { ...process.env, E2E_PORT: String(port), E2E_TEST_DIR: directory },
  });
  children.add(child);
  let ended = false;
  if (onOutput) for (const stream of [child.stdout, child.stderr]) stream.setEncoding("utf8").on("data", onOutput);
  const done = new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("close", (code, signal) => resolve(code ?? (signal ? 1 : 0)));
  }).finally(() => {
    ended = true;
    children.delete(child);
    return rm(directory, { recursive: true, force: true });
  });
  const up = (async () => {
    while (!ended) {
      if (await fetch(`http://127.0.0.1:${port}/`, { redirect: "manual" }).then(() => true, () => false)) return;
      await sleep(100);
    }
  })();
  return { up, done };
}

async function runParts(browsers) {
  const queue = browsers.flatMap((browser) =>
    Array.from({ length: PARTS_PER_BROWSER }, (_, i) => ({ browser, shard: `${i + 1}/${PARTS_PER_BROWSER}` })),
  );
  // Each part is a server and a browser.
  const limit = Math.max(1, Math.min(queue.length, Math.floor(availableParallelism() / 1.5)));
  console.log(`Running ${queue.length} parts, up to ${limit} at a time; each part's results show when it ends.`);
  const failed = [];
  // Servers start one after another: each rewrites `.react-router/types` as it starts, and two at once can crash.
  let starting = Promise.resolve();
  const worker = async () => {
    for (let part = queue.shift(); part && !interrupted; part = queue.shift()) {
      const name = `${part.browser} ${part.shard}`;
      const began = Date.now();
      let output = "";
      const started = starting.then(() => start([`--project=${part.browser}`, `--shard=${part.shard}`], (text) => (output += text)));
      starting = started.then(({ up }) => up);
      const status = await (await started).done;
      if (status !== 0) failed.push(name);
      const shown = output.split("\n").filter((line) => !line.startsWith("[WebServer]") || status !== 0).join("\n").trim();
      console.log(`\n=== ${name}: ${status === 0 ? "passed" : "FAILED"} in ${Math.round((Date.now() - began) / 1000)}s\n${shown}`);
    }
  };
  await Promise.all(Array.from({ length: limit }, worker));
  console.log(failed.length ? `\nFailed parts: ${failed.join(", ")}` : "\nEvery part passed.");
  return failed.length || interrupted ? 1 : 0;
}

const projects = args.map((arg) => /^--project=(.+)$/.exec(arg)?.[1]);
const status = projects.every((project) => BROWSERS.includes(project))
  ? await runParts(projects.length ? [...new Set(projects)] : BROWSERS)
  : await (await start(args)).done;
process.exitCode = interrupted === "SIGINT" ? 130 : interrupted === "SIGTERM" ? 143 : status;
