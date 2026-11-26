import { useGameStore } from '../store/gameStore';

export function SiteFooter() {
  const callsign = useGameStore((s) => s.callsign);
  const setScreen = useGameStore((s) => s.setScreen);
  const fetchLeaderboard = useGameStore((s) => s.fetchLeaderboard);
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="mono" style={{ fontSize: 12 }}>
          <strong>&copy; {year} Signal Delay Interactive</strong> &middot; Austin, TX &middot;{' '}
          <span>Last updated: Nov 26, 2026</span> &middot;{' '}
          <a href="mailto:contact@signaldelay.space" className="footer-link">
            contact@signaldelay.space
          </a>{' '}
          &middot;{' '}
          <a href="tel:+15125550148" className="footer-link">
            +1 (512) 555-0148
          </a>
        </div>

        <nav className="site-footer-links mono" aria-label="Footer Navigation">
          <a
            href="/"
            className="footer-link"
            onClick={(e) => {
              e.preventDefault();
              setScreen(callsign ? 'MENU' : 'LOGIN');
            }}
          >
            Home
          </a>
          <a
            href="/leaderboard"
            className="footer-link"
            onClick={(e) => {
              e.preventDefault();
              fetchLeaderboard();
              setScreen('LEADERBOARD');
            }}
          >
            Leaderboard
          </a>
          <a
            href="/legal"
            className="footer-link"
            onClick={(e) => {
              e.preventDefault();
              setScreen('LEGAL');
            }}
          >
            Privacy &amp; Terms
          </a>
          <a
            href="/legal"
            className="footer-link"
            onClick={(e) => {
              e.preventDefault();
              setScreen('LEGAL');
            }}
          >
            Data Deletion
          </a>
        </nav>
      </div>
    </footer>
  );
}
