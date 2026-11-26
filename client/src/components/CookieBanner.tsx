import { useEffect, useState } from 'react';
import { useGameStore } from '../store/gameStore';

const CONSENT_KEY = 'signal_delay_cookie_consent_v1';

export type CookieConsentChoice = 'ESSENTIAL_ONLY' | 'ALL_ACCEPTED';

export function CookieBanner() {
  const setScreen = useGameStore((s) => s.setScreen);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CONSENT_KEY);
      if (!saved) setVisible(true);
    } catch {
      setVisible(true);
    }
  }, []);

  const choose = (choice: CookieConsentChoice) => {
    try {
      localStorage.setItem(
        CONSENT_KEY,
        JSON.stringify({ choice, savedAt: new Date().toISOString() })
      );
    } catch {
      // Ignore storage errors in restricted environments
    }
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <aside
      role="region"
      aria-label="Cookie and Local Storage Consent"
      style={{
        position: 'fixed',
        bottom: 16,
        left: 16,
        right: 16,
        zIndex: 70,
        maxWidth: 960,
        margin: '0 auto',
        border: 'var(--rule-heavy)',
        borderRadius: 'var(--radius)',
        background: 'var(--color-paper)',
        color: 'var(--color-ink)',
        padding: 16,
        boxShadow: '0 8px 24px rgba(16, 18, 20, 0.28)',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
        }}
      >
        <div style={{ flex: '1 1 420px' }}>
          <div className="mono" style={{ fontSize: 11, fontWeight: 600, marginBottom: 4 }}>
            COOKIE &amp; LOCAL STORAGE NOTICE (NO TRACKERS)
          </div>
          <p style={{ margin: 0, fontSize: 13 }}>
            SIGNAL DELAY uses only essential browser storage to remember your consent choice and
            offline leaderboard scores. We use zero advertising, analytics, or third-party
            tracking cookies.{' '}
            <button
              type="button"
              onClick={() => setScreen('LEGAL')}
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                color: 'var(--color-ink)',
                textDecoration: 'underline',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Read Cookie &amp; Privacy Policies
            </button>
            .
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            className="btn"
            onClick={() => choose('ESSENTIAL_ONLY')}
          >
            Essential Only
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => choose('ALL_ACCEPTED')}
          >
            Accept Essential Storage
          </button>
        </div>
      </div>
    </aside>
  );
}
