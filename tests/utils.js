const fs = require("fs");
const glob = require("glob");

// Variants in the order they appear in the CSV/LaTeX output.
// The first five rows/columns match the original study; CSR is appended so the
// original columns keep their position.
const VARIANTS = [
  { prefix: "cf-edge", label: "CF SSR" },
  { prefix: "cf-edge-with-isr", label: "CF ISR" },
  { prefix: "cf-vanilla", label: "CF SSG" },
  { prefix: "netlify-vanilla", label: "Netlify SSG" },
  { prefix: "cf-csr", label: "CF CSR" },
  // 10x content variant
  { prefix: "cf-x10-edge", label: "CF SSR 10x" },
  { prefix: "cf-x10-edge-with-isr", label: "CF ISR 10x" },
  { prefix: "cf-x10-vanilla", label: "CF SSG 10x" },
  { prefix: "cf-x10-csr", label: "CF CSR 10x" },
];

function getReportsConfiguration(prefix) {
  return {
    formats: { json: true, html: true, csv: true },
    name: prefix + "-audit",
    directory: "benchmark-output",
    // Test against mobile to throttle connection
    formFactor: "mobile",
  };
}

function printCSV() {
  // Check the output JSON files for possible audits.
  // LCP is printed in addition to the original metrics because for CSR the
  // largest content appears only after client rendering.
  const auditTypes = [
    "first-contentful-paint",
    "server-response-time",
    "interactive",
    "largest-contentful-paint",
    // Transferred bytes, to document how much the 10x content adds on the wire.
    "total-byte-weight",
  ];

  auditTypes.forEach((auditType) => {
    const columns = [];
    const legend = [];

    VARIANTS.forEach(({ prefix, label }) => {
      ["index", "page"].forEach((pageType) => {
        const values = readAudits(`${prefix}-${pageType}-`, auditType);

        if (values.length) {
          columns.push(values);
          legend.push(`${label} ${pageType === "index" ? "index" : "post"}`);
        }
      });
    });

    if (!columns.length) return;

    const letters = columns.map((_, i) => String.fromCharCode(98 + i)); // b, c, ...

    console.log(`\nAudit type: ${auditType}`);
    console.log(
      `Columns: ${letters.map((l, i) => `${l} = ${legend[i]}`).join(", ")}`
    );
    // This output should go to main.tex
    console.log(
      `a,${letters.join(",")}
${range(Math.max(...columns.map((c) => c.length)))
  .map((i) => `${i + 1},${columns.map((c) => c[i]).join(",")}`)
  .join("\n")}`
    );
  });
}

function printTable() {
  const rows = [];

  VARIANTS.forEach(({ prefix, label }) => {
    [
      ["index", "index"],
      ["page", "post"],
    ].forEach(([pageType, name]) => {
      const fcp = summarize(
        readAudits(`${prefix}-${pageType}-`, "first-contentful-paint")
      );
      const srt = summarize(
        readAudits(`${prefix}-${pageType}-`, "server-response-time")
      );

      if (!fcp || !srt) return;

      rows.push(
        `${label} ${name} & ${[
          fcp.firstRun,
          fcp.median,
          fcp.average,
          srt.firstRun,
          srt.median,
          srt.average,
        ]
          .map(Math.round)
          .join(" & ")} \\\\\n`
      );
    });
  });

  console.log(rows.join(""));
}

// Observed values: what the browser actually measured during the (unthrottled)
// page load, before Lighthouse's simulation estimates throttled timings.
// The simulation misjudges CSR, whose first paint waits for the JS -> API
// chain; the observed values do not have that problem but depend on the
// connection of the measuring machine.
// Columns: FCP run 1, median, average | LCP run 1, median, average
function printObservedTable() {
  const rows = [];

  VARIANTS.forEach(({ prefix, label }) => {
    [
      ["index", "index"],
      ["page", "post"],
    ].forEach(([pageType, name]) => {
      const fcp = summarize(
        readMetric(`${prefix}-${pageType}-`, "observedFirstContentfulPaint")
      );
      const lcp = summarize(
        readMetric(`${prefix}-${pageType}-`, "observedLargestContentfulPaint")
      );

      if (!fcp || !lcp) return;

      rows.push(
        `${label} ${name} & ${[
          fcp.firstRun,
          fcp.median,
          fcp.average,
          lcp.firstRun,
          lcp.median,
          lcp.average,
        ]
          .map(Math.round)
          .join(" & ")} \\\\\n`
      );
    });
  });

  console.log("Observed (unthrottled) FCP and LCP:");
  console.log(rows.join(""));
}

// As in the original study: run 1 is reported separately (cold caches, ISR
// first render); median and average are computed over runs 2-5.
// readAudits() returns one slot per run (null if that run is missing), so a
// failed run 1 is reported as missing instead of shifting run 2 into its place.
function summarize(values) {
  if (!values.length) return null;

  const rest = values.slice(1).filter((v) => v != null);

  return {
    firstRun: values[0] == null ? NaN : values[0],
    median: rest.length ? median(rest) : NaN,
    average: rest.length ? average(rest) : NaN,
  };
}

function median(values) {
  // Sort a copy first; the original implementation took the middle element of
  // the unsorted run order, which is not the median.
  const sorted = [...values].sort((a, b) => a - b);
  const amount = sorted.length;

  if (amount % 2) {
    // For example, length is 5 -> pick 2nd from a zero-indexed array
    return sorted[Math.floor(amount / 2)];
  }

  // For example, length is 6 -> pick average of indices 2 and 3
  return (
    (sorted[Math.floor(amount / 2)] + sorted[Math.floor(amount / 2) - 1]) / 2
  );
}

function average(values) {
  const sum = values.reduce((a, b) => a + b, 0);

  return sum / values.length;
}

// Like readAudits(), but reads a value from the "metrics" audit, which holds
// the observed (unthrottled) timings next to the simulated ones.
function readMetric(pageType, metric) {
  return readAudits(pageType, "metrics", (audit) => audit.details.items[0][metric]);
}

function readAudits(pageType, auditType, pick = (audit) => audit["numericValue"]) {
  // Sort numerically by run number so run 10 does not come before run 2.
  const files = glob
    .sync("benchmark-output/" + pageType + "*-audit.json")
    .filter((f) => /-\d+-audit\.json$/.test(f))
    .sort((a, b) => runNumber(a) - runNumber(b));

  if (!files.length) return [];

  const values = range(Math.max(...files.map(runNumber)), () => null);

  files.forEach((f) => {
    values[runNumber(f) - 1] =
      pick(JSON.parse(fs.readFileSync(f))["audits"][auditType]);
  });

  return values;
}

function runNumber(file) {
  return Number(file.match(/-(\d+)-audit\.json$/)[1]);
}

function range(n, customizer = (i) => i) {
  return Array.from(Array(n), (_, i) => customizer(i));
}

module.exports = {
  getReportsConfiguration,
  printCSV,
  printTable,
  printObservedTable,
  readAudits,
};
