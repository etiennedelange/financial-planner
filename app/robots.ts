import type { MetadataRoute } from "next"
import { resolveSiteUrl } from "@/lib/utils/site-url"

const siteUrl = resolveSiteUrl()

// Written once at build time: the site is exported as static files.
export const dynamic = "force-static"

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  }
}
