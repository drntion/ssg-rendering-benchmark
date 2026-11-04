const autocannon = require("autocannon");

// Deployment URLs (see tests/blog.spec.js). Set NETLIFY_URL=none to skip Netlify.
const CF_URL = process.env.CF_URL || "https://ssg-benchmark.pages.dev";
const NETLIFY_URL =
  process.env.NETLIFY_URL || "https://ssg-benchmark.netlify.app";

// As in the original study, the blog index page of every variant is measured.
// For CSR the index HTML is only a static shell, so the data request the
// browser has to make (the edge API carrying the 100 ms server cost) is
// measured as an additional target.
const targets = [
  ["CF SSR", `${CF_URL}/edge/posts/`],
  ["CF ISR", `${CF_URL}/edge-with-isr/posts/`],
  ["CF SSG", `${CF_URL}/vanilla/posts/`],
  NETLIFY_URL !== "none" && ["Netlify SSG", `${NETLIFY_URL}/vanilla/posts/`],
  ["CF CSR shell", `${CF_URL}/csr/posts/`],
  ["CF CSR API", `${CF_URL}/api/csr/posts`],
].filter(Boolean);

async function main(targets, duration) {
  const results = await Promise.all(
    targets.map(([, url]) => autocannon({ url, duration }))
  );

  const letters = targets.map((_, i) => String.fromCharCode(98 + i)); // b, c, ...

  console.log(
    `Columns: ${letters.map((l, i) => `${l} = ${targets[i][0]}`).join(", ")}`
  );
  console.log(
    `Requests: ${results
      .map((r, i) => `${targets[i][0]} = ${r.requests.total} (${r.non2xx} non-2xx)`)
      .join(", ")}\n`
  );

  function pickRow(key) {
    return results.map((result) => result.latency[key]);
  }

  console.log(`a,${letters.join(",")}
0.001,${pickRow("p0_001").join(",")}
0.01,${pickRow("p0_01").join(",")}
0.1,${pickRow("p0_1").join(",")}
1,${pickRow("p1").join(",")}
2.5,${pickRow("p2_5").join(",")}
10,${pickRow("p10").join(",")}
25,${pickRow("p25").join(",")}
50,${pickRow("p50").join(",")}
75,${pickRow("p75").join(",")}
90,${pickRow("p90").join(",")}
97.5,${pickRow("p97_5").join(",")}
99,${pickRow("p99").join(",")}
99.9,${pickRow("p99_9").join(",")}
99.99,${pickRow("p99_99").join(",")}
99.999,${pickRow("p99_999").join(",")}
100,${pickRow("max").join(",")}
`);
}

main(targets, 30);
