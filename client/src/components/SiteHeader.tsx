import { useEffect, useMemo, useState } from 'react';
import { ScreenId, useGameStore } from '../store/gameStore';

interface SearchEntry {
  title: string;
  keywords: string;
  screen: ScreenId;
}

const SEARCH_INDEX: SearchEntry[] = [
  { title: 'Mission Briefing & 3D Mars', keywords: 'home start shift tutorial mars 3d', screen: 'MENU' },
  { title: 'Agent Training Lab', keywords: 'train agent bot rl weights', screen: 'TRAINING' },
  { title: 'Operator Sign-In', keywords: 'login callsign guest consent age', screen: 'LOGIN' },
  { title: 'Leaderboard & Credits', keywords: 'scores nasa licence fonts', screen: 'LEADERBOARD' },
  { title: 'Privacy Policy & Data Deletion', keywords: 'privacy gdpr delete data cookies', screen: 'LEGAL' },
  { title: 'Terms & Refund Policy', keywords: 'terms refund free fees', screen: 'LEGAL' },
];

export function SiteHeader() {
  const screen = useGameStore((s) => s.screen);
  const callsign = useGameStore((s) => s.callsign);
  const darkMode = useGameStore((s) => s.darkMode);
  const toggleDarkMode = useGameStore((s) => s.toggleDarkMode);
  const setScreen = useGameStore((s) => s.setScreen);
  const logout = useGameStore((s) => s.logout);
  const fetchLeaderboard = useGameStore((s) => s.fetchLeaderboard);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        setQuery('');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const navigate = (target: ScreenId) => {
    setMobileOpen(false);
    setQuery('');
    if (target === 'LEADERBOARD') fetchLeaderboard();
    setScreen(target);
  };

  const homeTarget: ScreenId = callsign ? 'MENU' : 'LOGIN';

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return SEARCH_INDEX.filter(
      (item) =>
        item.title.toLowerCase().includes(q) || item.keywords.includes(q)
    );
  }, [query]);

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <a
          href="/"
          className="site-logo"
          onClick={(e) => {
            e.preventDefault();
            navigate(homeTarget);
          }}
        >
          <span className="site-logo-dot" aria-hidden="true" />
          <span>SIGNAL DELAY</span>
        </a>

        <div style={{ position: 'relative', flex: '0 1 220px' }} className="desktop-nav">
          <label htmlFor="site-search-input" className="skip-link">
            Search site
          </label>
          <input
            id="site-search-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages..."
            className="mono"
            style={{
              width: '100%',
              padding: '5px 8px',
              border: 'var(--rule)',
              borderRadius: 'var(--radius)',
              background: 'var(--color-paper-bright)',
              color: 'var(--color-ink)',
              fontSize: 11,
            }}
          />
          {matches.length > 0 && (
            <div
              role="listbox"
              aria-label="Search results"
              style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                marginTop: 4,
                border: 'var(--rule)',
                background: 'var(--color-paper)',
                zIndex: 60,
              }}
            >
              {matches.map((m) => (
                <button
                  key={m.title}
                  type="button"
                  onClick={() => navigate(m.screen === 'MENU' && !callsign ? 'LOGIN' : m.screen)}
                  className="mono"
                  style={{
                    display: 'block',
                    width: '100%',
                    textAlign: 'left',
                    padding: '8px 10px',
                    border: 'none',
                    borderBottom: 'var(--rule-faint)',
                    background: 'transparent',
                    color: 'var(--color-ink)',
                    fontSize: 11,
                    cursor: 'pointer',
                  }}
                >
                  {m.title}
                </button>
              ))}
            </div>
          )}
        </div>

        <nav className="desktop-nav" aria-label="Primary Navigation">
          <a
            href="/"
            className={`nav-link ${screen === 'MENU' || screen === 'LOGIN' ? 'is-active' : ''}`}
            onClick={(e) => {
              e.preventDefault();
              navigate(homeTarget);
            }}
          >
            {callsign ? 'Briefing' : 'Sign In'}
          </a>
          <a
            href="/leaderboard"
            className={`nav-link ${screen === 'LEADERBOARD' ? 'is-active' : ''}`}
            onClick={(e) => {
              e.preventDefault();
              navigate('LEADERBOARD');
            }}
          >
            Leaderboard
          </a>
          <a
            href="/training"
            className={`nav-link ${screen === 'TRAINING' ? 'is-active' : ''}`}
            onClick={(e) => {
              e.preventDefault();
              navigate('TRAINING');
            }}
          >
            Train Agent
          </a>
          <a
            href="/legal"
            className={`nav-link ${screen === 'LEGAL' ? 'is-active' : ''}`}
            onClick={(e) => {
              e.preventDefault();
              navigate('LEGAL');
            }}
          >
            Privacy
          </a>
          <button
            type="button"
            className="btn"
            style={{ padding: '4px 10px', fontSize: 11 }}
            onClick={toggleDarkMode}
            aria-pressed={darkMode}
          >
            {darkMode ? 'Light Mode' : 'Dark Mode'}
          </button>
          {callsign && (
            <button
              type="button"
              className="btn"
              style={{ padding: '4px 10px', fontSize: 11 }}
              onClick={() => logout()}
            >
              Logout
            </button>
          )}
        </nav>

        <div style={{ display: 'flex', gap: 6 }} className="mobile-menu-btn">
          <button
            type="button"
            className="btn"
            style={{ padding: '5px 8px', fontSize: 10 }}
            onClick={toggleDarkMode}
            aria-pressed={darkMode}
          >
            {darkMode ? 'Light' : 'Dark'}
          </button>
          <button
            type="button"
            className="btn"
            style={{ padding: '5px 10px', fontSize: 11 }}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            onClick={() => setMobileOpen((v) => !v)}
          >
            {mobileOpen ? 'Close' : 'Menu'}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          id="mobile-nav-drawer"
          className="mobile-nav-drawer"
          aria-label="Mobile Navigation"
        >
          <a
            href="/"
            className="mobile-nav-link"
            onClick={(e) => {
              e.preventDefault();
              navigate(homeTarget);
            }}
          >
            {callsign ? 'Mission Briefing' : 'Sign In'}
          </a>
          <a
            href="/leaderboard"
            className="mobile-nav-link"
            onClick={(e) => {
              e.preventDefault();
              navigate('LEADERBOARD');
            }}
          >
            Leaderboard &amp; Credits
          </a>
          <a
            href="/legal"
            className="mobile-nav-link"
            onClick={(e) => {
              e.preventDefault();
              navigate('LEGAL');
            }}
          >
            Privacy, Terms &amp; Deletion
          </a>
          {callsign && (
            <button
              type="button"
              className="btn"
              style={{ marginTop: 8 }}
              onClick={() => {
                setMobileOpen(false);
                logout();
              }}
            >
              Logout ({callsign})
            </button>
          )}
        </nav>
      )}
    </header>
  );
}
