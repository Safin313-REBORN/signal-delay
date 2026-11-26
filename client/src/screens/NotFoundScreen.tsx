import { useGameStore } from '../store/gameStore';
import { Breadcrumbs } from '../components/Breadcrumbs';

export function NotFoundScreen() {
  const setScreen = useGameStore((s) => s.setScreen);

  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'var(--space-3)',
      }}
    >
      <section className="panel" style={{ maxWidth: 640, width: '100%' }} aria-label="Page Not Found">
        <div className="panel-header" style={{ background: 'var(--color-alarm)', color: 'var(--color-paper)' }}>
          <span>CARRIER LOST // HTTP 404</span>
          <span>UNKNOWN TELEMETRY PATH</span>
        </div>
        <div className="panel-body">
          <Breadcrumbs
            items={[
              { label: 'Home', href: '/', screen: 'MENU' },
              { label: '404 Signal Lost', href: '/404' },
            ]}
          />
          <h1 style={{ fontSize: 48, marginBottom: 12 }}>404 — SIGNAL NOT FOUND</h1>
          <p style={{ marginTop: 0, marginBottom: 20 }}>
            The requested Deep Space Network frequency does not exist on Ares Station. Use the
            verified internal links below to return to active operations.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <a
              href="/"
              className="btn btn-primary"
              onClick={(e) => {
                e.preventDefault();
                setScreen('MENU');
              }}
            >
              Mission Control Home
            </a>
            <a
              href="/leaderboard"
              className="btn"
              onClick={(e) => {
                e.preventDefault();
                setScreen('LEADERBOARD');
              }}
            >
              Leaderboard &amp; Credits
            </a>
            <a
              href="/legal"
              className="btn"
              onClick={(e) => {
                e.preventDefault();
                setScreen('LEGAL');
              }}
            >
              Privacy &amp; Terms
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}
