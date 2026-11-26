import { useEffect, useState } from 'react';
import { useGameStore } from '../store/gameStore';

const BOOT_LINES = [
  'ARES-1 TELEMETRY TERMINAL // REV 1976.4',
  'INIT CARRIER: S-BAND 2295.00 MHZ ... LOCKED',
  'ANTENNA AZIMUTH TRIM: GOLDSTONE DSS-14 ... SYNCED',
  'EARTH-MARS ONE-WAY LIGHT DELAY: 760 SECONDS (12M 40S)',
  'WATCH AUTH PHRASE: CALYPSO-7 // READY FOR OPERATOR',
];

export function BootScreen() {
  const setScreen = useGameStore((s) => s.setScreen);
  const [visibleLines, setVisibleLines] = useState(1);

  useEffect(() => {
    const stepMs = 520;
    const interval = setInterval(() => {
      setVisibleLines((n) => Math.min(BOOT_LINES.length, n + 1));
    }, stepMs);

    const doneTimer = setTimeout(() => {
      setScreen('LOGIN');
    }, 3000);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') {
        e.preventDefault();
        setScreen('LOGIN');
      }
    };
    window.addEventListener('keydown', onKey);

    return () => {
      clearInterval(interval);
      clearTimeout(doneTimer);
      window.removeEventListener('keydown', onKey);
    };
  }, [setScreen]);

  return (
    <main
      style={{
        minHeight: '100vh',
        background: 'var(--color-ink)',
        color: 'var(--color-paper)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'var(--space-3)',
      }}
    >
      <section
        className="panel"
        style={{
          width: '100%',
          maxWidth: 680,
          background: 'var(--color-ink)',
          borderColor: 'var(--color-paper)',
        }}
        aria-label="Terminal Boot Sequence"
      >
        <div
          className="panel-header"
          style={{
            background: 'var(--color-ink)',
            color: 'var(--color-signal)',
            borderBottomColor: 'var(--color-paper)',
          }}
        >
          <span>DSN BOOT SEQUENCE</span>
          <span>3.0S AUTO-SYNC</span>
        </div>
        <div className="panel-body" style={{ minHeight: 220 }}>
          <h1 style={{ fontSize: 36, color: 'var(--color-paper)', marginBottom: 16 }}>
            SIGNAL DELAY
          </h1>
          <div className="mono" style={{ fontSize: 13, lineHeight: 1.8 }}>
            {BOOT_LINES.slice(0, visibleLines).map((line, i) => (
              <div key={i}>
                <span style={{ color: 'var(--color-teal)', marginRight: 8 }}>[OK]</span>
                <span>{line}</span>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 24, display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setScreen('LOGIN')}
            >
              Skip Boot <span className="kbd">SPACE</span>
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
