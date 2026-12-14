import { IMAGE_TOOLS } from '@/lib/image-tools';
import { SITE_URL } from '@/lib/seo';

const HOME_STUDIO_IMAGES = [
  {
    src: '/images/studio/hero-studio.jpg',
    title: 'AJN BUZZ IMAGE — Browser-Local Image Studio',
    caption: 'Unified dropzone for instant KB compression, 300 DPI passport sizing, and local editing.',
  },
  {
    src: '/images/studio/passport-prints.jpg',
    title: 'Passport Photo Maker — 35×45 mm & A4 Print Sheets',
    caption: 'Prepare exact millimeter passport photos and inspect printable A4 grids at 300 DPI.',
  },
  {
    src: '/images/studio/signature-craft.jpg',
    title: 'Signature Maker & Background Cleaner',
    caption: 'Draw digital signatures or clean scanned paper signatures into transparent PNGs.',
  },
  {
    src: '/images/studio/compression-clarity.jpg',
    title: 'Compress Image to Exact KB Targets',
    caption: 'Hit 20 KB, 50 KB, or 100 KB upload limits with live Before/After quality comparison.',
  },
  {
    src: '/images/studio/workflow-upload.jpg',
    title: 'Step 1 — Drop, Choose, or Paste an Image Locally',
    caption: 'Start directly in the browser studio with drag-and-drop, file selection, or clipboard paste.',
  },
  {
    src: '/images/studio/workflow-compare.jpg',
    title: 'Step 2 — Inspect Live Before and After Comparison',
    caption: 'Verify exact pixel dimensions, millimeter sizing, DPI headers, and KB reduction in real time.',
  },
  {
    src: '/images/studio/workflow-export.jpg',
    title: 'Step 3 — Download Locally and Print Clean Sheets',
    caption: 'Save verified images directly from browser memory and keep reusable local presets.',
  },
];

export function GET() {
  const homeImages = HOME_STUDIO_IMAGES.map(
    (img) =>
      `    <image:image><image:loc>${SITE_URL}${img.src}</image:loc><image:title>${escapeXml(img.title)}</image:title><image:caption>${escapeXml(img.caption)}</image:caption></image:image>`
  ).join('\n');

  const homeEntry = `  <url>\n    <loc>${SITE_URL}/</loc>\n${homeImages}\n  </url>`;

  const toolUrls = IMAGE_TOOLS.map(
    (tool) =>
      `  <url><loc>${SITE_URL}/${tool.id}</loc><image:image><image:loc>${SITE_URL}/seo-tools/${tool.id}.svg</image:loc><image:title>${escapeXml(tool.name)} — AJN BUZZ IMAGE</image:title><image:caption>${escapeXml(tool.seoDescription)}</image:caption></image:image></url>`
  ).join('\n');

  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${homeEntry}\n${toolUrls}\n</urlset>`;
  return new Response(body, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
    },
  });
}

function escapeXml(value: string) {
  const map: Record<string, string> = {
    '<': '&lt;',
    '>': '&gt;',
    '&': '&amp;',
    "'": '&apos;',
    '"': '&quot;',
  };
  return value.replace(/[<>&'"]/g, (c) => map[c] || c);
}
