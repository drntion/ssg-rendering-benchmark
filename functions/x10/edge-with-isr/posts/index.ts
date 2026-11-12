// 10x content variant: copy of functions/edge-with-isr/posts/index.ts; only the data endpoint and base differ.
import { isr } from "../../../../utils";
import { postIndexTemplate } from "../../../../templates/vanilla";
import type { Post } from "../../../../types";

export async function onRequest({
  env,
  request,
  waitUntil,
}: {
  env: { PAGE_CACHE: KVNamespace };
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
      const res = await fetch(`${new URL(request.url).origin}/api/x10/posts-for-index`);
      const posts = await res.json<Post[]>();

      // Wait 100ms to simulate load
      await new Promise((r) => setTimeout(r, 100));

      return {
        status: 200,
        body: postIndexTemplate({
          base: "/x10/edge-with-isr/posts/",
          title: "Posts",
          posts,
        }),
      };
    }
  );
}
