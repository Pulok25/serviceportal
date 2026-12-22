import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

// client.js reads a Vite-only env value; substitute it so Node can load the module.
const source = (await readFile(new URL("../src/api/client.js", import.meta.url), "utf8")).replace(
  "import.meta.env.VITE_API_URL",
  '""'
);
const { api, clearApiCache } = await import(`data:text/javascript,${encodeURIComponent(source)}`);

let calls = 0;
globalThis.fetch = async () => {
  calls += 1;
  const n = calls;
  return { ok: true, status: 200, json: async () => ({ n }) };
};

test("concurrent identical GETs share one request", async () => {
  calls = 0;
  const [a, b] = await Promise.all([api("/api/shared"), api("/api/shared")]);
  assert.equal(calls, 1);
  assert.equal(a.n, b.n);
});

test("a mutation invalidates earlier GET responses", async () => {
  calls = 0;
  await api("/api/invoices");
  await api("/api/invoices");
  assert.equal(calls, 1, "second read comes from the short cache");
  await api("/api/auth/logout", { method: "POST" });
  const fresh = await api("/api/invoices");
  assert.equal(calls, 3);
  assert.equal(fresh.n, 3);
});

test("clearApiCache forces a new request", async () => {
  calls = 0;
  await api("/api/parts");
  clearApiCache();
  await api("/api/parts");
  assert.equal(calls, 2);
});

test("job records are never served from cache", async () => {
  calls = 0;
  await api("/api/bookings/1");
  await api("/api/bookings/1");
  assert.equal(calls, 2);
});
