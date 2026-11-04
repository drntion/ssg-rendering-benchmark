// Before running, remember to empty ISR cache!
const { test } = require("@playwright/test");
const { playAudit } = require("playwright-lighthouse");
const playwright = require("playwright");
const { getReportsConfiguration, printCSV, printTable } = require("./utils");
const { range } = require("../utils");

// Deployment URLs. Defaults are the original study's deployments; set these to
// your own deployments (the original ones do not contain the CSR variant).
//   CF_URL=https://<project>.pages.dev NETLIFY_URL=https://<site>.netlify.app
// Set NETLIFY_URL=none to skip the Netlify run.
const CF_URL = process.env.CF_URL || "https://ssg-benchmark.pages.dev";
const NETLIFY_URL =
  process.env.NETLIFY_URL || "https://ssg-benchmark.netlify.app";

const thresholds = {
  performance: 50,
  accessibility: 50,
  "best-practices": 50,
  seo: 50,
  pwa: 10,
};

testSuites("cf", CF_URL, ["vanilla", "edge", "edge-with-isr", "csr"]);
if (NETLIFY_URL !== "none") {
  testSuites("netlify", NETLIFY_URL, ["vanilla"]);
}
test.afterAll(() => {
  printCSV();
  printTable();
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
  await page.goto(`${prefix}/${name}/posts/`);

  await playAudit({
    page,
    thresholds,
    reports: getReportsConfiguration(type + "-" + name + "-index-" + n),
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

  // For CSR the links appear only after client rendering; the locator waits
  // for them automatically, so the same step works for every variant.
  const links = page.locator("a");
  await links.first().click();

  await playAudit({
    page,
    thresholds,
    reports: getReportsConfiguration(type + "-" + name + "-page-" + n),
    port,
  });

  await browser.close();
}
