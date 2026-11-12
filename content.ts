import { range } from "./utils";

function getPosts(n = 100) {
  return Array.from(Array(n).keys()).map((id) => ({
    id: id.toString(),
    title: loremIpsum(id, 4),
    content: loremIpsum(id, 500),
  }));
}

// https://generator.lorem-ipsum.info/
const LOREM_IPSUM = `Lorem ipsum dolor sit amet, vix id altera vocibus fastidii. His ut tamquam copiosae, in modus moderatius duo. Nec posse movet labore at, graecis ancillae vel ut, alia illum persequeris has ei. His ad debet virtute, bonorum hendrerit eum ea. Iisque sensibus ex sea. Te novum decore percipitur sed, eos ne populo euismod, at etiam option evertitur per. Ut vis wisi mollis, et quando appellantur vim.

In pro porro labores propriae. Et elit mutat consectetuer mel, his cu summo adipisci. Ex justo latine quo, maluisset evertitur omittantur no vel, paulo petentium torquatos et sit. Vim ea laudem apeirian principes, velit lobortis te vix. Pri nisl reque equidem ea.

Legimus pertinacia ei nec. Ne eam invidunt legendos vituperata. Ornatus dissentias eum te, discere oporteat an nec. Ut quis harum laudem cum. Ad nonumy doming causae has, ea detracto quaestio maiestatis qui, paulo percipit quaerendum eum ea. An esse quando his.

Mel facete vidisse laoreet ea. No vis saepe officiis comprehensam, nec an impedit adolescens concludaturque. Vix omnis reprehendunt ei. Te nec nibh integre, sea an ipsum primis option.

Possit omittam moderatius ne mei, nihil saperet molestiae ne pro. Mei dolore sensibus in, accusamus appellantur duo in, ne eos magna propriae. Tale nobis delicata ne quo, at ius vocibus mnesarchum, nec facer debitis sapientem in. Ex pro dolore civibus eleifend, vivendum delicatissimi est ei. Nostrud volutpat cotidieque ut pro, cibo patrioque dissentias ea eos. Summo movet ut cum, mea legendos moderatius neglegentur eu.`;

function loremIpsum(start: number, amount: number) {
  const parts = LOREM_IPSUM.split(" ");

  // Generate enough text to cover the requested amount
  return range(Math.ceil((start + amount) / parts.length))
    .flatMap(() => parts)
    .slice(start, start + amount)
    .join(" ");
}

export { getPosts };

// ---------------------------------------------------------------------------
// 10x content variant (extension, not part of the original study).
//
// The standard content above repeats one 237-word Lorem ipsum text, so Brotli
// compresses any amount of it to the same ~0.8 KB on the wire. To make "10x
// content" also mean ~10x transferred bytes, the 10x variant draws words from
// the same vocabulary in a seeded pseudo-random order. The output is
// deterministic, so every build produces exactly the same text.
//
// Scaling is split per page type, so each page grows by exactly one factor:
//   - index page: 10x as many posts (1000 instead of 100), 500 words each
//   - post page:  10x as long posts (5000 instead of 500 words), 100 posts
// Each dataset is exactly 10x the data of the standard /api/posts.
const SCALE = 10;
const WORDS = LOREM_IPSUM.split(/\s+/).filter(Boolean);

// mulberry32: small, fast, deterministic PRNG
function seededRandom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffledWords(seed: number, amount: number) {
  const random = seededRandom(seed);
  const words = new Array<string>(amount);

  for (let i = 0; i < amount; i++) {
    words[i] = WORDS[Math.floor(random() * WORDS.length)];
  }

  return words.join(" ");
}

function getScaledPosts(amountOfPosts: number, wordsPerPost: number) {
  return Array.from(Array(amountOfPosts).keys()).map((id) => ({
    id: id.toString(),
    title: shuffledWords(id * 2 + 1, 4),
    content: shuffledWords(id * 2 + 2, wordsPerPost),
  }));
}

// Data behind the 10x index page: 1000 posts x 500 words
function getPostsForLargeIndex() {
  return getScaledPosts(100 * SCALE, 500);
}

// Data behind the 10x post page: 100 posts x 5000 words
function getPostsForLargePost() {
  return getScaledPosts(100, 500 * SCALE);
}

export { getPostsForLargeIndex, getPostsForLargePost, SCALE };
