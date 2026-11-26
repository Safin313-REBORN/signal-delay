import { useGameStore } from '../store/gameStore';
import { CopyButton } from '../components/CopyButton';

export function DebriefScreen() {
  const snapshot = useGameStore((s) => s.snapshot);
  const startShift = useGameStore((s) => s.startShift);
  const setScreen = useGameStore((s) => s.setScreen);
  const fetchLeaderboard = useGameStore((s) => s.fetchLeaderboard);

  if (!snapshot) return null;

  const endingLabel =
    snapshot.ending === 'CLEAN_WATCH'
      ? 'SHIFT SURVIVED // CLEAN WATCH'
      : snapshot.ending === 'COMPROMISED_WATCH'
        ? 'SHIFT SURVIVED // COMPROMISED'
        : 'BASE LOST // SYSTEM FAILURE';

  const endingColor =
    snapshot.ending === 'CLEAN_WATCH'
      ? 'var(--color-teal)'
      : snapshot.ending === 'COMPROMISED_WATCH'
        ? 'var(--color-signal)'
        : 'var(--color-alarm)';

  const timeline = snapshot.timeline ?? [];

  return (
    <main style={{ minHeight: '100vh', padding: 'var(--space-4) var(--space-3)' }}>
      <div style={{ maxWidth: 1160, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
        <section className="panel">
          <div className="panel-header" style={{ background: endingColor, color: 'var(--color-paper)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              POST-SHIFT DEBRIEF // SEED #{snapshot.seed}
              <CopyButton text={String(snapshot.seed)} label="Copy Seed" />
            </span>
            <span>SURVIVED {snapshot.elapsedSec}s / {snapshot.durationSec}s</span>
          </div>
          <div className="panel-body">
            <h1 style={{ fontSize: 44, marginBottom: 8 }}>{endingLabel}</h1>
            <p className="mono" style={{ fontSize: 13, marginTop: 0, marginBottom: 16 }}>
              {snapshot.endingReason}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, marginBottom: 20 }} className="mono">
              <div>FINAL SCORE: <strong>{snapshot.score}</strong></div>
              <div>IMPOSTOR ADAPTATIONS: <strong>{snapshot.impostorAdaptationsCount}</strong></div>
              <div>O2: <strong>{snapshot.resources.oxygen}%</strong></div>
              <div>PWR: <strong>{snapshot.resources.power}%</strong></div>
              <div>TRUST: <strong>{snapshot.resources.crewTrust}%</strong></div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => startShift({ isTutorial: false })}
              >
                Play New Shift
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  fetchLeaderboard();
                  setScreen('LEADERBOARD');
                }}
              >
                View Leaderboard
              </button>
              <button type="button" className="btn no-print" onClick={() => window.print()}>
                Print Debrief
              </button>
              <button type="button" className="btn no-print" onClick={() => setScreen('MENU')}>
                Main Menu
              </button>
            </div>
          </div>
        </section>

        <section className="panel" aria-label="Replay Timeline">
          <div className="panel-header">
            <span>FORENSIC REPLAY TIMELINE</span>
            <span>{timeline.length} TRANSMISSIONS</span>
          </div>
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {timeline.map((entry) => (
              <article
                key={entry.messageId}
                style={{
                  padding: 14,
                  border: 'var(--rule)',
                  borderLeft: `6px solid ${entry.correct ? 'var(--color-teal)' : 'var(--color-alarm)'}`,
                  background: 'var(--color-paper-bright)',
                }}
              >
                <div
                  className="mono"
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    gap: 8,
                    fontSize: 11,
                    marginBottom: 6,
                  }}
                >
                  <span>
                    <strong>{entry.code}</strong> // {entry.senderLabel} // RX +{entry.arrivedAtSec}s
                  </span>
                  <span>
                    TRUTH: <strong>{entry.isImpostor ? 'IMPOSTOR' : 'GENUINE'}</strong> | YOUR ACTION:{' '}
                    <strong>{entry.decision}</strong> ({entry.correct ? 'CORRECT' : 'ERROR'})
                  </span>
                </div>

                <h3 style={{ fontSize: 20, marginBottom: 6 }}>{entry.subject}</h3>
                <p style={{ margin: '0 0 8px 0', fontSize: 14 }}>{entry.giveaway}</p>

                <div className="mono" style={{ fontSize: 11, color: 'var(--color-ink-muted)', display: 'flex', flexWrap: 'wrap', gap: 16 }}>
                  <span>
                    REAL-WORLD TACTIC: <strong style={{ color: 'var(--color-ink)' }}>{entry.realWorldTactic}</strong> ({entry.scamCategory})
                  </span>
                  {entry.adaptedClues.length > 0 && (
                    <span style={{ color: 'var(--color-signal)' }}>
                      IMPOSTOR ADAPTED: {entry.adaptedClues.join(', ').toUpperCase()}
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
