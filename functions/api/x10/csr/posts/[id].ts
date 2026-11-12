// 10x content variant: copy of functions/api/csr/posts/[id].ts; only the data endpoint and base differ.
import type { Post } from "../../../../../types";

// Data endpoint for a CSR post page.
// It performs the same server-side work as functions/edge/posts/[id].ts
// (fetch posts + fixed 100 ms delay), but returns JSON instead of HTML.
export async function onRequest({
  params: { id },
  request: { url },
}: {
  params: { id: string };
  request: Request;
}) {
  const res = await fetch(`${new URL(url).origin}/api/x10/posts-for-post`);
  const posts = await res.json<Post[]>();
  const foundPost = posts.find((p) => p.id === id);

  // Wait 100ms to simulate load
  await new Promise((r) => setTimeout(r, 100));

  if (!foundPost) {
    return new Response(`{ "error": "No matching post was found" }`, {
      status: 404,
      headers: { "content-type": "application/json" },
    });
  }

  return new Response(JSON.stringify(foundPost), {
    status: 200,
    headers: {
      "content-type": "application/json;charset=UTF-8",
    },
  });
}
