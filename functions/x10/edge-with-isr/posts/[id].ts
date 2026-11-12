// 10x content variant: copy of functions/edge-with-isr/posts/[id].ts; only the data endpoint and base differ.
import { isr } from "../../../../utils";
import { postTemplate } from "../../../../templates/vanilla";
import type { Post } from "../../../../types";

export async function onRequest({
  env,
  params: { id },
  request,
  waitUntil,
}: {
  env: { PAGE_CACHE: KVNamespace };
  params: { id: string };
  request: Request;
  waitUntil: (promise: Promise<any>) => void;
}) {
  return isr(
    request,
    env,
    waitUntil,
    {
      "content-type": "text/html;charset=UTF-8",
    },
    async (request) => {
      const res = await fetch(`${new URL(request.url).origin}/api/x10/posts-for-post`);
      const posts = await res.json<Post[]>();
      const foundPost = posts.find((p) => p.id === id);

      // Wait 100ms to simulate load
      await new Promise((r) => setTimeout(r, 100));

      if (!foundPost) {
        return { status: 500, body: "" };
      }

      return {
        status: 200,
        body: postTemplate({
          ...foundPost,
          base: "/x10/edge-with-isr/posts/",
        }),
      };
    }
  );
}
