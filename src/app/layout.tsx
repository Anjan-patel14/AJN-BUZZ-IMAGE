import type { Metadata } from 'next';
import { Manrope, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import './ambient-light.css';
import { AmbientBackground } from '@/components/AmbientBackground';
import { AdSenseScriptLoader } from '@/components/AdSenseScriptLoader';
import { CookieConsent } from '@/components/CookieConsent';
import { ADSENSE_CLIENT } from '@/lib/ads';
import { DEFAULT_OG_IMAGE, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from '@/lib/seo';

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  variable: '--font-manrope',
  display: 'swap',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'AJN BUZZ IMAGE — Resize, Compress, Crop & Convert Images', template: '%s | AJN BUZZ IMAGE' },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  category: 'technology',
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  keywords: [
    'resize image',
    'compress image',
    'compress image to 100kb',
    'passport photo maker',
    'signature maker',
    'crop image',
    'image converter',
    'AJN BUZZ',
  ],
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [{ url: '/favicon.ico' }, { url: '/favicon.png', type: 'image/png' }],
    apple: [{ url: '/apple-touch-icon.png' }],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 },
  },
  alternates: { canonical: '/' },
  openGraph: {
    title: 'AJN BUZZ IMAGE — Online Image Tools',
    description: SITE_DESCRIPTION,
    url: '/',
    siteName: SITE_NAME,
    locale: 'en_US',
    type: 'website',
    images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 675, alt: 'AJN BUZZ IMAGE browser studio' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'AJN BUZZ IMAGE — Online Image Tools',
    description: SITE_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
  other: { 'google-adsense-account': ADSENSE_CLIENT },
};

const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      description: SITE_DESCRIPTION,
      inLanguage: 'en-US',
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: `${SITE_URL}/tools?q={search_term_string}`,
        },
        'query-input': 'required name=search_term_string',
      },
    },
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: {
        '@type': 'ImageObject',
        url: `${SITE_URL}/brand/ajn-buzz-logo.png`,
        width: 512,
        height: 512,
      },
    },
    {
      '@type': 'SoftwareApplication',
      '@id': `${SITE_URL}/#application`,
      name: SITE_NAME,
      url: SITE_URL,
      applicationCategory: 'MultimediaApplication',
      operatingSystem: 'Any',
      browserRequirements: 'Requires a modern web browser with HTML5 Canvas support',
      description: SITE_DESCRIPTION,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
      featureList: [
        'Unified instant image studio with live Before/After comparison',
        'Image compression to exact KB or MB targets',
        'Pixel and physical (CM, MM, inches, DPI) image resizing',
        'Passport and ID photo sizing with A4 print sheet preview',
        'Signature drawing, cleaning, and resizing',
        'Image crop, aspect ratio crop, and photo editing',
        'Image conversion to JPG, PNG and WebP',
        'EXIF metadata inspection and removal',
      ],
    },
  ],
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="light"
      style={{ colorScheme: 'light' }}
      className={`${manrope.variable} ${plusJakarta.variable}`}
    >
      <head>
        <link rel="sitemap" type="application/xml" title="Sitemap" href="/sitemap.xml" />
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4495802176396975"
          crossOrigin="anonymous"
        />
      </head>
      <body className="ajn-light-only">
        <AmbientBackground />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }}
        />
        {children}
        <AdSenseScriptLoader />
        <CookieConsent />
      </body>
    </html>
  );
}
