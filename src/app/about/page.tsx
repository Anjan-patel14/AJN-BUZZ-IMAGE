import Link from 'next/link';
import { buildPageMetadata } from '@/lib/seo';
import { Page } from '@/components/Shell';

export const metadata = buildPageMetadata({
  title: 'About AJN BUZZ IMAGE — Browser-First Image Tools',
  description:
    'AJN BUZZ IMAGE is a focused browser-local image utility suite with a Unified Image Studio and 30 tools for photo sizing, target-KB compression, passport photos, signatures, editing, and conversion.',
  path: '/about',
  index: true,
});

export default function About() {
  return (
    <Page>
      <main className="section page-top">
        <div className="container narrow">
          <div className="eyebrow">About AJN BUZZ IMAGE</div>
          <h1 className="page-title">30 focused image tools that run locally in your browser.</h1>
          <p className="lead">
            AJN BUZZ IMAGE is built around one clear rule: everyday image work should be fast, accurate,
            private, and free of account walls or server upload queues.
          </p>

          <div className="help-stack" style={{ marginTop: 28 }}>
            <section className="help-card">
              <h2>1. Unified Studio + 30 Dedicated Tools</h2>
              <p>
                Drop a file once in the homepage Unified Image Studio for instant KB compression, format
                conversion, or passport sizing — or jump straight into any of our 30 dedicated public tools
                across Resize &amp; Compress (5), Photo Size &amp; DPI (10), Signature Tools (6), Crop &amp;
                Edit (6), and Convert Images (3).
              </p>
            </section>

            <section className="help-card">
              <h2>2. 100% Browser-Local Processing Architecture</h2>
              <p>
                Every tool decodes and transforms images directly on your device using HTML5 Canvas,
                ImageBitmap, and OffscreenCanvas Web Workers. Personal portraits, passport sheets, and
                handwritten signatures stay on your device and are never uploaded to a remote server.
              </p>
            </section>

            <section className="help-card">
              <h2>3. Capability Honesty &amp; Visual Verification</h2>
              <p>
                We describe every tool strictly by what it genuinely does. High-resolution upscaling uses
                bicubic browser resampling without false AI claims; passport background fill clearly notes
                that it works best on plain, evenly lit walls; target-KB compression includes live
                Before/After inspection and clear warnings whenever aggressive compression or downscaling is
                required.
              </p>
            </section>

            <section className="help-card">
              <h2>4. Local Privacy with Portable Backup</h2>
              <p>
                Favorites, recent tools, and saved presets are stored in your browser without requiring an
                account. To avoid losing them when clearing browser storage or switching devices, you can
                export and import a lightweight JSON backup anytime on the{' '}
                <Link href="/presets">
                  <b>Presets &amp; Backup page</b>
                </Link>
                .
              </p>
            </section>

            <section className="help-card">
              <h2>5. Part of the AJN Family</h2>
              <p>
                AJN BUZZ IMAGE focuses strictly on image workflows. Separate companion sites in the AJN
                family include{' '}
                <a href="https://ajnpdf.com" target="_blank" rel="noopener noreferrer">
                  <b>AJN PDF</b>
                </a>{' '}
                for document utilities,{' '}
                <a href="https://unna.space" target="_blank" rel="noopener noreferrer">
                  <b>UNNA.space</b>
                </a>{' '}
                for typing practice, and{' '}
                <a href="https://qrajn.online" target="_blank" rel="noopener noreferrer">
                  <b>QR AJN</b>
                </a>{' '}
                for digital visiting cards. Have feedback? Visit our{' '}
                <Link href="/contact">
                  <b>Contact page</b>
                </Link>
                .
              </p>
            </section>
          </div>
        </div>
      </main>
    </Page>
  );
}
