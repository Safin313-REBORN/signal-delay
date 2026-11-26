import { useEffect } from 'react';
import { useGameStore } from '../store/gameStore';
import { Breadcrumbs } from '../components/Breadcrumbs';

export function LeaderboardScreen() {
  const leaderboard = useGameStore((s) => s.leaderboard);
  const loadingLeaderboard = useGameStore((s) => s.loadingLeaderboard);
  const offlineMode = useGameStore((s) => s.offlineMode);
  const fetchLeaderboard = useGameStore((s) => s.fetchLeaderboard);
  const setScreen = useGameStore((s) => s.setScreen);

  useEffect(() => {
    fetchLeaderboard();
  }, [fetchLeaderboard]);

  return (
    <main style={{ minHeight: '100vh', padding: 'var(--space-4) var(--space-3)' }}>
      <div style={{ maxWidth: 1120, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
        <Breadcrumbs
          items={[
            { label: 'Home', href: '/', screen: 'MENU' },
            { label: 'Leaderboard & Credits', href: '/leaderboard' },
          ]}
        />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1 style={{ fontSize: 42 }}>LEADERBOARD &amp; CREDITS</h1>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn" onClick={() => setScreen('LEGAL')}>
              Privacy &amp; Data Deletion
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setScreen('MENU')}>
              Back to Menu
            </button>
          </div>
        </div>

        <div className="grid-12" style={{ alignItems: 'start' }}>
          <section className="panel col-7">
            <div className="panel-header">
              <span>TOP WATCH COMMANDERS</span>
              <span>{offlineMode ? 'LOCAL STORAGE' : 'SQLITE SERVER'}</span>
            </div>
            <div className="panel-body">
              {loadingLeaderboard ? (
                <div className="mono" style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="loading-pulse" aria-hidden="true" />
                  <span>LOADING LEADERBOARD...</span>
                </div>
              ) : leaderboard.length === 0 ? (
                <p className="mono" style={{ fontSize: 13 }}>
                  No completed shifts recorded yet. Complete a 4-minute shift to post a score.
                </p>
              ) : (
                <div className="table-scroll">
                  <table className="mono" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                    <thead>
                      <tr style={{ borderBottom: 'var(--rule-heavy)', textAlign: 'left' }}>
                        <th style={{ padding: '6px 8px' }}>#</th>
                        <th style={{ padding: '6px 8px' }}>CALLSIGN</th>
                        <th style={{ padding: '6px 8px' }}>SCORE</th>
                        <th style={{ padding: '6px 8px' }}>ENDING</th>
                        <th style={{ padding: '6px 8px' }}>TIME</th>
                      </tr>
                    </thead>
                    <tbody>
                      {leaderboard.map((row, idx) => (
                        <tr key={row.id} style={{ borderBottom: 'var(--rule-faint)' }}>
                          <td style={{ padding: '8px' }}>{idx + 1}</td>
                          <td style={{ padding: '8px', fontWeight: 600 }}>{row.callsign}</td>
                          <td style={{ padding: '8px' }}>{row.score}</td>
                          <td style={{ padding: '8px' }}>{row.ending}</td>
                          <td style={{ padding: '8px' }}>{row.survived_sec}s</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          <aside className="panel col-5">
            <div className="panel-header">
              <span>CREDITS &amp; MEDIA LICENCES</span>
              <span>PUBLIC DOMAIN / OPEN SOURCE</span>
            </div>
            <div className="panel-body" style={{ fontSize: 13, lineHeight: 1.6 }}>
              <p style={{ marginTop: 0 }}>
                <strong>NASA Mars &amp; DSN Photography (Public Domain)</strong>
                <br />
                Used in accordance with NASA Media Usage Guidelines (no NASA insignia/logo
                displayed; no endorsement implied):
              </p>
              <ul className="mono" style={{ fontSize: 11, paddingLeft: 18 }}>
                <li>PIA02992 — Mars Digital Image Mosaic Globe (NASA/JPL/USGS)</li>
                <li>PIA15691 — First Color Landscape of Gale Crater (NASA/JPL-Caltech/MSSS)</li>
                <li>PIA13277 — Goldstone Deep Space Station 14 (NASA/JPL-Caltech)</li>
              </ul>
              <p>
                <strong>Typography</strong>: Barlow Condensed, IBM Plex Sans, IBM Plex Mono
                (SIL Open Font License 1.1).
              </p>
              <p style={{ marginBottom: 0 }}>
                <strong>Audio</strong>: Procedurally synthesized via Web Audio API with live
                accessibility captions.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
