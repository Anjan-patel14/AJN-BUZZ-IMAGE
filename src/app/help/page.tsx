import Link from 'next/link';
import { buildPageMetadata } from '@/lib/seo';
import { Page } from '@/components/Shell';

export const metadata = buildPageMetadata({
  title: 'AJN BUZZ IMAGE Help Center',
  description:
    'Learn how to use the Unified Image Studio, target-KB compression, passport A4 sheets, signature cleaning, local backup JSON, and mobile memory guidelines across all 30 tools.',
  path: '/help',
  index: true,
});

const sections = [
  [
    'Unified Image Studio (Homepage)',
    'Drop an image once at the top of the homepage to see automatic recommendations (format, byte size, and aspect ratio), run instant KB compression or passport sizing with a live Before/After slider, and hand off the exact same file directly into any of the 30 dedicated tools without re-uploading.',
  ],
  [
    'Compress to an exact KB or MB target',
    'Open Compress Image or Compress Image to KB, drop your file, and enter a target such as 20 KB, 50 KB, or 100 KB. The compressor searches lossy quality levels first and only scales dimensions when needed. Always inspect the live Before/After comparison and clarity indicator; switch from PNG to JPG or WebP if you need aggressive size reduction.',
  ],
  [
    'Passport & ID photos with A4 print sheets',
    'Use Passport Photo Maker, ID Photo Maker, 35 × 45 mm Photo, or 2 × 2 Inch Photo. Step 1 sets standard presets or custom physical dimensions + DPI, Step 2 adjusts lighting and optional plain-wall background fill, and Step 3 configures KB limits and an inspectable full-screen A4 print preview with cut guides.',
  ],
  [
    'Signature drawing & scanned paper cleanup',
    'In Signature Maker, switch cleanly between Draw Signature (mouse, stylus, or mobile touch) and Upload Scanned Photo. For photos of ink on paper, use Signature Background Remover or Signature to Transparent PNG and toggle Checkerboard / White / Dark preview backdrops to catch stray halo pixels before downloading.',
  ],
  [
    'All 30 public image tools & supported formats',
    'AJN BUZZ IMAGE includes exactly 30 browser-local tools across Resize & Compress (5), Photo Size & DPI (10), Signature Tools (6), Crop & Edit (6), and Convert Images (3). Core workflows support JPG, PNG, WebP, GIF, and browser-decodable SVG. Animated GIF preservation, HEIC/RAW decoding, and PSD editing are not supported.',
  ],
  [
    'Mobile memory & large image guidance',
    'Because all processing runs inside your browser’s local RAM, images larger than 12 MP or 10 MB display an inline advisory and outputs are safely capped at 16.7 megapixels (e.g. ~4096 × 4096) to prevent mobile browser tab crashes.',
  ],
  [
    'Privacy, local history & JSON backup',
    'Your source images never leave your device. Favorites, recent tools, and saved presets live privately in your browser’s local storage. Because clearing browser data removes local storage, you can export and import a portable JSON backup anytime from the Presets page or homepage workspace bar.',
  ],
  [
    'Reporting a bug or requesting an improvement',
    'Every tool page includes a “Report an issue” button in the control sidebar where you can report quality, layout, or mobile touch issues without uploading your private photos. You can also reach us anytime on the Contact page.',
  ],
];

export default function Help() {
  return (
    <Page>
      <main className="section page-top">
        <div className="container narrow">
          <div className="eyebrow">Help center</div>
          <h1 className="page-title">How AJN BUZZ IMAGE works.</h1>
          <p className="lead">
            Practical guides for all 30 browser-local image tools, quality inspection, mobile limits, and
            local workspace backups.
          </p>
          <div className="help-stack" style={{ marginTop: 24 }}>
            {sections.map(([title, body]) => (
              <section className="help-card" key={title}>
                <h2>{title}</h2>
                <p>{body}</p>
              </section>
            ))}
          </div>
          <p className="notice" style={{ marginTop: 20 }}>
            Need direct help or want to report a problem?{' '}
            <Link href="/contact">
              <b>Contact AJN BUZZ IMAGE support</b>
            </Link>
            .
          </p>
        </div>
      </main>
    </Page>
  );
}
