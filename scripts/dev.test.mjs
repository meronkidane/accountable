import { spawnSync } from "node:child_process";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { NO_NETWORK, WIFI_NEEDS_LOCAL, networkAddresses, wifiLines, wifiRefusal } from "./dev.mjs";
import { ROOT, SAME_ORIGIN, devServer } from "./setup.mjs";

const lan = (address) => ({ address, family: "IPv4", internal: false });

describe("the Wi-Fi option", () => {
  it("refuses without --local, in C11's words, so the shared data stays off the network", () => {
    expect(wifiRefusal({ wifi: true, local: false })).toBe(
      "The Wi-Fi option works only with npm run dev:local, so the shared data stays off the network.",
    );
    expect(wifiRefusal({ wifi: true, local: true })).toBeNull();
    expect(wifiRefusal({ wifi: false, local: false })).toBeNull();
  });

  it("makes npm run dev -- --wifi stop before starting anything", () => {
    const run = spawnSync(process.execPath, [path.join(ROOT, "scripts", "dev.mjs"), "--wifi"], {
      cwd: ROOT,
      encoding: "utf8",
      timeout: 10_000,
    });
    expect(run.status).toBe(1);
    expect(run.stderr.trim()).toBe(WIFI_NEEDS_LOCAL);
  });

  it("finds one address per IPv4 network, leaving out loopback, IPv6 and link-local addresses", () => {
    const addresses = networkAddresses({
      lo0: [
        { address: "127.0.0.1", family: "IPv4", internal: true },
        { address: "::1", family: "IPv6", internal: true },
      ],
      en0: [lan("192.168.1.20"), { address: "fe80::1c2b:3a4d", family: "IPv6", internal: false }],
      en5: [lan("10.0.0.7"), lan("169.254.10.2")],
      bridge0: [lan("192.168.1.20")],
    });
    expect(addresses).toEqual(["192.168.1.20", "10.0.0.7"]);
    expect(wifiLines(addresses, 5173)).toEqual([
      "On a phone or tablet on the same Wi-Fi, open http://192.168.1.20:5173",
      "On a phone or tablet on the same Wi-Fi, open http://10.0.0.7:5173",
    ]);
  });

  it("says so when the computer has no network address to offer", () => {
    expect(networkAddresses({ lo0: [{ address: "127.0.0.1", family: "IPv4", internal: true }] })).toEqual([]);
    expect(NO_NETWORK).toBe("No Wi-Fi or network connection found.");
  });
});

describe("Vite's server", () => {
  it("listens on this computer alone without the Wi-Fi option, and signs in at Supabase's address", () => {
    const server = devServer({ wifi: false, apiPort: 8765, supabaseUrl: "http://127.0.0.1:8766" });
    expect(server.host).toBe("127.0.0.1");
    expect(server.proxy).toEqual({ "/api": "http://127.0.0.1:8765" });
    expect(server.supabaseUrl).toBe("http://127.0.0.1:8766");
  });

  it("with it, listens on every address and passes the API and sign-in on to 127.0.0.1", () => {
    const server = devServer({ wifi: true, apiPort: 8765, supabaseUrl: "http://127.0.0.1:8766" });
    expect(server.host).toBe("0.0.0.0");
    expect(server.proxy).toEqual({
      "/api": { target: "http://127.0.0.1:8765", changeOrigin: true },
      "/auth/v1": { target: "http://127.0.0.1:8766", changeOrigin: true },
    });
    expect(server.supabaseUrl).toBe(SAME_ORIGIN);
  });
});
