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

// As in the original study: run 1 is reported separately (cold caches, ISR
// first render); median and average are computed over runs 2-5.
function summarize(values) {
  if (!values.length) return null;

  return {
    firstRun: values[0],
    median: median(values.slice(1)),
    average: average(values.slice(1)),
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

function readAudits(pageType, auditType) {
  // Sort numerically by run number so run 10 does not come before run 2.
  const files = glob
    .sync("benchmark-output/" + pageType + "*-audit.json")
    .filter((f) => /-\d+-audit\.json$/.test(f))
    .sort((a, b) => runNumber(a) - runNumber(b));

  const audits = files.map((f) => fs.readFileSync(f)).map((d) => JSON.parse(d));

  return audits.map((a) => a["audits"][auditType]["numericValue"]);
}

function runNumber(file) {
  return Number(file.match(/-(\d+)-audit\.json$/)[1]);
}

function range(n, customizer = (i) => i) {
  return Array.from(Array(n), (_, i) => customizer(i));
}

module.exports = { getReportsConfiguration, printCSV, printTable, readAudits };
