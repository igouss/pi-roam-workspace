import { spawnSync } from "node:child_process";
import { cp, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const EXCLUDED_ROOT = new Set(["node_modules", ".git", "docs", "spec", "scripts"]);

async function stageRepo(): Promise<string> {
  const stagedDir = await mkdtemp(join(tmpdir(), "pi-roam-workspace-page-"));
  const entries = await readdir(REPO_ROOT);
  for (const name of entries) {
    if (EXCLUDED_ROOT.has(name)) {
      continue;
    }
    await cp(join(REPO_ROOT, name), join(stagedDir, name), {
      recursive: true,
      filter: (source) => !source.includes(`${join("test", "fixtures")}`),
    });
  }
  return stagedDir;
}

async function main(): Promise<void> {
  const stagedDir = await stageRepo();
  try {
    const testFiles = (await readdir(join(stagedDir, "test")))
      .filter((name) => name.endsWith(".test.tsx"))
      .sort()
      .map((name) => join(stagedDir, "test", name));

    if (testFiles.length === 0) {
      return;
    }

    const registerUrl = pathToFileURL(
      join(
        REPO_ROOT,
        "node_modules",
        "@earendil-works",
        "pi-roam",
        "dist",
        "src",
        "api",
        "v1",
        "testing-register.js",
      ),
    ).href;

    const result = spawnSync(
      process.execPath,
      [
        "--disable-warning=ExperimentalWarning",
        "--import",
        registerUrl,
        "--test",
        "--test-timeout=120000",
        "--test-force-exit",
        ...testFiles,
      ],
      {
        cwd: REPO_ROOT,
        stdio: "inherit",
        env: {
          ...process.env,
          NODE_PATH: join(REPO_ROOT, "node_modules"),
        },
      },
    );

    process.exitCode = result.status ?? 1;
  } finally {
    await rm(stagedDir, { recursive: true, force: true });
  }
}

main().catch((error: unknown) => {
  process.stderr.write(
    `${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`,
  );
  process.exitCode = 1;
});
