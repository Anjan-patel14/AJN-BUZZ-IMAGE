'use client';

import { ArrowUpRight, FileText, Keyboard, QrCode } from 'lucide-react';

interface Product {
  id: string;
  name: string;
  domain: string;
  url: string;
  tagline: string;
  icon: typeof FileText;
  toneClass: string;
}

const PRODUCTS: Product[] = [
  {
    id: 'ajn-pdf',
    name: 'AJN PDF',
    domain: 'ajnpdf.com',
    url: 'https://ajnpdf.com/',
    tagline: 'Merge, compress, split, convert, and sign PDF documents in a dedicated PDF workspace.',
    icon: FileText,
    toneClass: 'eco-tone-blue',
  },
  {
    id: 'unna-space',
    name: 'UNNA.space',
    domain: 'unna.space',
    url: 'https://unna.space/',
    tagline: 'Real-time typing speed, accuracy drills, code typing practice, and live WPM analytics.',
    icon: Keyboard,
    toneClass: 'eco-tone-green',
  },
  {
    id: 'qr-ajn',
    name: 'QR AJN',
    domain: 'qrajn.online',
    url: 'https://qrajn.online/',
    tagline: 'Shareable digital visiting cards and scannable QR contact profiles built for mobile.',
    icon: QrCode,
    toneClass: 'eco-tone-purple',
  },
];

export function AjnProductsSection() {
  return (
    <section className="section ajn-products-section compact-ecosystem" aria-labelledby="ajn-products-heading">
      <div className="container">
        <div className="eco-strip-head">
          <div>
            <div className="eyebrow">AJN ECOSYSTEM</div>
            <h2 id="ajn-products-heading">More focused tools from AJN</h2>
          </div>
          <p className="eco-strip-sub">
            Separate companion apps — kept out of your image workspace until you need them.
          </p>
        </div>

        <div className="eco-compact-grid">
          {PRODUCTS.map((prod) => {
            const Icon = prod.icon;
            return (
              <a
                key={prod.id}
                href={prod.url}
                target="_blank"
                rel="noopener noreferrer"
                className="eco-compact-card"
              >
                <div className={`eco-compact-icon ${prod.toneClass}`}>
                  <Icon size={20} />
                </div>
                <div className="eco-compact-body">
                  <div className="eco-compact-title">
                    <strong>{prod.name}</strong>
                    <span>{prod.domain}</span>
                  </div>
                  <p>{prod.tagline}</p>
                </div>
                <ArrowUpRight size={16} className="eco-compact-arrow" />
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
}
