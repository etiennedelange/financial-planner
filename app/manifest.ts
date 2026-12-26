import type { MetadataRoute } from "next"

// Written once at build time: the site is exported as static files.
export const dynamic = "force-static"

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SA Financial Planner",
    short_name: "Fin Planner",
    description: "South African retirement and financial planning with Monte Carlo simulations",
    start_url: "/calculator",
    display: "standalone",
    background_color: "#faf9fb",
    theme_color: "#178262",
    icons: [
      { src: "/icon/192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon/512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon/192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icon/512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }
}
