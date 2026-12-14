'use client';

import Image from 'next/image';
import Link from 'next/link';
import {
  Bookmark,
  ExternalLink,
  Heart,
  History,
  Home,
  Menu,
  Search,
  SlidersHorizontal,
  Wrench,
  X,
} from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

function Brand() {
  return (
    <Link href="/" className="brand">
      <span className="brand-logo-shell">
        <Image src="/brand/ajn-buzz-logo.png" alt="" width={40} height={40} referrerPolicy="no-referrer" />
      </span>
      <span>
        <b>AJN BUZZ</b>
        <small>IMAGE STUDIO</small>
      </span>
    </Link>
  );
}

export function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className={`nav ajn-glass-card ${scrolled || open ? 'scrolled' : ''}`}>
      <div className="navin">
        <Brand />
        <nav className={`navlinks ${open ? 'open' : ''}`} aria-label="Main navigation">
          <Link href="/tools" className={isActive('/tools') ? 'active' : ''}>
            All 30 Tools
          </Link>
          <Link href="/compress-to-kb" className={isActive('/compress-to-kb') ? 'active' : ''}>
            Compress KB
          </Link>
          <Link href="/resize" className={isActive('/resize') ? 'active' : ''}>
            Resize
          </Link>
          <Link href="/passport-photo-maker" className={isActive('/passport-photo-maker') ? 'active' : ''}>
            Passport Photo
          </Link>
          <Link href="/signature-maker" className={isActive('/signature-maker') ? 'active' : ''}>
            Signature
          </Link>
        </nav>
        <div className="nav-actions">
          <Link
            href="/tools#home-tool-search"
            className="nav-icon"
            title="Search all 30 tools"
            aria-label="Search all 30 tools"
          >
            <Search size={17} />
          </Link>
          <div className="nav-utility">
            <Link
              href="/presets"
              className={isActive('/presets') ? 'active' : ''}
              title="Saved presets & backup"
              aria-label="Saved presets and local backup"
            >
              <Bookmark size={16} />
            </Link>
            <Link
              href="/favorites"
              className={isActive('/favorites') ? 'active' : ''}
              title="Favorites"
              aria-label="Saved favorites"
            >
              <Heart size={16} />
            </Link>
            <Link
              href="/recent"
              className={isActive('/recent') ? 'active' : ''}
              title="Recent tools"
              aria-label="Recently opened tools"
            >
              <History size={16} />
            </Link>
          </div>
          <button
            type="button"
            className="mobile-menu"
            aria-label={open ? 'Close mobile navigation menu' : 'Open mobile navigation menu'}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
        {open ? (
          <div className="mobile-nav-panel" role="dialog" aria-label="Mobile Navigation Drawer">
            <div className="mobile-quick">
              <Link href="/compress-to-kb" onClick={() => setOpen(false)}>
                Compress KB
              </Link>
              <Link href="/resize" onClick={() => setOpen(false)}>
                Resize
              </Link>
              <Link href="/passport-photo-maker" onClick={() => setOpen(false)}>
                Passport
              </Link>
              <Link href="/signature-maker" onClick={() => setOpen(false)}>
                Signature
              </Link>
            </div>
            <Link href="/tools" onClick={() => setOpen(false)}>
              All 30 Image Tools <span>›</span>
            </Link>
            <Link href="/presets" onClick={() => setOpen(false)}>
              Saved Presets &amp; Backup <span>›</span>
            </Link>
            <Link href="/favorites" onClick={() => setOpen(false)}>
              Favorites <span>›</span>
            </Link>
            <Link href="/recent" onClick={() => setOpen(false)}>
              Recent History <span>›</span>
            </Link>
            <Link href="/help" onClick={() => setOpen(false)}>
              Help &amp; Guides <span>›</span>
            </Link>
            <a href="https://ajnpdf.com" target="_blank" rel="noopener noreferrer">
              AJN PDF (Companion Site) <ExternalLink size={14} />
            </a>
          </div>
        ) : null}
      </div>
    </header>
  );
}

function MobileBottomNav() {
  const pathname = usePathname();
  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile bottom navigation">
      <div className="mobile-bottom-nav-inner ajn-glass-card">
        <Link href="/" className={pathname === '/' ? 'active' : ''}>
          <Home size={17} />
          <span>Studio</span>
        </Link>
        <Link href="/tools" className={pathname.startsWith('/tools') ? 'active' : ''}>
          <Wrench size={17} />
          <span>30 Tools</span>
        </Link>
        <Link href="/presets" className={pathname.startsWith('/presets') ? 'active' : ''}>
          <SlidersHorizontal size={17} />
          <span>Presets</span>
        </Link>
        <Link href="/recent" className={pathname.startsWith('/recent') ? 'active' : ''}>
          <History size={17} />
          <span>Recent</span>
        </Link>
      </div>
    </nav>
  );
}

const COOKIE_CONSENT_KEY = 'ajn_buzz_cookie_consent';

function FooterCookieBar() {
  const [choice, setChoice] = useState<'unset' | 'essential' | 'accepted'>('unset');

  useEffect(() => {
    const sync = () => {
      try {
        const stored = localStorage.getItem(COOKIE_CONSENT_KEY);
        if (stored === 'accepted' || stored === 'essential') {
          setChoice(stored);
        } else {
          setChoice('unset');
        }
      } catch {
        setChoice('essential');
      }
    };
    sync();
    window.addEventListener('storage', sync);
    window.addEventListener('ajn-buzz-cookie-consent-changed', sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('ajn-buzz-cookie-consent-changed', sync);
    };
  }, []);

  const updateChoice = (next: 'essential' | 'accepted') => {
    try {
      localStorage.setItem(COOKIE_CONSENT_KEY, next);
      window.dispatchEvent(new Event('ajn-buzz-cookie-consent-changed'));
      setChoice(next);
    } catch {}
  };

  return (
    <div className="footer-cookie-bar" role="region" aria-label="Cookie and local storage preferences">
      <div className="footer-cookie-copy">
        <strong>Cookies &amp; local storage:</strong>{' '}
        <span>
          Images process 100% locally in your browser; local storage saves presets &amp; favorites.
        </span>{' '}
        <Link href="/privacy" className="footer-cookie-link">
          Privacy Policy
        </Link>
      </div>
      <div className="footer-cookie-controls">
        <button
          type="button"
          className={`footer-cookie-btn ${choice !== 'accepted' ? 'active' : ''}`}
          aria-pressed={choice !== 'accepted'}
          onClick={() => updateChoice('essential')}
        >
          Essential only
        </button>
        <button
          type="button"
          className={`footer-cookie-btn ${choice === 'accepted' ? 'active' : ''}`}
          aria-pressed={choice === 'accepted'}
          onClick={() => updateChoice('accepted')}
        >
          Allow optional ads
        </button>
      </div>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer-grid">
        <div className="footer-brand">
          <Brand />
          <p>
            30 browser-local image tools for compression, physical &amp; pixel sizing, passport photos,
            signatures, editing, and format conversion. Files stay on your device.
          </p>
        </div>
        <div>
          <b>Popular tools</b>
          <Link href="/compress-to-kb">Compress Image to KB</Link>
          <Link href="/compress">Compress Image</Link>
          <Link href="/resize">Resize Image</Link>
          <Link href="/passport-photo-maker">Passport Photo Maker</Link>
          <Link href="/signature-maker">Signature Maker</Link>
        </div>
        <div>
          <b>Photo &amp; sizing</b>
          <Link href="/photo-35x45">35 × 45 mm Photo</Link>
          <Link href="/resize-cm">Resize in CM</Link>
          <Link href="/resize-mm">Resize in MM</Link>
          <Link href="/dpi-changer">DPI Changer</Link>
          <Link href="/crop">Crop Image</Link>
        </div>
        <div>
          <b>Your workspace</b>
          <Link href="/tools">All 30 Tools</Link>
          <Link href="/presets">Saved Presets &amp; Backup</Link>
          <Link href="/favorites">Favorites</Link>
          <Link href="/recent">Recent History</Link>
        </div>
        <div>
          <b>Support &amp; info</b>
          <Link href="/about">About</Link>
          <Link href="/features">Features</Link>
          <Link href="/help">Help Center</Link>
          <Link href="/faq">FAQ</Link>
          <Link href="/contact">Contact</Link>
        </div>
        <div>
          <b>Legal &amp; AJN Family</b>
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/terms">Terms of Use</Link>
          <a href="https://ajnpdf.com" target="_blank" rel="noopener noreferrer">
            AJN PDF
          </a>
          <span className="small muted">© {new Date().getFullYear()} AJN BUZZ IMAGE</span>
        </div>
      </div>
      <FooterCookieBar />
    </footer>
  );
}

export function Page({ children }: { children: React.ReactNode }) {
  return (
    <div className="ajn-page-shell">
      <Navbar />
      {children}
      <Footer />
      <MobileBottomNav />
    </div>
  );
}
