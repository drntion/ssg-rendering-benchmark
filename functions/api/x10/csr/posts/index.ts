// 10x content variant: copy of functions/api/csr/posts/index.ts; only the data endpoint and base differ.
import type { Post } from "../../../../../types";

// Data endpoint for the CSR index page.
// It performs the same server-side work as functions/edge/posts/index.ts
// (fetch posts + fixed 100 ms delay), but returns JSON instead of HTML.
export async function onRequest({ request: { url } }: { request: Request }) {
  const res = await fetch(`${new URL(url).origin}/api/x10/posts-for-index`);
  const posts = await res.json<Post[]>();

  // Wait 100ms to simulate load
  await new Promise((r) => setTimeout(r, 100));

  return new Response(
    JSON.stringify(posts.map(({ id, title }) => ({ id, title }))),
    {
      status: 200,
      headers: {
        "content-type": "application/json;charset=UTF-8",
      },
    }
  );
}
