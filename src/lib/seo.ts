import type { Metadata } from 'next';

const configuredSiteUrl =
  process.env.NODE_ENV === 'production'
    ? 'https://www.ajn.buzz'
    : process.env.NEXT_PUBLIC_SITE_URL || process.env.APP_URL || 'https://www.ajn.buzz';

export const SITE_URL = configuredSiteUrl.replace(/\/$/, '');
export const SITE_NAME = 'AJN BUZZ IMAGE';
export const SITE_DESCRIPTION =
  'Free browser-local image tools for KB compression, pixel and CM/MM/inch resizing, 300 DPI passport photos, signatures, cropping, format conversion, and EXIF metadata removal.';
export const DEFAULT_OG_IMAGE = '/images/studio/hero-studio.jpg';

export const BASE_IMAGE_KEYWORDS = [
  'image tools',
  'online image tools',
  'free image tools browser local',
  'resize image',
  'resize image online',
  'compress image',
  'compress image to kb',
  'compress image to 20kb',
  'compress image to 50kb',
  'compress image to 100kb',
  'compress image to mb',
  'reduce image size',
  'image size reducer',
  'photo compressor',
  'resize image in cm',
  'resize image in mm',
  'resize image in inches',
  'photo size converter',
  'passport photo maker',
  'passport photo sheet a4 300 dpi',
  'id photo maker',
  '35x45 mm photo',
  '2x2 inch photo',
  'dpi changer 300 dpi',
  'signature maker online',
  'signature resize',
  'signature size reducer 20kb',
  'signature background remover transparent png',
  'crop image',
  'aspect ratio crop',
  'photo editor online',
  'text on image',
  'upscale image',
  'rotate image',
  'remove image metadata exif gps',
  'image to jpg',
  'jpg to png',
  'jpg to webp',
  'AJN BUZZ IMAGE',
];

export function absoluteUrl(path = '/') {
  if (/^https?:\/\//i.test(path)) return path;
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export function buildPageMetadata({
  title,
  description,
  path,
  index = true,
  keywords = [],
  image = DEFAULT_OG_IMAGE,
}: {
  title: string;
  description: string;
  path: string;
  index?: boolean;
  keywords?: string[];
  image?: string;
}): Metadata {
  const canonicalPath = path.startsWith('/') ? path : `/${path}`;
  const canonical = absoluteUrl(canonicalPath);
  const imageUrl = absoluteUrl(image);
  const mergedKeywords = [...new Set([...BASE_IMAGE_KEYWORDS, ...keywords])];
  const fullTitle = `${title} | ${SITE_NAME}`;

  return {
    title,
    description,
    keywords: mergedKeywords,
    alternates: {
      canonical,
      languages: {
        'en-US': canonical,
        'x-default': canonical,
      },
    },
    category: 'technology',
    authors: [{ name: SITE_NAME, url: SITE_URL }],
    creator: SITE_NAME,
    publisher: SITE_NAME,
    robots: {
      index,
      follow: index,
      googleBot: {
        index,
        follow: index,
        'max-image-preview': 'large',
        'max-snippet': -1,
        'max-video-preview': -1,
      },
    },
    openGraph: {
      title: fullTitle,
      description,
      url: canonical,
      siteName: SITE_NAME,
      locale: 'en_US',
      type: 'website',
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 675,
          alt: title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
      images: [imageUrl],
    },
  };
}
