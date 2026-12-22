import type { Metadata, Viewport } from 'next'
import { Analytics } from '@vercel/analytics/next'
import { SpeedInsights } from '@vercel/speed-insights/next'
import { ConvexAuthNextjsServerProvider } from '@convex-dev/auth/nextjs/server'
import { Archivo, DM_Sans } from 'next/font/google'
import { ConvexClientProvider } from '@/components/convex-client-provider'
import { Toaster } from '@/components/ui/sonner'
import { SkipLink } from '@/components/ds'
import { ThemeProvider } from '@/components/theme-provider'
import { ServiceWorkerRegister } from '@/components/service-worker-register'
import { brand } from '@/lib/brand'
import './globals.css'
import './theme-packs.css'

const archivo = Archivo({
  subsets: ['latin'],
  weight: 'variable',
  style: 'italic',
  axes: ['wdth'],
  variable: '--font-archivo',
  display: 'swap',
  adjustFontFallback: true,
  preload: true,
})

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-dm-sans',
  display: 'swap',
  adjustFontFallback: true,
  preload: true,
})

const SITE_URL = 'https://jauntcal.app'
const SITE_NAME = brand.fullName
const TITLE = `${SITE_NAME} — One shared calendar for the trip`
const DESCRIPTION =
  'One shared calendar for the people on a trip. Plan every flight, stay, and day together, from one person to a group of ten.'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: DESCRIPTION,
  keywords: [
    'shared trip calendar',
    'group trip planner',
    'family trip planner',
    'collaborative trip planning',
    'shared vacation calendar',
    'trip planning app',
    'travel itinerary sharing',
    'group travel planner',
    'shared holiday planner',
    'vacation planner for groups',
  ],
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  applicationName: SITE_NAME,
  generator: SITE_NAME,
  referrer: 'origin-when-cross-origin',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: SITE_URL,
    siteName: SITE_NAME,
    title: TITLE,
    description: DESCRIPTION,
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: `${brand.name} — a shared trip calendar`,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
    images: ['/twitter-image.png'],
        creator: '@travelcalendar',
  },
  alternates: {
    canonical: SITE_URL,
  },
  category: 'travel',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
    shortcut: '/favicon.svg',
    other: [{ rel: 'mask-icon', url: '/safari-pinned-tab.svg', color: '#0E0F12' }],
  },
  appleWebApp: {
    capable: true,
    title: brand.shortName,
    statusBarStyle: "black-translucent",
  },
  formatDetection: {
    telephone: false,
    email: false,
    address: false,
  },
  other: {
    'mobile-web-app-capable': 'yes',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F7F5EF' },
    { media: '(prefers-color-scheme: dark)', color: '#0E0F12' },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: SITE_NAME,
    url: SITE_URL,
    description: DESCRIPTION,
    applicationCategory: 'TravelApplication',
    operatingSystem: 'Web, iOS, Android',
    browserRequirements: 'Requires JavaScript',
    inLanguage: 'en',
    featureList: [
      'Shared trip calendar',
      'Real-time collaboration',
      'Week and month views',
      'Travel itinerary planning',
      'Invite the people on the trip',
      'Export to calendar apps',
    ],
    audience: {
      '@type': 'Audience',
      audienceType: 'Families, friend groups, and anyone sharing a trip',
    },
  }

  return (
    <ConvexAuthNextjsServerProvider>
      <html lang="en" className={`${archivo.variable} ${dmSans.variable}`} suppressHydrationWarning>
        <head>
          <meta name="color-scheme" content="light dark" />
          <meta name="apple-mobile-web-app-capable" content="yes" />
          <link rel="mask-icon" href="/safari-pinned-tab.svg" color="#0E0F12" />
          <link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180" />
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
          />
        </head>
        <body className="font-sans antialiased">
          <SkipLink href="#main-content" />
          <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
            <ConvexClientProvider>
              <ServiceWorkerRegister />
              {children}
            </ConvexClientProvider>
            <Toaster position="top-center" />
          </ThemeProvider>
          {process.env.NODE_ENV === 'production' && <Analytics />}
          {process.env.NODE_ENV === 'production' && <SpeedInsights />}
        </body>
      </html>
    </ConvexAuthNextjsServerProvider>
  )
}
