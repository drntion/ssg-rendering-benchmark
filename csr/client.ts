// Client-side rendering (CSR) variant.
//
// Methodology note: to stay comparable with the SSG/SSR/ISR variants of the
// original study, the browser renders the *same* ES-template functions
// (templates/vanilla.ts) that SSG uses at build time and SSR uses on the edge.
// The only difference is *where* the HTML is produced: here, in the browser,
// after fetching the data from an edge API that carries the same simulated
// 100 ms server-side cost as the SSR routes.
import { postIndexTemplate, postTemplate } from "../templates/vanilla";
import type { Post } from "../types";

// The 10x content variant is served under /x10/csr/ and reads from /api/x10/csr.
const PREFIX = location.pathname.startsWith("/x10/") ? "/x10" : "";
const BASE = `${PREFIX}/csr/posts/`;
const API = `/api${PREFIX}/csr/posts`;

async function main() {
  const match = location.pathname.match(/^(?:\/x10)?\/csr\/posts\/([^/]+)\/?$/);

  if (match) {
    const res = await fetch(`${API}/${match[1]}`);

    if (!res.ok) {
      render(postTemplate({ base: BASE, title: "Not found", content: "" }));
      return;
    }

    const post: Post = await res.json();

    render(postTemplate({ ...post, base: BASE }));
    return;
  }

  // The index endpoint returns only the fields the index template uses
  // (id, title), mirroring what the SSR/SSG index pages contain.
  const posts: Pick<Post, "id" | "title">[] = await (await fetch(API)).json();

  render(
    postIndexTemplate({
      base: BASE,
      title: "Posts",
      posts: posts as Post[],
    })
  );
}

// Parse the full document produced by the shared template and swap in its
// <body>, so the resulting DOM is identical to the SSG/SSR output.
function render(html: string) {
  const doc = new DOMParser().parseFromString(html, "text/html");

  document.title = doc.title;
  document.body.replaceWith(doc.body);
}

main();
