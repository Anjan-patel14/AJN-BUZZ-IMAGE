import Link from 'next/link';
import {
  BadgeCheck,
  CloudOff,
  Columns2,
  HardDrive,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { buildPageMetadata } from '@/lib/seo';
import { Page } from '@/components/Shell';

export const metadata = buildPageMetadata({
  title: 'AJN BUZZ IMAGE Features',
  description:
    'Explore the Unified Image Studio, target-KB compression with Before/After comparison, 300 DPI passport A4 sheets, signature cleanup, and browser-local privacy.',
  path: '/features',
  index: true,
});

const features = [
  [
    Sparkles,
    'Unified Image Studio',
    'Drop an image once on the homepage to get smart recommendations, run instant actions, and hand off seamlessly into any of the 30 specialized tools.',
  ],
  [
    SlidersHorizontal,
    'Verified target-KB compression',
    'Enter any KB or MB target. The engine searches quality levels and scales safely only when required, reporting exact clarity impact and warnings.',
  ],
  [
    Columns2,
    'Live Before / After inspection',
    'Drag a split slider directly on the preview stage to compare source detail against compressed, resized, or edited output before downloading.',
  ],
  [
    CloudOff,
    '100% browser-local processing',
    'All 30 tools decode and encode pixels directly inside your browser via Canvas and Web Workers — personal photos and signatures never leave your device.',
  ],
  [
    BadgeCheck,
    'Honest, transparent specifications',
    'Exact PX/CM/MM/IN and 300 DPI math, inspectable A4 passport print previews, and clear notices on plain-wall background fill and browser pixel caps.',
  ],
  [
    HardDrive,
    'Portable local presets & backup',
    'Save custom settings as reusable presets with zero sign-in required, and export/import a single JSON backup file across browsers or devices.',
  ],
] as const;

export default function Features() {
  return (
    <Page>
      <main className="section page-top">
        <div className="container">
          <div className="eyebrow">Product features</div>
          <h1 className="page-title">Precision image processing without accounts or server uploads.</h1>
          <p className="lead">
            AJN BUZZ IMAGE combines a fast unified workspace with 30 focused tools — engineered for live
            visual verification and complete local privacy.
          </p>
          <div className="feature-grid feature-page-grid">
            {features.map(([Icon, title, body]) => (
              <div className="feature-card" key={title}>
                <div className="feature-icon">
                  <Icon size={20} />
                </div>
                <h3>{title}</h3>
                <p>{body}</p>
              </div>
            ))}
          </div>
          <div className="center-actions">
            <Link className="btn primary" href="/">
              Open Unified Studio
            </Link>
            <Link className="btn" href="/tools">
              Browse all 30 tools
            </Link>
          </div>
        </div>
      </main>
    </Page>
  );
}
