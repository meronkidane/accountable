import { describe, expect, it } from "vitest";

import { STAND_IN_PUBLISHABLE_KEY } from "./auth-stand-in.mjs";
import { sqlitePath, sqliteUrl } from "./setup.mjs";
import { MAX_WORKERS, NO_SUPABASE, chooseWorkers, stackFor, testEnv, unsafeTestDatabase } from "./test-plan.mjs";

const RUN = "sqlite:////tmp/run/test.db";

describe("chooseWorkers", () => {
  it("uses 6 workers on 10 cores, the most that still made the tests faster", () => {
    expect(chooseWorkers({ cores: 10, memoryGb: 32 })).toBe(6);
  });

  it("scales down with fewer cores", () => {
    expect(chooseWorkers({ cores: 8, memoryGb: 32 })).toBe(4);
    expect(chooseWorkers({ cores: 4, memoryGb: 32 })).toBe(2);
    expect(chooseWorkers({ cores: 2, memoryGb: 32 })).toBe(1);
  });

  it("scales down with less memory, whatever the cores", () => {
    expect(chooseWorkers({ cores: 16, memoryGb: 8 })).toBe(4);
    expect(chooseWorkers({ cores: 16, memoryGb: 6 })).toBe(2);
  });

  it("allows for WebKit, which needs more memory than Chrome", () => {
    expect(chooseWorkers({ cores: 16, memoryGb: 8, webkit: true })).toBe(2);
    expect(chooseWorkers({ cores: 16, memoryGb: 13, webkit: true })).toBe(6);
    expect(chooseWorkers({ cores: 10, memoryGb: 32, webkit: true })).toBe(6);
  });

  it("always keeps one worker, however small the machine", () => {
    expect(chooseWorkers({ cores: 1, memoryGb: 2 })).toBe(1);
  });

  it("never goes past the ports set aside for workers", () => {
    expect(chooseWorkers({ cores: 256, memoryGb: 1024 })).toBe(MAX_WORKERS);
  });

  it("lets a chosen number win, for a run on a busy machine", () => {
    expect(chooseWorkers({ cores: 10, memoryGb: 32, requested: "2" })).toBe(2);
  });

  it.each(["0", "-1", "1.5", "lots", "65"])("refuses a chosen number of %s", (requested) => {
    expect(() => chooseWorkers({ cores: 10, memoryGb: 32, requested })).toThrow("ACCOUNTABLE_TEST_WORKERS");
  });
});

describe("stackFor", () => {
  it("gives each worker its own ports, stand-in and database", () => {
    const first = stackFor(0, RUN);
    const second = stackFor(1, RUN);
    for (const key of ["webPort", "apiPort", "authPort", "copyWebPort", "copyApiPort", "database", "databaseUrl"]) {
      expect(first[key]).not.toBe(second[key]);
    }
  });

  it("starts the stand-ins' ports at 9000", () => {
    expect(stackFor(0, RUN).authPort).toBe(9000);
    expect(stackFor(5, RUN).authPort).toBe(9005);
  });

  it("keeps every worker's database in the run's temporary folder", () => {
    const stack = stackFor(3, RUN);
    expect(stack.database).toBe("/tmp/run/worker-3/test.db");
    expect(stack.databaseUrl).toBe("sqlite:////tmp/run/worker-3/test.db");
  });

  it("never lets one range of ports reach another, even at the most workers", () => {
    const ports = (index) => Object.values(stackFor(index, RUN)).filter((value) => typeof value === "number");
    const all = Array.from({ length: MAX_WORKERS }, (_, index) => ports(index)).flat();
    expect(new Set(all).size).toBe(all.length);
    expect(all).not.toContain(5173);
    expect(all).not.toContain(8765);
  });
});

describe("testEnv", () => {
  const real = {
    PATH: "/usr/bin",
    HOME: "/home/someone",
    DATABASE_URL: "postgresql://postgres.project@aws-0-us-east-1.pooler.supabase.com:5432/postgres",
    SUPABASE_URL: "https://project.supabase.co",
    SUPABASE_PUBLISHABLE_KEY: "real-publishable-key",
    SUPABASE_SECRET_KEY: "real-secret-key",
    ACCOUNTABLE_DB: "data/accountable.db",
  };

  it("replaces every real setting, a Supabase DATABASE_URL included, with test values", () => {
    const env = testEnv(real, "/tmp/run/test.db");
    expect(env.DATABASE_URL).toBe("sqlite:////tmp/run/test.db");
    expect(env.SUPABASE_URL).toBe(NO_SUPABASE);
    expect(env.SUPABASE_PUBLISHABLE_KEY).toBe(STAND_IN_PUBLISHABLE_KEY);
    expect(env).not.toHaveProperty("SUPABASE_SECRET_KEY");
    expect(env).not.toHaveProperty("ACCOUNTABLE_DB");
    expect(JSON.stringify(env)).not.toMatch(/supabase\.(co|com)|real-/);
  });

  it("puts in the test values when nothing real was set", () => {
    const env = testEnv({ PATH: "/usr/bin" }, "/tmp/run/test.db");
    expect(env.SUPABASE_URL).toBe(NO_SUPABASE);
    expect(env.DATABASE_URL).toBe("sqlite:////tmp/run/test.db");
  });

  it("keeps everything else in the shell, and leaves what it was given alone", () => {
    const env = testEnv(real, "/tmp/run/test.db");
    expect(env.PATH).toBe("/usr/bin");
    expect(env.HOME).toBe("/home/someone");
    expect(real.SUPABASE_URL).toBe("https://project.supabase.co");
  });

  it("points nowhere on the internet", () => {
    expect(new URL(testEnv(real, "/tmp/run/test.db").SUPABASE_URL).hostname).toBe("127.0.0.1");
  });
});

describe("sqliteUrl and sqlitePath", () => {
  it("go there and back for an absolute path", () => {
    expect(sqliteUrl("/tmp/run/test.db")).toBe("sqlite:////tmp/run/test.db");
    expect(sqlitePath(sqliteUrl("/tmp/run/test.db"))).toBe("/tmp/run/test.db");
  });

  it("read a relative path from where the command runs, as SQLAlchemy does", () => {
    expect(sqlitePath("sqlite:///data/accountable.db")).toBe(`${process.cwd()}/data/accountable.db`);
  });

  it.each([undefined, "", "postgresql://user@host/db", "sqlite://", "sqlite:///:memory:"])(
    "find no file in %s",
    (url) => {
      expect(sqlitePath(url)).toBeNull();
    },
  );
});

describe("unsafeTestDatabase", () => {
  const root = "/project";

  it("accepts a SQLite file outside data/", () => {
    expect(unsafeTestDatabase("sqlite:////tmp/run/test.db", root)).toBeNull();
  });

  it("refuses a SQLite file in data/, where real data lives", () => {
    expect(unsafeTestDatabase("sqlite:////project/data/accountable.db", root)).toContain("real data");
    expect(unsafeTestDatabase("sqlite:////project/data/elsewhere/x.db", root)).toContain("real data");
  });

  it.each([undefined, "postgresql://user@pooler.supabase.com:5432/postgres", "sqlite:///:memory:"])(
    "refuses %s, which isn't a SQLite file",
    (url) => {
      expect(unsafeTestDatabase(url, root)).toContain("Refusing");
    },
  );
});
