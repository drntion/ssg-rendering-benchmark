// Builds the SSG variant with 10x content into dist/x10/vanilla:
//   posts/index.html       1000 posts (getPostsForLargeIndex)
//   posts/<id>/index.html  posts with 5000 words each (getPostsForLargePost)
// Templates are the same as in ssg/vanilla.ts; only the data differs.
import fs from "fs/promises";
import path from "path";
import mkdirp from "mkdirp";
import { postIndexTemplate, postTemplate } from "../templates/vanilla";
import { getPostsForLargeIndex, getPostsForLargePost } from "../content";
import { createDirectory, measure } from "./utils";

async function run() {
  const outputPath = path.join(process.cwd(), "dist", "x10", "vanilla");
  const postsPath = path.join(outputPath, "posts");

  await createDirectory(outputPath);
  await createDirectory(postsPath);

  const indexPosts = getPostsForLargeIndex();
  const posts = getPostsForLargePost();

  return measure(async () => {
    await fs.writeFile(
      path.join(postsPath, "index.html"),
      postIndexTemplate({ base: "", title: "Posts", posts: indexPosts })
    );

    for (const post of posts) {
      const postPath = path.join(postsPath, post.id);

      await mkdirp(postPath);
      await fs.writeFile(
        path.join(postPath, "index.html"),
        postTemplate({ ...post, base: "/posts/" })
      );
    }
  });
}

if (require.main === module) {
  run().then((elapsedTime) =>
    console.log(`vanilla (10x) built in ${elapsedTime.toFixed(2)} milliseconds.`)
  );
}

export { run };
