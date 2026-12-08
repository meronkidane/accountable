import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

import {
  LOCKFILE_MARGIN_MS,
  afterFailedInstall,
  browserFolder,
  commandFor,
  ensureWebKit,
  loadSettings,
  missingSetting,
  needsInstall,
  nodeProblem,
  uvProblem,
} from "./setup.mjs";

describe("nodeProblem", () => {
  it("accepts Node 24 and later", () => {
    expect(nodeProblem("24.0.0")).toBeNull();
    expect(nodeProblem("26.13.0")).toBeNull();
    expect(nodeProblem("v26.13.0")).toBeNull();
  });

  it("explains an older Node and where to get a new one", () => {
    const message = nodeProblem("22.11.0");
    expect(message).toContain("Node 24 or later");
    expect(message).toContain("22.11.0");
    expect(message).toContain("https://nodejs.org");
  });
});

describe("uvProblem", () => {
  it("is happy when uv is there", () => {
    expect(uvProblem(true)).toBeNull();
  });

  it("says uv is missing and how to get it", () => {
    const message = uvProblem(false);
    expect(message).toContain("needs uv");
    expect(message).toContain("https://docs.astral.sh/uv");
  });
});

describe("needsInstall", () => {
  const base = { hasNodeModules: true, lockTime: 100_000, installedTime: 100_000 };

  it("installs when node_modules is missing", () => {
    expect(needsInstall({ ...base, hasNodeModules: false })).toBe(true);
  });

  it("installs when the hidden lockfile is missing", () => {
    expect(needsInstall({ ...base, installedTime: null })).toBe(true);
  });

  it("installs when the lockfile is more than the margin newer", () => {
    expect(needsInstall({ ...base, installedTime: base.lockTime - LOCKFILE_MARGIN_MS - 1 })).toBe(true);
  });

  it("skips on a tie", () => {
    expect(needsInstall(base)).toBe(false);
  });

  it("skips on a gap within the margin, as npm's own writes leave", () => {
    expect(needsInstall({ ...base, installedTime: base.lockTime - 0.5 })).toBe(false);
    expect(needsInstall({ ...base, installedTime: base.lockTime - LOCKFILE_MARGIN_MS })).toBe(false);
  });

  it("skips when the hidden lockfile is the newer one", () => {
    expect(needsInstall({ ...base, installedTime: base.lockTime + 5000 })).toBe(false);
  });
});

describe("afterFailedInstall", () => {
  it("warns and carries on with node_modules present", () => {
    const next = afterFailedInstall(true);
    expect(next.stop).toBe(false);
    expect(next.message).toContain("carrying on");
  });

  it("stops when there's nothing installed", () => {
    expect(afterFailedInstall(false).stop).toBe(true);
  });
});

describe("commandFor", () => {
  it("runs npm through cmd.exe on Windows", () => {
    expect(commandFor("npm", ["install"], "win32")).toEqual(["cmd.exe", ["/d", "/s", "/c", "npm", "install"]]);
  });

  it("runs commands directly elsewhere", () => {
    expect(commandFor("npm", ["install"], "darwin")).toEqual(["npm", ["install"]]);
    expect(commandFor("uv", ["sync"], "win32")).toEqual(["uv", ["sync"]]);
  });
});

describe("missingSetting", () => {
  const filled = { SUPABASE_URL: "https://project.supabase.co", SUPABASE_PUBLISHABLE_KEY: "publishable-key" };

  it("is happy when both Supabase settings are there", () => {
    expect(missingSetting(filled)).toBeNull();
  });

  it("names a missing SUPABASE_URL and where to find it", () => {
    const message = missingSetting({ ...filled, SUPABASE_URL: undefined });
    expect(message).toContain("SUPABASE_URL isn't set");
    expect(message).toContain("Project URL");
    expect(message).toContain("Connect");
  });

  it("names a missing publishable key and where to find it", () => {
    const message = missingSetting({ ...filled, SUPABASE_PUBLISHABLE_KEY: "" });
    expect(message).toContain("SUPABASE_PUBLISHABLE_KEY isn't set");
    expect(message).toContain("API Keys");
  });

  it("counts a blank value as missing", () => {
    expect(missingSetting({ ...filled, SUPABASE_URL: "  " })).toContain("SUPABASE_URL");
  });

  it("doesn't ask for DATABASE_URL, which falls back to a local file", () => {
    expect(missingSetting({ ...filled, DATABASE_URL: undefined })).toBeNull();
  });
});

describe("loadSettings", () => {
  const folder = mkdtempSync(path.join(tmpdir(), "accountable-settings-"));
  const names = ["ACCOUNTABLE_SETTING_FROM_FILE", "ACCOUNTABLE_SETTING_ALREADY_SET"];

  afterEach(() => {
    for (const name of names) delete process.env[name];
  });
  afterAll(() => rmSync(folder, { recursive: true, force: true }));

  it("reads a settings file, letting what's already in the environment win", () => {
    const file = path.join(folder, "settings");
    writeFileSync(file, names.map((name) => `${name}=from-file`).join("\n"));
    process.env.ACCOUNTABLE_SETTING_ALREADY_SET = "from-environment";
    loadSettings(file);
    expect(process.env.ACCOUNTABLE_SETTING_FROM_FILE).toBe("from-file");
    expect(process.env.ACCOUNTABLE_SETTING_ALREADY_SET).toBe("from-environment");
  });

  it("carries on when there's no file", () => {
    expect(() => loadSettings(path.join(folder, "missing"))).not.toThrow();
  });
});

describe("ensureWebKit", () => {
  const DRY_RUN = "WebKit 27.2 (playwright webkit v2370)\n  Install location:    /cache/ms-playwright/webkit-2370\n";

  /** Stands in for running Playwright: the dry run prints where WebKit goes, and an install succeeds. */
  function playwright() {
    return vi.fn((_command, args) => (args.includes("--dry-run") ? { status: 0, stdout: DRY_RUN } : { status: 0 }));
  }

  it("reads where Playwright keeps WebKit from its dry run", () => {
    expect(browserFolder(DRY_RUN)).toBe("/cache/ms-playwright/webkit-2370");
    expect(browserFolder("nothing useful")).toBeNull();
  });

  it("fetches nothing when WebKit is already there", () => {
    const run = playwright();
    ensureWebKit({ exists: () => true, run });
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("fetches WebKit when it's missing, and says it needs the internet that once", () => {
    const run = playwright();
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    ensureWebKit({ exists: () => false, run });
    expect(run).toHaveBeenCalledTimes(2);
    expect(run.mock.calls[1][1]).toEqual([expect.stringContaining("cli.js"), "install", "webkit"]);
    expect(log.mock.calls[0][0]).toContain("needs an internet connection, the first time only");
  });
});
