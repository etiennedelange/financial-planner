/** Where the site is published. */
export const PRODUCTION_URL = "https://planner.etiennecodes.dev"

/**
 * Absolute site URL for metadata, sitemap and robots. NEXT_PUBLIC_SITE_URL overrides the
 * published address, for example for a copy hosted elsewhere; a value without a scheme gets
 * https://, because `new URL()` rejects it otherwise.
 */
export function resolveSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL || PRODUCTION_URL
  return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`
}
