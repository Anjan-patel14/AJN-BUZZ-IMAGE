"use client";
import Link from 'next/link';
import { useEffect, useState } from 'react';

const KEY = 'ajn_buzz_cookie_consent';

export function CookieConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const sync = () => {
      try {
        setVisible(!localStorage.getItem(KEY));
      } catch {
        setVisible(false);
      }
    };
    sync();
    window.addEventListener('ajn-buzz-cookie-consent-changed', sync);
    return () => window.removeEventListener('ajn-buzz-cookie-consent-changed', sync);
  }, []);

  if (!visible) return null;

  const choose = (value: 'accepted' | 'essential') => {
    try {
      localStorage.setItem(KEY, value);
    } catch {}
    window.dispatchEvent(new Event('ajn-buzz-cookie-consent-changed'));
    setVisible(false);
  };

  return (
    <div className="cookie-consent" role="dialog" aria-label="Cookie and storage preferences">
      <div>
        <b>Cookies &amp; local storage</b>
        <p>
          Images process locally in your browser. Local storage saves presets and favorites; optional ads stay off unless enabled.{' '}
          <Link href="/privacy" style={{ textDecoration: 'underline', fontWeight: 700, color: 'var(--ajn-blue)' }}>
            Privacy
          </Link>
        </p>
      </div>
      <div className="cookie-actions">
        <button className="btn compact" type="button" onClick={() => choose('essential')}>
          Essential only
        </button>
        <button className="btn primary compact" type="button" onClick={() => choose('accepted')}>
          Allow optional ads
        </button>
      </div>
    </div>
  );
}
