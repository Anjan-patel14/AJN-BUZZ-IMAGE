import { buildPageMetadata } from '@/lib/seo';
import { Page } from '@/components/Shell';

export const metadata = buildPageMetadata({
  title: 'AJN BUZZ IMAGE FAQ',
  description:
    'Clear answers about target-KB image compression, passport A4 sheets, signature background cleaning, mobile memory limits, privacy, and local JSON backup.',
  path: '/faq',
  index: true,
});

const items = [
  [
    'How many image tools are included in AJN BUZZ IMAGE?',
    'AJN BUZZ IMAGE offers exactly 30 public browser-local image tools across Resize & Compress (5), Photo Size & DPI (10), Signature Tools (6), Crop & Edit (6), and Convert Images (3), plus the Unified Image Studio on the homepage.',
  ],
  [
    'Can I compress an image to an exact KB limit like 20 KB, 50 KB, or 100 KB?',
    'Yes. In Compress Image, Compress Image to KB, or Signature Size Reducer, enter your KB or MB target. The engine searches encoder quality first and scales dimensions only when required to fit under the limit. You can inspect the Before/After slider and see a clear warning if heavy compression was needed.',
  ],
  [
    'Why does PNG sometimes stay above my KB target?',
    'PNG is a lossless format and cannot discard photographic detail the way JPG or WebP can. If a strict KB limit cannot be reached in PNG without shrinking dimensions dramatically, use the one-click Switch to WebP or Switch to JPG button.',
  ],
  [
    'Do my photos or handwritten signatures get uploaded to a server?',
    'No. Every tool processes pixels locally inside your web browser using Canvas and Web Worker APIs. No account is required and your personal files stay on your device.',
  ],
  [
    'Does Passport Photo Maker guarantee official government approval?',
    'No online cropper can guarantee approval for every embassy or exam authority. Our presets follow common specifications (such as 35 × 45 mm or 2 × 2 in at 300 DPI) and provide visual framing guides plus an inspectable A4 print preview, but you should always verify your portal’s official lighting, expression, and head-size rules.',
  ],
  [
    'How do Passport background replacement and Signature Background Remover work?',
    'Both use local edge-connected color analysis and tolerance controls rather than cloud AI segmentation. Passport background fill works cleanly on plain, evenly lit walls. Signature Background Remover strips white/light paper backgrounds and includes Checkerboard, White, and Dark inspection backdrops plus manual Erase/Restore brushes.',
  ],
  [
    'What about very large images on mobile phones?',
    'Mobile browsers enforce strict Canvas memory limits. Images over 12 MP or 10 MB trigger a helpful advisory, and outputs are safely capped at 16.7 megapixels so your mobile browser tab stays responsive instead of crashing.',
  ],
  [
    'What happens to my favorites, recent tools, and presets if I clear browser data?',
    'Because AJN BUZZ IMAGE stores preferences privately in browser local storage with no login required, clearing site data resets them. You can export a portable JSON backup anytime from the Presets page or homepage workspace bar and re-import it on any browser or device.',
  ],
  [
    'Is Upscale Image an AI generator?',
    'No. Upscale Image uses high-quality bicubic browser resampling to enlarge dimensions cleanly up to 4× (capped at 16.7 MP for browser stability) and labels this capability transparently.',
  ],
];

export default function FAQ() {
  return (
    <Page>
      <main className="section page-top">
        <div className="container narrow">
          <div className="eyebrow">FAQ</div>
          <h1 className="page-title">Clear answers about AJN BUZZ IMAGE.</h1>
          <div className="faq-list">
            {items.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </main>
    </Page>
  );
}
