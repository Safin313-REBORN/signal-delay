import { create } from 'zustand';
import { io, Socket } from 'socket.io-client';
import {
  ClientGameSnapshot,
  DecisionType,
  DifficultyMode,
  EndingType,
  GameEngine,
  TrainedAgentProfile,
} from '@signal-delay/shared';
import { telemetryAudio } from '../audio/synth';

export type ScreenId =
  | 'BOOT'
  | 'LOGIN'
  | 'MENU'
  | 'CONSOLE'
  | 'DEBRIEF'
  | 'LEADERBOARD'
  | 'TRAINING'
  | 'LEGAL'
  | 'NOT_FOUND';

export const SCREEN_PATHS: Record<ScreenId, string> = {
  BOOT: '/',
  MENU: '/',
  LOGIN: '/login',
  CONSOLE: '/console',
  DEBRIEF: '/debrief',
  LEADERBOARD: '/leaderboard',
  TRAINING: '/training',
  LEGAL: '/legal',
  NOT_FOUND: '/404',
};

export function screenFromPathname(pathname: string): ScreenId {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  switch (normalized) {
    case '/':
      return 'BOOT';
    case '/login':
      return 'LOGIN';
    case '/leaderboard':
      return 'LEADERBOARD';
    case '/training':
      return 'TRAINING';
    case '/legal':
      return 'LEGAL';
    case '/console':
    case '/debrief':
      return 'LOGIN';
    default:
      return 'NOT_FOUND';
  }
}

function pushScreenUrl(screen: ScreenId): void {
  if (typeof window === 'undefined') return;
  const target = SCREEN_PATHS[screen];
  if (target && window.location.pathname !== target) {
    window.history.pushState({ screen }, '', target);
  }
}

export interface LeaderboardEntry {
  id: number | string;
  callsign: string;
  score: number;
  ending: EndingType;
  seed: number;
  survived_sec: number;
  created_at: string;
}

interface DecisionFeedback {
  messageId: string;
  correct: boolean;
  wasImpostor: boolean;
  timestamp: number;
}

interface GameStoreState {
  screen: ScreenId;
  callsign: string;
  isGuest: boolean;
  token: string | null;
  offlineMode: boolean;
  serverAvailable: boolean;
  snapshot: ClientGameSnapshot | null;
  selectedMessageId: string | null;
  inspectOpen: boolean;
  lastFeedback: DecisionFeedback | null;
  distortionActive: boolean;
  muted: boolean;
  darkMode: boolean;
  difficulty: DifficultyMode;
  trainedProfile: TrainedAgentProfile | null;
  caption: string | null;
  leaderboard: LeaderboardEntry[];
  loadingLeaderboard: boolean;
  errorBanner: string | null;

  setScreen: (screen: ScreenId) => void;
  setOfflineMode: (offline: boolean) => void;
  setDifficulty: (difficulty: DifficultyMode) => void;
  setTrainedProfile: (profile: TrainedAgentProfile) => void;
  toggleMute: () => void;
  toggleDarkMode: () => void;
  setCaption: (caption: string | null) => void;
  clearError: () => void;

  login: (callsign: string, guest: boolean) => Promise<boolean>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<{ ok: boolean; message: string }>;
  startShift: (options?: { isTutorial?: boolean; seed?: number }) => void;
  selectMessage: (messageId: string) => void;
  openInspect: (messageId: string) => void;
  closeInspect: () => void;
  requestVerify: (messageId: string) => void;
  submitDecision: (messageId: string, decision: DecisionType) => void;
  fetchLeaderboard: () => Promise<void>;
  deleteCallsignData: (callsign: string) => Promise<{ ok: boolean; message: string }>;
  abortToMenu: () => void;
}

const LOCAL_LB_KEY = 'signal_delay_offline_leaderboard_v1';
let socket: Socket | null = null;
let offlineEngine: GameEngine | null = null;
let offlineTimer: ReturnType<typeof setInterval> | null = null;

function loadOfflineLeaderboard(): LeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_LB_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as LeaderboardEntry[];
  } catch {
    return [];
  }
}

function saveOfflineScore(callsign: string, snap: ClientGameSnapshot): void {
  if (snap.isTutorial || !snap.ending) return;
  const current = loadOfflineLeaderboard();
  current.push({
    id: `local-${Date.now()}`,
    callsign,
    score: snap.score,
    ending: snap.ending,
    seed: snap.seed,
    survived_sec: snap.elapsedSec,
    created_at: new Date().toISOString(),
  });
  current.sort((a, b) => b.score - a.score || b.survived_sec - a.survived_sec);
  localStorage.setItem(LOCAL_LB_KEY, JSON.stringify(current.slice(0, 20)));
}

function stopOfflineLoop(): void {
  if (offlineTimer) {
    clearInterval(offlineTimer);
    offlineTimer = null;
  }
  offlineEngine = null;
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  screen: typeof window !== 'undefined' ? screenFromPathname(window.location.pathname) : 'BOOT',
  callsign: '',
  isGuest: false,
  token: null,
  offlineMode: false,
  serverAvailable: true,
  snapshot: null,
  selectedMessageId: null,
  inspectOpen: false,
  lastFeedback: null,
  distortionActive: false,
  muted: false,
  darkMode:
    typeof window !== 'undefined' &&
    localStorage.getItem('signal_delay_theme_v1') === 'dark',
  difficulty: 'COMMANDER',
  trainedProfile: null,
  caption: null,
  leaderboard: [],
  loadingLeaderboard: false,
  errorBanner: null,

  setScreen: (screen) => {
    pushScreenUrl(screen);
    set({ screen, inspectOpen: false });
  },
  setOfflineMode: (offlineMode) => set({ offlineMode }),
  setDifficulty: (difficulty) => set({ difficulty }),
  setTrainedProfile: (trainedProfile) => set({ trainedProfile }),
  clearError: () => set({ errorBanner: null }),

  toggleDarkMode: () => {
    const next = !get().darkMode;
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = next ? 'dark' : 'light';
    }
    try {
      localStorage.setItem('signal_delay_theme_v1', next ? 'dark' : 'light');
    } catch {
      // Ignore storage error
    }
    set({ darkMode: next });
  },

  toggleMute: () => {
    const next = !get().muted;
    telemetryAudio.setMuted(next);
    set({ muted: next });
  },

  setCaption: (caption) => set({ caption }),

  login: async (rawCallsign, guest) => {
    const cleaned = rawCallsign.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 16);
    if (!guest && cleaned.length < 2) {
      set({ errorBanner: 'Callsign must be 2–16 characters (A-Z, 0-9, -, _).' });
      return false;
    }

    if (get().offlineMode) {
      const callsign = guest ? `GUEST-${Math.floor(1000 + Math.random() * 9000)}` : cleaned;
      set({
        callsign,
        isGuest: guest,
        token: 'offline-local-token',
        screen: 'MENU',
        errorBanner: null,
      });
      return true;
    }

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ callsign: cleaned, guest }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        set({ errorBanner: data.error || 'Login failed.' });
        return false;
      }
      const data = (await res.json()) as {
        token: string;
        callsign: string;
        isGuest: boolean;
      };
      set({
        token: data.token,
        callsign: data.callsign,
        isGuest: data.isGuest,
        serverAvailable: true,
        screen: 'MENU',
        errorBanner: null,
      });
      return true;
    } catch {
      // Auto-fallback to offline showcase mode if backend is unreachable
      const callsign = guest ? `GUEST-${Math.floor(1000 + Math.random() * 9000)}` : cleaned;
      set({
        offlineMode: true,
        serverAvailable: false,
        callsign,
        isGuest: guest,
        token: 'offline-local-token',
        screen: 'MENU',
        errorBanner: 'Backend unreachable — switched to Offline Showcase Mode.',
      });
      return true;
    }
  },

  logout: async () => {
    stopOfflineLoop();
    if (socket) {
      socket.disconnect();
      socket = null;
    }
    if (!get().offlineMode) {
      fetch('/api/auth/logout', { method: 'POST' }).catch(() => { });
    }
    pushScreenUrl('LOGIN');
    set({
      callsign: '',
      isGuest: false,
      token: null,
      snapshot: null,
      selectedMessageId: null,
      inspectOpen: false,
      screen: 'LOGIN',
    });
  },

  deleteAccount: async () => {
    const { callsign, token, offlineMode } = get();
    if (!callsign) return { ok: false, message: 'No active account signed in.' };

    const local = loadOfflineLeaderboard().filter((e) => e.callsign !== callsign);
    localStorage.setItem(LOCAL_LB_KEY, JSON.stringify(local));

    if (!offlineMode && token && token !== 'offline-local-token') {
      try {
        await fetch('/api/auth/delete-account', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // Ignore network error if server unreachable
      }
    }

    await get().logout();
    return { ok: true, message: `Account and data for ${callsign} permanently deleted.` };
  },

  startShift: (options) => {
    stopOfflineLoop();
    const { offlineMode, token, callsign, difficulty } = get();
    const isTutorial = Boolean(options?.isTutorial);
    const seed = options?.seed ?? Math.floor(Math.random() * 1_000_000);

    if (offlineMode || !token || token === 'offline-local-token') {
      offlineEngine = new GameEngine({
        sessionId: `offline-${Date.now()}`,
        seed,
        isTutorial,
        difficulty,
      });
      const initialSnap = offlineEngine.getSnapshot();
      set({
        snapshot: initialSnap,
        selectedMessageId: initialSnap.messages[0]?.id ?? null,
        inspectOpen: false,
        lastFeedback: null,
        screen: 'CONSOLE',
      });
      telemetryAudio.playIncomingSignal();

      offlineTimer = setInterval(() => {
        if (!offlineEngine) return;
        const prevCount = get().snapshot?.messages.length ?? 0;
        offlineEngine.tick(1);
        const nextSnap = offlineEngine.getSnapshot();
        if (nextSnap.messages.length > prevCount) {
          telemetryAudio.playIncomingSignal();
        }
        set((state) => ({
          snapshot: nextSnap,
          selectedMessageId: state.selectedMessageId ?? nextSnap.messages[0]?.id ?? null,
          screen: nextSnap.finished ? 'DEBRIEF' : state.screen,
          distortionActive: nextSnap.finished && nextSnap.ending === 'BASE_LOST',
        }));
        if (nextSnap.finished) {
          saveOfflineScore(callsign, nextSnap);
          stopOfflineLoop();
        }
      }, 1000);
      return;
    }

    // Online authoritative Socket.IO mode
    if (socket) {
      socket.disconnect();
      socket = null;
    }

    socket = io({ auth: { token } });

    socket.on('connect', () => {
      socket?.emit('game:start', { seed, isTutorial, difficulty });
    });

    socket.on('connect_error', () => {
      // Fallback gracefully to offline mode
      set({ offlineMode: true, serverAvailable: false });
      get().startShift({ isTutorial, seed });
    });

    socket.on('game:state', (nextSnap: ClientGameSnapshot) => {
      const prevCount = get().snapshot?.messages.length ?? 0;
      if (nextSnap.messages.length > prevCount && prevCount > 0) {
        telemetryAudio.playIncomingSignal();
      }
      set((state) => ({
        snapshot: nextSnap,
        selectedMessageId: state.selectedMessageId ?? nextSnap.messages[0]?.id ?? null,
        screen: nextSnap.finished ? 'DEBRIEF' : 'CONSOLE',
        distortionActive:
          nextSnap.finished && nextSnap.ending === 'BASE_LOST' ? true : state.distortionActive,
      }));
    });

    socket.on(
      'game:decision_result',
      (res: { messageId: string; correct: boolean; wasImpostor: boolean }) => {
        if (res.wasImpostor || !res.correct) {
          telemetryAudio.playImpostorExposed();
          set({ distortionActive: true });
          setTimeout(() => set({ distortionActive: false }), 550);
        } else {
          telemetryAudio.playCorrectDecision();
        }
        set({
          lastFeedback: {
            messageId: res.messageId,
            correct: res.correct,
            wasImpostor: res.wasImpostor,
            timestamp: Date.now(),
          },
        });
      }
    );

    socket.on('game:error', (err: { error?: string }) => {
      set({ errorBanner: err.error || 'Server error' });
    });
  },

  selectMessage: (messageId) => set({ selectedMessageId: messageId }),

  openInspect: (messageId) => {
    set({ inspectOpen: true, selectedMessageId: messageId });
    if (offlineEngine) {
      offlineEngine.markInspected(messageId);
      set({ snapshot: offlineEngine.getSnapshot() });
    } else if (socket?.connected) {
      socket.emit('game:inspect', { messageId });
    }
  },

  closeInspect: () => set({ inspectOpen: false }),

  requestVerify: (messageId) => {
    telemetryAudio.playVerifyPing();
    if (offlineEngine) {
      const res = offlineEngine.requestVerify(messageId);
      if (!res.ok) {
        set({ errorBanner: res.error ?? 'Cannot verify' });
        return;
      }
      set({ snapshot: offlineEngine.getSnapshot() });
    } else if (socket?.connected) {
      socket.emit('game:verify', { messageId });
    }
  },

  submitDecision: (messageId, decision) => {
    if (offlineEngine) {
      const res = offlineEngine.decide(messageId, decision);
      if (!res.ok) {
        set({ errorBanner: res.error ?? 'Decision failed' });
        return;
      }
      const nextSnap = offlineEngine.getSnapshot();
      if (res.wasImpostor || !res.correct) {
        telemetryAudio.playImpostorExposed();
        set({ distortionActive: true });
        setTimeout(() => set({ distortionActive: false }), 550);
      } else {
        telemetryAudio.playCorrectDecision();
      }
      if (nextSnap.finished) {
        saveOfflineScore(get().callsign, nextSnap);
        stopOfflineLoop();
      }
      set({
        snapshot: nextSnap,
        inspectOpen: false,
        screen: nextSnap.finished ? 'DEBRIEF' : 'CONSOLE',
        lastFeedback: {
          messageId,
          correct: Boolean(res.correct),
          wasImpostor: Boolean(res.wasImpostor),
          timestamp: Date.now(),
        },
      });
    } else if (socket?.connected) {
      set({ inspectOpen: false });
      socket.emit('game:decide', { messageId, decision });
    }
  },

  fetchLeaderboard: async () => {
    set({ loadingLeaderboard: true });
    if (get().offlineMode) {
      set({ leaderboard: loadOfflineLeaderboard() });
      set({ leaderboard: loadOfflineLeaderboard(), loadingLeaderboard: false });
      return;
    }
    try {
      const res = await fetch('/api/leaderboard?limit=20');
      if (!res.ok) throw new Error('Failed');
      const data = (await res.json()) as { entries: LeaderboardEntry[] };
      set({ leaderboard: data.entries });
      set({ leaderboard: data.entries, loadingLeaderboard: false });
    } catch {
      set({ leaderboard: loadOfflineLeaderboard() });
      set({ leaderboard: loadOfflineLeaderboard(), loadingLeaderboard: false });
    }
  },

  deleteCallsignData: async (rawCallsign) => {
    const cleaned = rawCallsign.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 16);
    if (cleaned.length < 2) {
      return { ok: false, message: 'Enter a valid callsign (2–16 characters).' };
    }

    // Clear local storage entries for this callsign
    const local = loadOfflineLeaderboard().filter((e) => e.callsign !== cleaned);
    localStorage.setItem(LOCAL_LB_KEY, JSON.stringify(local));

    if (get().offlineMode) {
      set({ leaderboard: local });
      return { ok: true, message: `Deleted local records for ${cleaned}.` };
    }

    try {
      const token = get().token;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token && token !== 'offline-local-token') {
        headers.Authorization = `Bearer ${token}`;
      }
      const res = await fetch('/api/privacy/delete', {
        method: 'POST',
        headers,
        body: JSON.stringify({ callsign: cleaned }),
      });
      const data = (await res.json()) as { deletedRows?: number; error?: string };
      if (!res.ok) {
        return { ok: false, message: data.error || 'Deletion request failed.' };
      }
      await get().fetchLeaderboard();
      return {
        ok: true,
        message: `Deleted ${data.deletedRows ?? 0} server record(s) and local data for ${cleaned}.`,
      };
    } catch {
      return {
        ok: true,
        message: `Cleared local records for ${cleaned} (server unreachable).`,
      };
    }
  },

  abortToMenu: () => {
    stopOfflineLoop();
    if (socket) {
      socket.disconnect();
      socket = null;
    }
    set({
      screen: 'MENU',
      snapshot: null,
      inspectOpen: false,
      selectedMessageId: null,
    });
  },
}));
