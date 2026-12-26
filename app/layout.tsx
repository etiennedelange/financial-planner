import { LocalDataProvider } from "@/components/local-data-provider"
import { ThemeProvider } from "@/components/theme-provider"
import { ThemeShortcut } from "@/components/theme-shortcut"
import { ServiceWorkerRegister } from "@/components/pwa/service-worker-register"
import { CommandPalette } from "@/components/command-palette/command-palette"
import { Toaster } from "@/components/ui/toaster"
import type { Metadata, Viewport } from "next"
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google"
import { resolveSiteUrl } from "@/lib/utils/site-url"
import "./globals.css"

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  variable: "--font-ibm-sans",
})

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-ibm-mono",
})

const siteUrl = resolveSiteUrl()

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "SA Financial Planner",
  description: "South African retirement and financial planning with Monte Carlo simulations",
  appleWebApp: {
    capable: true,
    title: "SA Financial Planner",
    statusBarStyle: "default",
  },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#178262" },
    { media: "(prefers-color-scheme: dark)", color: "#3cddac" },
  ],
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${ibmPlexSans.variable} ${ibmPlexMono.variable} h-full`}
    >
      <body className={`${ibmPlexSans.className} h-full`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem={true}
          disableTransitionOnChange
        >
          <LocalDataProvider>
            <main className="bg-background h-full">{children}</main>
          </LocalDataProvider>
          {/* App-wide shell affordances: the `d` theme shortcut, the Cmd+K
              command palette, and the Radix toast channel all live at the root
              so they work on every route, not just the calculator section. */}
          <ThemeShortcut />
          <CommandPalette />
          <ServiceWorkerRegister />
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  )
}
