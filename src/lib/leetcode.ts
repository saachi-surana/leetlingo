// Build the canonical leetcode.com problem URL from a slug. Shared by every
// entry point (Home picks, Search, Interview) that opens a problem in the
// system in-app browser via expo-web-browser.
export function leetcodeUrl(slug: string): string {
  const clean = slug.trim().replace(/^\/+|\/+$/g, '');
  return `https://leetcode.com/problems/${encodeURIComponent(clean)}/`;
}

/** The slug for a pasted link, a slug, or a typed title. Empty if there is none. */
export function slugFromInput(input: string): string {
  const link = input.match(/leetcode\.(?:com|cn)\/(?:contest\/[\w-]+\/)?problems\/([\w-]+)/i);
  return (link?.[1] ?? input.replace(/[^\w\s-]/g, ''))
    .toLowerCase()
    .trim()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-|-$/g, '');
}

const SMALL_WORDS = new Set(['a', 'an', 'and', 'as', 'at', 'by', 'for', 'from', 'in', 'of', 'on', 'or', 'the', 'to', 'with']);

/** "longest-substring-without-repeating-characters" as a readable title. */
export function titleFromSlug(slug: string): string {
  return slug
    .split('-')
    .filter(Boolean)
    .map((w, i) =>
      /^(i|ii|iii|iv|v|vi|bst|lru|lfu|ip|dna)$/.test(w) && i > 0
        ? w.toUpperCase()
        : i > 0 && SMALL_WORDS.has(w)
          ? w
          : w[0].toUpperCase() + w.slice(1),
    )
    .join(' ');
}
