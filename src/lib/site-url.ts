// The public origin of the site (https://Kiwikorea.com in production), for absolute URLs in robots.txt,
// sitemap.xml and metadata. BETTER_AUTH_URL already holds it (Better Auth needs the same origin for OAuth callbacks).
export function siteUrl(path = ""): string {
  const origin = (process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return `${origin}${path}`;
}
