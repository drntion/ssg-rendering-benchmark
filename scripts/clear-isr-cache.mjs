// Clears the ISR cache (all keys in the production PAGE_CACHE namespace),
// so that the first measurement run really hits an empty cache.
// Run before every measurement, as described in the README of [10].
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

const toml = readFileSync("wrangler.toml", "utf8");
const match = toml.match(/binding = "PAGE_CACHE", id = "([0-9a-f]{32})"/);
if (!match) {
  throw new Error("No PAGE_CACHE ID found in wrangler.toml.");
}
const namespaceId = match[1];

const run = (cmd) =>
  execSync(cmd, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });

const listOutput = run(`npx wrangler kv:key list --namespace-id ${namespaceId}`);
const keys = JSON.parse(listOutput.slice(listOutput.indexOf("[")));

if (keys.length === 0) {
  console.log("ISR cache is already empty.");
}
for (const { name } of keys) {
  run(`npx wrangler kv:key delete --namespace-id ${namespaceId} "${name}"`);
  console.log(`Deleted: ${name}`);
}

const remaining = JSON.parse(
  (() => {
    const out = run(`npx wrangler kv:key list --namespace-id ${namespaceId}`);
    return out.slice(out.indexOf("["));
  })()
);
console.log(`Keys left in PAGE_CACHE: ${remaining.length}`);
