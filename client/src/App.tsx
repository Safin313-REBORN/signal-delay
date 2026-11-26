import { lazy, Suspense, useEffect } from 'react';
import { screenFromPathname, ScreenId, useGameStore } from './store/gameStore';
import { telemetryAudio } from './audio/synth';
import { usePageMeta } from './hooks/usePageMeta';
import { captureUtmParams } from './lib/utm';
import { trackEvent } from './lib/analytics';
import { initErrorTracking } from './lib/errorTracker';
import { BootScreen } from './screens/BootScreen';
import { LoginScreen } from './screens/LoginScreen';
import { CookieBanner } from './components/CookieBanner';
import { SiteHeader } from './components/SiteHeader';
import { SiteFooter } from './components/SiteFooter';
import { PageUtilities } from './components/PageUtilities';
import { ContactWidget } from './components/ContactWidget';
import { MissionChatbot } from './components/MissionChatbot';

const MenuScreen = lazy(() =>
  import('./screens/MenuScreen').then((m) => ({ default: m.MenuScreen }))
);
const TrainingLabScreen = lazy(() =>
  import('./screens/TrainingLabScreen').then((m) => ({ default: m.TrainingLabScreen }))
);
const ConsoleScreen = lazy(() =>
  import('./screens/ConsoleScreen').then((m) => ({ default: m.ConsoleScreen }))
);
const DebriefScreen = lazy(() =>
  import('./screens/DebriefScreen').then((m) => ({ default: m.DebriefScreen }))
);
const LeaderboardScreen = lazy(() =>
  import('./screens/LeaderboardScreen').then((m) => ({ default: m.LeaderboardScreen }))
);
const LegalScreen = lazy(() =>
  import('./screens/LegalScreen').then((m) => ({ default: m.LegalScreen }))
);
const NotFoundScreen = lazy(() =>
  import('./screens/NotFoundScreen').then((m) => ({ default: m.NotFoundScreen }))
);

const PAGE_META: Record<ScreenId, { title: string; description: string; path: string }> = {
  BOOT: {
    title: 'SIGNAL DELAY — Mars Operations Console',
    description: 'Initialize Ares Station Deep Space Network telemetry and 760-second Earth-Mars link.',
    path: '/',
  },
  LOGIN: {
    title: 'Sign In | SIGNAL DELAY — Mars Operations Console',
    description: 'Authorize your station callsign or play as guest with zero personal data collection.',
    path: '/login',
  },
  MENU: {
    title: 'Mission Briefing | SIGNAL DELAY — Mars Operations Console',
    description: 'Command Mars Base Ares for a 4-minute shift. Inspect 3D orbital telemetry or start the 40s training drill.',
    path: '/',
  },
  CONSOLE: {
    title: 'Active Shift Console | SIGNAL DELAY',
    description: 'Live Mars Base Ares operations console: verify Earth transmissions and defend against adaptive impostors.',
    path: '/console',
  },
  DEBRIEF: {
    title: 'Post-Shift Debrief | SIGNAL DELAY',
    description: 'Review your forensic transmission timeline, impostor giveaways, and real-world scam tactics.',
    path: '/debrief',
  },
  LEADERBOARD: {
    title: 'Leaderboard & Credits | SIGNAL DELAY',
    description: 'Top Watch Commander scores, NASA public-domain imagery credits, and open-source licences.',
    path: '/leaderboard',
  },
  TRAINING: {
    title: 'Agent Training Lab | SIGNAL DELAY',
    description: 'Train your deterministic ARES-7 detection agent across simulated Mars shifts.',
    path: '/training',
  },
  LEGAL: {
    title: 'Privacy, Terms & Data Deletion | SIGNAL DELAY',
    description: 'Read the SIGNAL DELAY Privacy Policy, Terms of Service, Refund Policy, Cookie Policy, and submit data deletion requests.',
    path: '/legal',
  },
  NOT_FOUND: {
    title: '404 Signal Not Found | SIGNAL DELAY',
    description: 'The requested Deep Space Network telemetry path could not be found.',
    path: '/404',
  },
};

export function App() {
  const screen = useGameStore((s) => s.screen);
  const snapshot = useGameStore((s) => s.snapshot);
  const selectedMessageId = useGameStore((s) => s.selectedMessageId);
  const darkMode = useGameStore((s) => s.darkMode);
  const setScreen = useGameStore((s) => s.setScreen);
  const caption = useGameStore((s) => s.caption);
  const setCaption = useGameStore((s) => s.setCaption);

  usePageMeta(PAGE_META[screen]);

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? 'dark' : 'light';
  }, [darkMode]);

  useEffect(() => {
    trackEvent('screen_view', screen);
  }, [screen]);

  useEffect(() => {
    captureUtmParams();
    const stopErrorTracking = initErrorTracking();
    const onPopState = () => {
      setScreen(screenFromPathname(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      stopErrorTracking();
      window.removeEventListener('popstate', onPopState);
    };
  }, [setScreen]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    telemetryAudio.setCaptionListener((text) => {
      setCaption(text);
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => setCaption(null), 2600);
    });
    return () => {
      telemetryAudio.setCaptionListener(null);
      if (timer) clearTimeout(timer);
    };
  }, [setCaption]);

  const showChrome = screen !== 'BOOT' && screen !== 'CONSOLE';

  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      {showChrome && <SiteHeader />}

      <div id="main-content" tabIndex={-1}>
        <Suspense
          fallback={
            <div className="mono" style={{ padding: 24, fontSize: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="loading-pulse" aria-hidden="true" />
              <span>LOADING TELEMETRY MODULE...</span>
            </div>
          }
        >
          {screen === 'BOOT' && <BootScreen />}
          {screen === 'LOGIN' && <LoginScreen />}
          {screen === 'MENU' && <MenuScreen />}
          {screen === 'CONSOLE' && <ConsoleScreen />}
          {screen === 'DEBRIEF' && <DebriefScreen />}
          {screen === 'LEADERBOARD' && <LeaderboardScreen />}
          {screen === 'TRAINING' && <TrainingLabScreen />}
          {screen === 'LEGAL' && <LegalScreen />}
          {screen === 'NOT_FOUND' && <NotFoundScreen />}
        </Suspense>
      </div>

      {showChrome && <SiteFooter />}
      {showChrome && <ContactWidget />}
      {(screen === 'MENU' || screen === 'CONSOLE' || screen === 'TRAINING') && (
        <MissionChatbot
          selectedMessage={
            snapshot?.messages.find((m) => m.id === selectedMessageId) ??
            snapshot?.messages[snapshot.messages.length - 1]
          }
        />
      )}
      <PageUtilities />
      <CookieBanner />

      {caption && (
        <div className="caption-strip" role="status" aria-live="polite">
          {caption}
        </div>
      )}
    </>
  );
}

export default App;
