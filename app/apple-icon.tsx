import { ImageResponse } from "next/og"
import { PwaIconArtwork } from "@/lib/pwa/icon-artwork"

const size = { width: 180, height: 180 }

// The build is static files, and the host picks the content type from the extension, so the
// image needs an id ending in .png (without one the file is just "apple-icon").
export const dynamic = "force-static"

export function generateImageMetadata() {
  return [{ id: "180.png", size, contentType: "image/png" }]
}

export default function Icon() {
  return new ImageResponse(<PwaIconArtwork />, { ...size })
}
