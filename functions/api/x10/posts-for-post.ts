import { getPostsForLargePost } from "../../../content";

// 10x variant of /api/posts for the post page: 10x as long posts.
// Same work as the original endpoint (generate + serialize all posts).
export function onRequest() {
  return new Response(JSON.stringify(getPostsForLargePost(), null, 2), {
    status: 200,
    headers: {
      "content-type": "application/json",
      "cache-control": "max-age=3600",
    },
  });
}
