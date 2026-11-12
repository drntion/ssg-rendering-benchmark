// Builds the CSR variant into dist/csr:
//   dist/csr/app.js                     client bundle (templates + fetch logic)
//   dist/csr/posts/index.html           empty app shell
//   dist/csr/posts/<id>/index.html      same empty app shell for every route
//
// Methodology note: the shell is written to the same route paths the SSG
// variant uses (dist/vanilla/posts/...), so both are served by the static host
// in exactly the same way. No rewrite rules or edge functions sit in front of
// the shell, so differences in the measurements come from the rendering
// strategy and not from the delivery path.
import fs from "fs/promises";
import path from "path";
import mkdirp from "mkdirp";
import { build } from "esbuild";
import { getPosts, getPostsForLargePost } from "../content";
import { createDirectory, measure } from "../ssg/utils";

const GENERATOR_NAME = "csr";
const BASE = "/csr/posts/";

// The shell repeats the <head> of templates/vanilla.ts baseTemplate, but its
// <body> is empty: in CSR nothing is painted until the client has fetched the
// data and rendered it.
function shellTemplate(base = BASE) {
  return `<!DOCTYPE html>
  <html lang="en">
    <head>
      <meta charset="UTF-8" />
      <meta content="width=device-width, initial-scale=1.0" name="viewport" />
      <base href="${base}" />
      <title>Posts</title>
      <script type="module" src="/csr/app.js"></script>
    </head>
    <body></body>
  </html>`;
}

async function run(amountOfPosts?: number) {
  const outputPath = path.join(process.cwd(), "dist", GENERATOR_NAME);
  const postsPath = path.join(outputPath, "posts");

  await createDirectory(outputPath);
  await createDirectory(postsPath);

  const posts = getPosts(amountOfPosts);

  return measure(async () => {
    await build({
      entryPoints: [path.join(__dirname, "client.ts")],
      outfile: path.join(outputPath, "app.js"),
      bundle: true,
      format: "esm",
      minify: true,
      target: "es2020",
      logLevel: "warning",
    });

    const shell = shellTemplate();

    await fs.writeFile(path.join(postsPath, "index.html"), shell);

    for (const post of posts) {
      const postPath = path.join(postsPath, post.id.toString());

      await mkdirp(postPath);
      await fs.writeFile(path.join(postPath, "index.html"), shell);
    }

    // 10x content variant: same shell and same app.js, served under /x10/csr/.
    // Only the <base> differs; the client picks the 10x API from the path.
    const largePostsPath = path.join(process.cwd(), "dist", "x10", GENERATOR_NAME, "posts");
    const largeShell = shellTemplate("/x10" + BASE);

    await createDirectory(largePostsPath);
    await fs.writeFile(path.join(largePostsPath, "index.html"), largeShell);

    for (const post of getPostsForLargePost()) {
      const postPath = path.join(largePostsPath, post.id);

      await mkdirp(postPath);
      await fs.writeFile(path.join(postPath, "index.html"), largeShell);
    }
  });
}

async function runOnce() {
  const elapsedTime = await run();

  console.log(
    `${GENERATOR_NAME} built in ${elapsedTime.toFixed(2)} milliseconds.`
  );
}

if (require.main === module) {
  runOnce();
}

export { run };
