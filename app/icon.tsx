import { ImageResponse } from "next/og"
import { PwaIconArtwork } from "@/lib/pwa/icon-artwork"

// One file generates all three "icon" family sizes (favicon tab icon +
// the two manifest/PWA install sizes) instead of three near-identical
// icon.tsx/icon1.tsx/icon2.tsx routes — see generateImageMetadata.
// The ids end in .png because the build is static files: the host picks the content type
// from the extension.
export const dynamic = "force-static"

export function generateImageMetadata() {
  return [
    { id: "32.png", size: { width: 32, height: 32 }, contentType: "image/png" },
    { id: "192.png", size: { width: 192, height: 192 }, contentType: "image/png" },
    { id: "512.png", size: { width: 512, height: 512 }, contentType: "image/png" },
  ]
}

export default async function Icon({ id }: { id: Promise<string | number> }) {
  const iconId = await id
  const size = iconId === "32.png" ? 32 : iconId === "192.png" ? 192 : 512
  return new ImageResponse(<PwaIconArtwork rounded={iconId === "32.png"} />, {
    width: size,
    height: size,
  })
}
