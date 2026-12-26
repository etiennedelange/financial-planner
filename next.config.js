/** @type {import('next').NextConfig} */

// Bundle analyzer (enabled with ANALYZE=true npm run build)
const withBundleAnalyzer = require("@next/bundle-analyzer")({
  enabled: process.env.ANALYZE === "true",
})

const nextConfig = {
  // The app runs entirely in the browser, so the build is plain files in out/. Cloudflare
  // serves them and worker/index.ts adds the security headers (see wrangler.jsonc).
  output: "export",

  // React Compiler — automatically memoises components and hooks
  reactCompiler: true,

  experimental: {
    // Use the native Rust React Compiler inside Turbopack instead of the
    // Babel transform (up to ~46% faster warm dev builds). Requires
    // reactCompiler: true and Turbopack (dev/build default in Next 16).
    turbopackRustReactCompiler: true,
  },

  // Production optimizations
  compiler: {
    // Remove console.logs in production (keep errors and warnings)
    removeConsole:
      process.env.NODE_ENV === "production"
        ? {
            exclude: ["error", "warn"],
          }
        : false,
  },
}

module.exports = withBundleAnalyzer(nextConfig)
