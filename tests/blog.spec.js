// Before running, remember to empty ISR cache!
const { test } = require("@playwright/test");
const { playAudit } = require("playwright-lighthouse");
const playwright = require("playwright");
const {
  getReportsConfiguration,
  printCSV,
  printTable,
  printObservedTable,
} = require("./utils");
const { range } = require("../utils");

// Deployment URLs. Defaults are the original study's deployments; set these to
// your own deployments (the original ones do not contain the CSR variant).
//   CF_URL=https://<project>.pages.dev NETLIFY_URL=https://<site>.netlify.app
// Set NETLIFY_URL=none to skip the Netlify run.
const CF_URL = process.env.CF_URL || "https://ssg-benchmark.pages.dev";
const NETLIFY_URL =
  process.env.NETLIFY_URL || "https://ssg-benchmark.netlify.app";

// Lighthouse throttling method. "simulate" (default, as in the original study)
// loads the page at full speed and estimates throttled timings afterwards.
// That estimate misjudges client-side rendering, where the first paint waits
// for the JS -> API chain. "devtools" throttles the browser for real with the
// same mobile profile, so that chain is actually measured.
//   THROTTLING=devtools npm run playwright
const THROTTLING = process.env.THROTTLING || "simulate";

const thresholds = {
  performance: 50,
  accessibility: 50,
  "best-practices": 50,
  seo: 50,
  pwa: 10,
};

// Each variant runs with the standard content of the original study and with
// 10x content (served under /x10/). Both sizes alternate inside every round.
testSuites("cf", CF_URL, [
  "vanilla",
  "edge",
  "edge-with-isr",
  "csr",
  "x10/vanilla",
  "x10/edge",
  "x10/edge-with-isr",
  "x10/csr",
]);
if (NETLIFY_URL !== "none") {
  testSuites("netlify", NETLIFY_URL, ["vanilla"]);
}
test.afterAll(() => {
  printCSV();
  printTable();
  printObservedTable();
});

// The idea is to run similar test cases at the same time to avoid
// weirdness related to connectivity as connection speed may vary.
function testSuites(type, prefix, names) {
  range(5).forEach((i) =>
    names.forEach((name) =>
      test(prefix + " - " + name + " audit blog index #" + (i + 1), () =>
        auditBlogIndex(type, prefix, name, i + 1)
      )
    )
  );
  range(5).forEach((i) =>
    names.forEach((name) =>
      test(prefix + " - " + name + " audit blog page #" + (i + 1), () =>
        auditBlogPage(type, prefix, name, i + 1)
      )
    )
  );
}

async function auditBlogIndex(type, prefix, name, n) {
  const port = 9222;
  const browser = await playwright["chromium"].launch({
    args: [`--remote-debugging-port=${port}`],
  });
  const page = await browser.newPage();

  // Lighthouse loads the URL itself. Do not page.goto() it first: that extra
  // request would fill the ISR cache, so run 1 would never measure a cold render.
  await playAudit({
    page,
    url: `${prefix}/${name}/posts/`,
    thresholds,
    opts: { throttlingMethod: THROTTLING },
    reports: getReportsConfiguration(type + "-" + name.replace("/", "-") + "-index-" + n),
    port,
  });

  await browser.close();
}

async function auditBlogPage(type, prefix, name, n) {
  const port = 9223;
  const browser = await playwright["chromium"].launch({
    args: [`--remote-debugging-port=${port}`],
  });
  const page = await browser.newPage();
  await page.goto(`${prefix}/${name}/posts/`);

  // Read the target of the first post link instead of clicking it: a click
  // would request the post page once and fill the ISR cache before Lighthouse
  // measures it. For CSR the links appear only after client rendering; the
  // locator waits for them automatically, so this works for every variant.
  const href = await page.locator("a").first().getAttribute("href");
  // The templates link to "./<id>" without a trailing slash. For static files
  // Cloudflare Pages answers that with a 308 redirect to "./<id>/", which adds
  // one extra request to SSG and CSR but not to the edge routes. Measure every
  // variant at its final URL (all answer "/<id>/" with 200), so the comparison
  // is not skewed by the redirect.
  const target = new URL(href, page.url());
  if (!target.pathname.endsWith("/")) target.pathname += "/";
  const url = target.href;
  await page.goto("about:blank");

  await playAudit({
    page,
    url,
    thresholds,
    opts: { throttlingMethod: THROTTLING },
    reports: getReportsConfiguration(type + "-" + name.replace("/", "-") + "-page-" + n),
    port,
  });

  await browser.close();
}
