import { useState } from 'react';
import { runAgentTraining, TrainingFocus } from '@signal-delay/shared';
import { useGameStore } from '../store/gameStore';
import { Breadcrumbs } from '../components/Breadcrumbs';

export function TrainingLabScreen() {
  const trainedProfile = useGameStore((s) => s.trainedProfile);
  const setTrainedProfile = useGameStore((s) => s.setTrainedProfile);
  const setScreen = useGameStore((s) => s.setScreen);

  const [focus, setFocus] = useState<TrainingFocus>(trainedProfile?.focus ?? 'BALANCED');
  const [episodes, setEpisodes] = useState<number>(50);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleTrain = () => {
    const result = runAgentTraining(episodes, focus);
    setTrainedProfile(result);
    setStatusMsg(
      `Trained ${result.episodes} simulated shifts (${result.focus}): ${result.catchRatePct}% impostor catch rate.`
    );
  };

  return (
    <main style={{ minHeight: '100vh', padding: 'var(--space-4) var(--space-3)' }}>
      <div style={{ maxWidth: 1080, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
        <Breadcrumbs
          items={[
            { label: 'Home', href: '/', screen: 'MENU' },
            { label: 'Agent Training Lab', href: '/training' },
          ]}
        />

        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <h1 style={{ fontSize: 42 }}>AGENT TRAINING LAB</h1>
          <button type="button" className="btn btn-primary" onClick={() => setScreen('MENU')}>
            Back to Mission Briefing
          </button>
        </div>

        <div className="grid-12" style={{ alignItems: 'start' }}>
          <section className="panel col-6">
            <div className="panel-header">
              <span>CONFIGURE TRAINING EPOCHS</span>
              <span>DETERMINISTIC RL</span>
            </div>
            <div className="panel-body">
              <p style={{ marginTop: 0, fontSize: 14 }}>
                Train your local ARES-7 detection agent against the adaptive impostor bot across
                simulated 4-minute shifts. Learned clue weights enhance your ARES-7 Advisor chatbot.
              </p>

              <label htmlFor="train-focus" className="mono" style={{ display: 'block', fontSize: 11, fontWeight: 600, marginBottom: 6 }}>
                DETECTION FOCUS
              </label>
              <select
                id="train-focus"
                value={focus}
                onChange={(e) => setFocus(e.target.value as TrainingFocus)}
                className="mono"
                style={{
                  width: '100%',
                  padding: '9px 10px',
                  border: 'var(--rule-heavy)',
                  borderRadius: 'var(--radius)',
                  background: 'var(--color-paper-bright)',
                  color: 'var(--color-ink)',
                  marginBottom: 14,
                }}
              >
                <option value="BALANCED">Balanced (All 4 Channels)</option>
                <option value="timestamp">Light-Delay Physics</option>
                <option value="authPhrase">Authentication Phrase</option>
                <option value="routing">DSN Relay Routing</option>
                <option value="urgency">Urgency &amp; Protocol</option>
              </select>

              <label htmlFor="train-episodes" className="mono" style={{ display: 'block', fontSize: 11, fontWeight: 600, marginBottom: 6 }}>
                SIMULATED SHIFTS ({episodes} EPISODES)
              </label>
              <input
                id="train-episodes"
                type="range"
                min={10}
                max={150}
                step={10}
                value={episodes}
                onChange={(e) => setEpisodes(Number(e.target.value))}
                style={{ width: '100%', marginBottom: 16 }}
              />

              <button type="button" className="btn btn-primary" onClick={handleTrain}>
                Run Agent Training
              </button>

              {statusMsg && (
                <div role="status" className="alert-success mono" style={{ marginTop: 14 }}>
                  {statusMsg}
                </div>
              )}
            </div>
          </section>

          <aside className="panel col-6">
            <div className="panel-header">
              <span>TRAINED MODEL METRICS</span>
              <span>{trainedProfile ? `${trainedProfile.episodes} SHIFTS` : 'UNTRAINED'}</span>
            </div>
            <div className="panel-body">
              {!trainedProfile ? (
                <p className="mono" style={{ fontSize: 13, color: 'var(--color-ink-muted)', margin: 0 }}>
                  No trained profile yet. Run training to inspect catch rates and clue weights.
                </p>
              ) : (
                <div className="mono" style={{ fontSize: 13 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 16 }}>
                    <div style={{ padding: 10, border: 'var(--rule)', background: 'var(--color-paper-bright)' }}>
                      <div style={{ fontSize: 10 }}>CATCH RATE</div>
                      <strong style={{ fontSize: 20, color: 'var(--color-teal)' }}>
                        {trainedProfile.catchRatePct}%
                      </strong>
                    </div>
                    <div style={{ padding: 10, border: 'var(--rule)', background: 'var(--color-paper-bright)' }}>
                      <div style={{ fontSize: 10 }}>FALSE POSITIVES</div>
                      <strong style={{ fontSize: 20 }}>{trainedProfile.falsePositivePct}%</strong>
                    </div>
                    <div style={{ padding: 10, border: 'var(--rule)', background: 'var(--color-paper-bright)' }}>
                      <div style={{ fontSize: 10 }}>AVG SCORE</div>
                      <strong style={{ fontSize: 20 }}>{trainedProfile.avgScore}</strong>
                    </div>
                  </div>

                  <div style={{ fontSize: 11, fontWeight: 600, marginBottom: 8 }}>
                    LEARNED CLUE WEIGHTS
                  </div>
                  {Object.entries(trainedProfile.clueWeights).map(([clue, weight]) => (
                    <div key={clue} style={{ marginBottom: 8 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
                        <span>{clue.toUpperCase()}</span>
                        <span>{weight.toFixed(2)}</span>
                      </div>
                      <div style={{ height: 8, border: 'var(--rule)', background: 'var(--color-paper-bright)' }}>
                        <div
                          style={{
                            height: '100%',
                            width: `${Math.min(100, (weight / 2.5) * 100)}%`,
                            background: 'var(--color-signal)',
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
