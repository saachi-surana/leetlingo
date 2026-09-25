// Build the canonical leetcode.com problem URL from a slug. Shared by every
// entry point (Home picks, Search, Interview) that opens a problem in the
// system in-app browser via expo-web-browser.
export function leetcodeUrl(slug: string): string {
  const clean = slug.trim().replace(/^\/+|\/+$/g, '');
  return `https://leetcode.com/problems/${encodeURIComponent(clean)}/`;
}
