import { useState } from 'react';
import { DifficultyMode } from '@signal-delay/shared';
import { useGameStore } from '../store/gameStore';
import { MarsOrbital3D } from '../components/MarsOrbital3D';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { CopyButton } from '../components/CopyButton';

export function MenuScreen() {
  const callsign = useGameStore((s) => s.callsign);
  const offlineMode = useGameStore((s) => s.offlineMode);
  const difficulty = useGameStore((s) => s.difficulty);
  const setDifficulty = useGameStore((s) => s.setDifficulty);
  const trainedProfile = useGameStore((s) => s.trainedProfile);
  const startShift = useGameStore((s) => s.startShift);
  const setScreen = useGameStore((s) => s.setScreen);
  const fetchLeaderboard = useGameStore((s) => s.fetchLeaderboard);
  const [customSeed, setCustomSeed] = useState<string>('');

  const openLeaderboard = () => {
    fetchLeaderboard();
    setScreen('LEADERBOARD');
  };

  return (
    <main style={{ minHeight: '100vh', padding: 'var(--space-4) var(--space-3)' }}>
      <div style={{ maxWidth: 1160, margin: '0 auto' }}>
        <header
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingBottom: 16,
            marginBottom: 24,
            borderBottom: 'var(--rule-heavy)',
          }}
        >
          <div className="mono" style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span>
              OPERATOR: <strong>{callsign}</strong> // WATCH PHRASE:{' '}
              <strong style={{ color: 'var(--color-signal)' }}>CALYPSO-7</strong>
            </span>
            <CopyButton text="CALYPSO-7" label="Copy Phrase" />
          </div>
          <div className="mono" style={{ fontSize: 12 }}>
            MODE: {offlineMode ? 'OFFLINE SHOWCASE' : 'ONLINE SERVER'}
          </div>
        </header>

        <Breadcrumbs items={[{ label: 'Mission Control Home', href: '/' }]} />

        <div className="grid-12" style={{ alignItems: 'start' }}>
          <section className="panel col-7">
            <div className="panel-header">
              <span>ARES STATION // SHIFT BRIEFING</span>
              <span>DOC 76-MARS-OPS</span>
            </div>
            <div className="panel-body">
              <h1 style={{ fontSize: 56, marginBottom: 12 }}>SIGNAL DELAY</h1>
              <p style={{ fontSize: 16, maxWidth: 540, marginTop: 0, marginBottom: 24 }}>
                Command Mars Base Ares for one 4-minute shift. Mission Control directives
                arrive over a 12m 40s light-speed link — but an adaptive impostor is
                injecting spoofed orders.
              </p>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                  gap: 8,
                  marginBottom: 24,
                  padding: 12,
                  border: 'var(--rule)',
                  background: 'var(--color-paper-alt)',
                }}
              >
                <div>
                  <div className="mono" style={{ fontSize: 11, fontWeight: 600 }}>
                    SHIFT LENGTH
                  </div>
                  <div className="mono" style={{ fontSize: 18 }}>04:00 (240s)</div>
                </div>
                <div>
                  <div className="mono" style={{ fontSize: 11, fontWeight: 600 }}>
                    EARTH VERIFY
                  </div>
                  <div className="mono" style={{ fontSize: 18 }}>60s ROUND-TRIP</div>
                </div>
                <div>
                  <div className="mono" style={{ fontSize: 11, fontWeight: 600 }}>
                    FAIL CONDITION
                  </div>
                  <div className="mono" style={{ fontSize: 18 }}>ANY RESOURCE AT 0%</div>
                </div>
              </div>

              {/* Shift Options: Difficulty & Custom Seed */}
              <div
                style={{
                  border: 'var(--rule)',
                  padding: 12,
                  marginBottom: 20,
                  background: 'var(--color-paper-bright)',
                }}
              >
                <div className="mono" style={{ fontSize: 11, fontWeight: 600, marginBottom: 8 }}>
                  SHIFT OPTIONS // DIFFICULTY &amp; SEED
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                  {(
                    [
                      ['CADET', 'Cadet (0.75x drain, 45s verify)'],
                      ['COMMANDER', 'Commander (Standard 4-min)'],
                      ['VETERAN', 'Veteran (1.25x drain, 75s verify)'],
                    ] as [DifficultyMode, string][]
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      className={`btn ${difficulty === mode ? 'btn-primary' : ''}`}
                      style={{ padding: '6px 10px', fontSize: 11 }}
                      onClick={() => setDifficulty(mode)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                  <label htmlFor="seed-input" className="mono" style={{ fontSize: 11 }}>
                    SEED (OPTIONAL):
                  </label>
                  <input
                    id="seed-input"
                    type="number"
                    value={customSeed}
                    onChange={(e) => setCustomSeed(e.target.value)}
                    placeholder="Random"
                    className="mono"
                    style={{
                      width: 120,
                      padding: '5px 8px',
                      border: 'var(--rule)',
                      borderRadius: 'var(--radius)',
                      background: 'var(--color-paper)',
                      color: 'var(--color-ink)',
                      fontSize: 12,
                    }}
                  />
                  {trainedProfile && (
                    <span className="mono" style={{ fontSize: 11, color: 'var(--color-teal)' }}>
                      AGENT TRAINED ({trainedProfile.catchRatePct}% CATCH)
                    </span>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ padding: '14px 24px', fontSize: 14 }}
                  onClick={() => {
                    const parsedSeed = Number(customSeed);
                    startShift({
                      isTutorial: false,
                      seed: customSeed && Number.isFinite(parsedSeed) ? parsedSeed : undefined,
                    });
                  }}
                >
                  Begin 4-Minute Shift
                </button>
                <button
                  type="button"
                  className="btn btn-teal"
                  style={{ padding: '14px 20px', fontSize: 14 }}
                  onClick={() => startShift({ isTutorial: true })}
                >
                  40s Training Drill
                </button>
                <button type="button" className="btn" onClick={() => setScreen('TRAINING')}>
                  Train Agent Lab
                </button>
                <button type="button" className="btn" onClick={openLeaderboard}>
                  Leaderboard &amp; Credits
                </button>
                <button type="button" className="btn" onClick={() => setScreen('LEGAL')}>
                  Privacy, Terms &amp; Deletion
                </button>
                <button type="button" className="btn" onClick={() => setScreen('LOGIN')}>
                  Switch Callsign
                </button>
              </div>
            </div>
          </section>

          <aside className="panel col-5">
            <div className="panel-header">
              <span>PLANETARY TELEMETRY // MARS</span>
              <span>NASA/JPL/USGS PIA02992</span>
            </div>
            <div
              className="panel-body"
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 16,
              }}
            >
              <MarsOrbital3D
                height={250}
                interactive
                label="Interactive 3D Mars globe with MRO relay orbit"
              />
              <div className="mono" style={{ fontSize: 11, color: 'var(--color-ink-muted)', width: '100%' }}>
                DRAG TO ROTATE 3D MARS // ORBIT: MRO-RELAY-02
              </div>

              <div className="duotone-wrap" style={{ width: '100%', height: 110 }}>
                <img
                  src="/assets/mars-surface.jpg"
                  alt="Gale Crater landscape on Mars"
                  className="duotone-img"
                />
                <div className="duotone-tint-signal" />
              </div>
              <div className="mono" style={{ fontSize: 11, color: 'var(--color-ink-muted)', width: '100%' }}>
                SURFACE: GALE CRATER (NASA/JPL-CALTECH/MSSS PIA15691)
              </div>
            </div>
          </aside>
        </div>

        {/* Expandable FAQ */}
        <section className="panel" style={{ marginTop: 24 }} aria-label="Frequently Asked Questions">
          <div className="panel-header">
            <span>MISSION MANUAL // EXPANDABLE FAQ</span>
            <span>5 TOPICS</span>
          </div>
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <details className="faq-item">
              <summary className="mono" style={{ fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                How does the 760-second Earth-Mars light delay work?
              </summary>
              <p style={{ margin: '8px 0 0 0', fontSize: 13 }}>
                At current orbital distance, radio signals take ~760 seconds (12m 40s) one way.
                Any message claiming to be from Earth that arrives in 40s or 95s breaks physics.
              </p>
            </details>
            <details className="faq-item">
              <summary className="mono" style={{ fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                What happens when I press Verify (60s)?
              </summary>
              <p style={{ margin: '8px 0 0 0', fontSize: 13 }}>
                A verification pulse is sent to Earth and takes 60 seconds to resolve. Oxygen,
                Power, and Crew Trust keep draining and new transmissions keep arriving while you wait.
              </p>
            </details>
            <details className="faq-item">
              <summary className="mono" style={{ fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                How does the adaptive impostor bot learn?
              </summary>
              <p style={{ margin: '8px 0 0 0', fontSize: 13 }}>
                If you repeatedly reject impostors using a single clue (such as auth phrases),
                the deterministic rule engine spoofs that clue on future attacks while leaving at
                least one other forensic inconsistency so every message remains solvable.
              </p>
            </details>
            <details className="faq-item">
              <summary className="mono" style={{ fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                Can I play offline without an internet connection?
              </summary>
              <p style={{ margin: '8px 0 0 0', fontSize: 13 }}>
                Yes. SIGNAL DELAY includes a full client-side offline engine and local NASA
                assets so the showcase demo works without a backend or internet access.
              </p>
            </details>
            <details className="faq-item">
              <summary className="mono" style={{ fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                How do I delete my callsign and leaderboard data?
              </summary>
              <p style={{ margin: '8px 0 0 0', fontSize: 13 }}>
                Open Privacy, Terms &amp; Deletion and use the Data Deletion tab to remove your
                callsign from both local storage and the SQLite server database.
              </p>
            </details>
          </div>
        </section>
      </div>
    </main>
  );
}
