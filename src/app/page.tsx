import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  Cpu,
  ExternalLink,
  Lock,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { buildPageMetadata, SITE_URL } from '@/lib/seo';
import { Page } from '@/components/Shell';
import { AdSlot } from '@/components/AdSlot';
import { UnifiedWorkspace } from '@/components/UnifiedWorkspace';
import { ToolCatalog } from '@/components/ToolCatalog';
import { AjnProductsSection } from '@/components/AjnProductsSection';
import { ToolIcon } from '@/components/ToolIcon';
import { IMAGE_TOOLS } from '@/lib/image-tools';

export const metadata = buildPageMetadata({
  title: 'Resize, Compress, Crop, Convert & Edit Images Online',
  description:
    'Drop an image once or choose from 30 focused AJN BUZZ IMAGE tools for KB compression, passport photos, signatures, resizing, cropping, conversion, and EXIF removal — 100% in your browser.',
  path: '/',
  index: true,
  keywords: [
    'resize image online',
    'compress image online',
    'compress image to 100kb',
    'passport photo maker',
    'signature maker',
    'image converter',
    'photo size converter',
    'remove background',
  ],
});

const EDITORIAL_WORKFLOWS = [
  {
    id: 'passport-photo-maker',
    kicker: 'PASSPORT · VISA · EXAM ID',
    title: 'Exact mm & 300 DPI passport sheets',
    copy: 'Switch between India 35×45 mm, US 2×2 in, UK, Schengen, or custom sizes, replace plain backdrops, and inspect a crisp A4 print grid before downloading.',
    image: '/images/studio/passport-prints.jpg',
    alt: 'Crisp studio passport photo print strips measured with a brushed steel millimeter ruler',
    cta: 'Open Passport Photo Maker',
    secondary: { href: '/photo-35x45', label: '35 × 45 mm direct' },
  },
  {
    id: 'signature-maker',
    kicker: 'DIGITAL & SCANNED SIGNATURES',
    title: 'Draw cleanly or strip paper shadows',
    copy: 'Sketch with smooth pressure-sensitive ink on desktop or touchscreens, or upload a phone photo of a paper signature to clean the background and hit strict KB limits.',
    image: '/images/studio/signature-craft.jpg',
    alt: 'Fountain pen beside a crisp black ink signature on textured cotton paper',
    cta: 'Open Signature Maker',
    secondary: { href: '/signature-background-remover', label: 'Clean scanned signature' },
  },
  {
    id: 'compress-to-kb',
    kicker: 'TARGET KB & VISUAL CLARITY',
    title: 'Hit 20 KB, 50 KB, or 100 KB without guesswork',
    copy: 'Binary-search quality tuning checks exact byte size automatically, compares original vs. compressed side-by-side, and warns you clearly if a limit requires downscaling.',
    image: '/images/studio/compression-clarity.jpg',
    alt: 'Precision camera lens resting beside a razor-sharp architectural fine-art print',
    cta: 'Open Compress to KB',
    secondary: { href: '/compress', label: 'Standard compressor' },
  },
];

const popular = [
  'compress-to-kb',
  'resize',
  'passport-photo-maker',
  'signature-maker',
  'crop',
  'photo-size-converter',
];

const HOME_FAQS = [
  {
    question: 'Are my personal photos or signatures uploaded to a server?',
    answer:
      'No. All 30 image tools decode, resize, compress, crop, and encode images locally inside your web browser using HTML5 Canvas and Web Workers. Your files stay on your device.',
  },
  {
    question: 'What happens if a portal requires an extreme KB limit (like 20 KB)?',
    answer:
      'Our target compressor automatically searches quality levels and, when needed, scales dimensions safely to stay at or under your KB cap. You will see a live Before/After comparison and a clear clarity notice if heavy compression was required.',
  },
  {
    question: 'How do I keep my favorites and presets if I clear browser data or switch devices?',
    answer:
      'Favorites, recent tools, and saved presets are stored locally in your browser for privacy. You can export a portable JSON backup file anytime from the workspace bar or the Presets page and import it on another device.',
  },
  {
    question: 'Need to edit or merge PDF files?',
    answer:
      'AJN BUZZ IMAGE focuses strictly on 30 image tools. For PDF merging, splitting, or signing, visit our separate companion workspace, AJN PDF at https://ajnpdf.com.',
  },
];

const homeGraph = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'ItemList',
      name: 'AJN BUZZ IMAGE tools',
      numberOfItems: IMAGE_TOOLS.length,
      itemListElement: IMAGE_TOOLS.map((tool, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: tool.name,
        description: tool.summary,
        url: `${SITE_URL}/${tool.id}`,
      })),
    },
    {
      '@type': 'FAQPage',
      mainEntity: HOME_FAQS.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer,
        },
      })),
    },
  ],
};

export default function Home() {
  return (
    <Page>
      <main>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(homeGraph).replace(/</g, '\\u003c') }}
        />

        {/* UNIFIED UPLOAD STUDIO — DROP ONCE, PROCESS OR HAND OFF */}
        <section className="section unified-hero-section">
          <div className="container">
            <UnifiedWorkspace />
          </div>
        </section>

        {/* TRUST & DIFFERENTIATION STRIP */}
        <section className="section proof-strip-section" aria-label="Privacy and technical guarantees">
          <div className="container">
            <div className="proof-strip">
              <div className="proof-item">
                <Lock size={20} />
                <div>
                  <strong>Zero server uploads</strong>
                  <span>Every pixel stays inside your browser&apos;s local Canvas engine.</span>
                </div>
              </div>
              <div className="proof-item">
                <Maximize2 size={20} />
                <div>
                  <strong>Physical &amp; DPI math</strong>
                  <span>Exact PX, CM, MM, inches &amp; 300 DPI calculations for print &amp; portals.</span>
                </div>
              </div>
              <div className="proof-item">
                <Minimize2 size={20} />
                <div>
                  <strong>Verified KB targeting</strong>
                  <span>Live Before/After slider with transparent quality impact feedback.</span>
                </div>
              </div>
              <div className="proof-item">
                <Cpu size={20} />
                <div>
                  <strong>Portable local workspace</strong>
                  <span>No accounts needed — export your presets &amp; favorites as JSON anytime.</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* EDITORIAL STUDIO CAPABILITIES SHOWCASE */}
        <section className="section showcase-section" aria-labelledby="showcase-heading">
          <div className="container">
            <div className="sectionhead">
              <div>
                <h2 id="showcase-heading">Studio-grade tools for high-stakes uploads</h2>
                <p>
                  Designed for exam portals, visa applications, print sheets, and clean web publishing — without
                  bloated menus.
                </p>
              </div>
              <Link className="text-link" href="/tools">
                Browse all 30 tools <ArrowRight size={16} />
              </Link>
            </div>

            <div className="editorial-showcase-grid">
              {EDITORIAL_WORKFLOWS.map((item) => (
                <article className="editorial-card" key={item.id}>
                  <Link href={`/${item.id}`} className="editorial-card-media" prefetch={false}>
                    <Image
                      src={item.image}
                      alt={item.alt}
                      width={800}
                      height={600}
                      className="editorial-card-img"
                    />
                  </Link>
                  <div className="editorial-card-body">
                    <span className="editorial-kicker">{item.kicker}</span>
                    <h3>{item.title}</h3>
                    <p>{item.copy}</p>
                    <div className="editorial-card-actions">
                      <Link href={`/${item.id}`} className="btn primary compact" prefetch={false}>
                        {item.cta} <ArrowRight size={14} />
                      </Link>
                      <Link href={item.secondary.href} className="editorial-secondary-link" prefetch={false}>
                        {item.secondary.label}
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* COMPLETE 30-TOOL DIRECTORY */}
        <section id="all-tools" className="section tools-home-section">
          <div className="container">
            <div className="sectionhead">
              <div>
                <div className="eyebrow">Every tool, clearly listed</div>
                <h2>Explore all 30 image tools</h2>
                <p>Pick any specialized tool below — or drop an image in the studio above to start fast.</p>
              </div>
            </div>
            <ToolCatalog showToolbar={false} />
          </div>
        </section>

        <AdSlot slot="home" />

        {/* POPULAR TOOLS & SIMPLE WORKFLOW */}
        <section className="section popular-section">
          <div className="container">
            <div className="sectionhead">
              <div>
                <div className="eyebrow">MOST FREQUENT</div>
                <h2>Popular image tools</h2>
                <p>Jump straight into the six most-used workflows across AJN BUZZ IMAGE.</p>
              </div>
            </div>
            <div className="popular-grid">
              {popular.map((id) => {
                const t = IMAGE_TOOLS.find((x) => x.id === id)!;
                return (
                  <Link className="popular-card" href={`/${id}`} key={id} prefetch={false}>
                    <div className="popular-icon">
                      <ToolIcon name={t.icon} size={20} />
                    </div>
                    <div>
                      <b>{t.name}</b>
                      <span>{t.summary}</span>
                    </div>
                    <ArrowRight size={16} />
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* THREE-STEP WORKFLOW */}
        <section className="section how-section">
          <div className="container">
            <div className="sectionhead">
              <div>
                <div className="eyebrow">SIMPLE WORKFLOW</div>
                <h2>Three steps from raw photo to verified file</h2>
              </div>
            </div>
            <div className="how-grid">
              <article className="how-step-card">
                <div className="how-step-media">
                  <Image
                    src="/images/studio/workflow-upload.jpg"
                    alt="Minimalist studio desk with a laptop ready to drop, select, or paste photos"
                    width={800}
                    height={600}
                    className="how-step-img"
                  />
                  <span className="how-step-num">01</span>
                </div>
                <div className="how-step-body">
                  <h3>Drop, paste, or pick a tool</h3>
                  <p>
                    Start in the unified studio above with drag-and-drop or Ctrl+V paste, or jump directly into any
                    of the 30 focused tools.
                  </p>
                </div>
              </article>
              <article className="how-step-card">
                <div className="how-step-media">
                  <Image
                    src="/images/studio/workflow-compare.jpg"
                    alt="Side-by-side photographic prints inspected with a brass loupe and millimeter ruler"
                    width={800}
                    height={600}
                    className="how-step-img"
                  />
                  <span className="how-step-num">02</span>
                </div>
                <div className="how-step-body">
                  <h3>Inspect live before &amp; after</h3>
                  <p>
                    Adjust exact KB targets, pixels, CM/MM/inches, 300 DPI headers, crop guides, or signature
                    cleanup and verify changes instantaneously.
                  </p>
                </div>
              </article>
              <article className="how-step-card">
                <div className="how-step-media">
                  <Image
                    src="/images/studio/workflow-export.jpg"
                    alt="Trimmed passport photo strips and fine-art prints arranged beside a studio laptop"
                    width={800}
                    height={600}
                    className="how-step-img"
                  />
                  <span className="how-step-num">03</span>
                </div>
                <div className="how-step-body">
                  <h3>Download locally &amp; continue</h3>
                  <p>
                    Save verified results straight from browser memory, send the output into another tool in one
                    click, or back up your saved presets as JSON.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="section faq-home">
          <div className="container narrow">
            <div className="sectionhead">
              <div>
                <div className="eyebrow">QUESTIONS &amp; TRANSPARENCY</div>
                <h2>How AJN BUZZ IMAGE handles your files</h2>
              </div>
            </div>
            <div className="home-faq">
              <details open>
                <summary>Are my personal photos or signatures uploaded to a server?</summary>
                <p>
                  No. All 30 image tools decode, resize, compress, crop, and encode images locally inside your web
                  browser using HTML5 Canvas and Web Workers. Your files stay on your device.
                </p>
              </details>
              <details>
                <summary>What happens if a portal requires an extreme KB limit (like 20 KB)?</summary>
                <p>
                  Our target compressor automatically searches quality levels and, when needed, scales dimensions
                  safely to stay at or under your KB cap. You will see a live Before/After comparison and a clear
                  clarity notice if heavy compression was required.
                </p>
              </details>
              <details>
                <summary>How do I keep my favorites and presets if I clear browser data or switch devices?</summary>
                <p>
                  Favorites, recent tools, and saved presets are stored locally in your browser for privacy. You
                  can export a portable JSON backup file anytime from the workspace bar or the Presets page and
                  import it on another device.
                </p>
              </details>
              <details>
                <summary>Need to edit or merge PDF files?</summary>
                <p>
                  AJN BUZZ IMAGE focuses strictly on 30 image tools. For PDF merging, splitting, or signing, visit
                  our separate companion workspace,{' '}
                  <a href="https://ajnpdf.com" target="_blank" rel="noopener noreferrer" className="inline-link">
                    AJN PDF <ExternalLink size={12} />
                  </a>
                  .
                </p>
              </details>
            </div>
          </div>
        </section>

        {/* COMPACT AJN ECOSYSTEM STRIP */}
        <AjnProductsSection />
      </main>
    </Page>
  );
}
