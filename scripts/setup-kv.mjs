// Creates the KV namespaces COMMENTS and PAGE_CACHE (production + preview)
// in your own Cloudflare account and writes their IDs into wrangler.toml.
// Requirement: `npx wrangler login` has been run.
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const bindings = ["COMMENTS", "PAGE_CACHE"];

function create(binding, preview) {
  const out = execSync(
    `npx wrangler kv:namespace create ${binding}${preview ? " --preview" : ""}`,
    { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }
  );
  const match = out.match(/id = "([0-9a-f]{32})"/);
  if (!match) {
    throw new Error(`No ID found in wrangler output:\n${out}`);
  }
  return match[1];
}

const entries = bindings.map((binding) => {
  const id = create(binding, false);
  const previewId = create(binding, true);
  console.log(`${binding}: id=${id} preview_id=${previewId}`);
  return `  { binding = "${binding}", id = "${id}", preview_id = "${previewId}" }`;
});

const toml = readFileSync("wrangler.toml", "utf8");
const updated = toml.replace(
  /kv_namespaces = \[[\s\S]*?\n\]/,
  `kv_namespaces = [\n${entries.join(",\n")}\n]`
);
writeFileSync("wrangler.toml", updated);
console.log("\nwrangler.toml updated.");
console.log(
  "Next step: bind both namespaces to the Pages project in the dashboard (see ERWEITERUNG-CSR.md)."
);
