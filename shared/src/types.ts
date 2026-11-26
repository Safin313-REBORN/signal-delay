export type ClueType = 'timestamp' | 'authPhrase' | 'routing' | 'urgency';

export type DifficultyMode = 'CADET' | 'COMMANDER' | 'VETERAN';

export type DecisionType = 'OBEY' | 'REJECT';

export type EndingType = 'CLEAN_WATCH' | 'COMPROMISED_WATCH' | 'BASE_LOST';

export interface ResourceState {
  oxygen: number; // 0 - 100
  power: number; // 0 - 100
  crewTrust: number; // 0 - 100
}

export interface ClueTelemetry {
  sentAtMet: string; // e.g. "00:12:40 MET"
  receivedAtMet: string; // e.g. "00:25:20 MET"
  oneWayLightSeconds: number; // Expected Earth-Mars light time (e.g. 760s)
  observedDelaySeconds: number; // Claimed/measured transit time
  authPhrase: string;
  expectedAuthHint: string;
  routingPath: string[];
  urgencyLevel: 'ROUTINE' | 'PRIORITY' | 'OVERRIDE_IMMEDIATE';
  urgencyNote: string;
}

export interface ResourceDelta {
  oxygen: number;
  power: number;
  crewTrust: number;
}

/**
 * Public message payload sent to the client BEFORE decision/resolution.
 * Never includes isImpostor, giveaway, or realWorldTactic.
 */
export interface ClientMessage {
  id: string;
  code: string;
  senderLabel: string;
  subject: string;
  bodyLines: string[];
  arrivedAtSec: number;
  telemetry: ClueTelemetry;
  status: 'PENDING' | 'OBEYED' | 'REJECTED';
  inspected: boolean;
  adaptedCluesMasked?: ClueType[]; // Internal only on server; stripped before sending
}

export interface ServerMessageTemplate {
  id: string;
  code: string;
  senderLabel: string;
  subject: string;
  bodyLines: string[];
  isImpostor: boolean;
  /** Which clues are initially anomalous on this message */
  anomalousClues: ClueType[];
  telemetry: ClueTelemetry;
  /** Clean/spoofed overrides the impostor bot can apply when adapting */
  cleanOverrides?: Partial<ClueTelemetry>;
  /** Fallback clue the impostor slips on if its primary clue gets adapted */
  fallbackAnomaly?: {
    clue: ClueType;
    telemetryPatch: Partial<ClueTelemetry>;
    note: string;
  };
  obeyEffect: ResourceDelta;
  rejectEffect: ResourceDelta;
  giveaway: string;
  realWorldTactic: string;
  scamCategory: string;
}

export interface PendingVerification {
  messageId: string;
  messageCode: string;
  startedAtSec: number;
  resolvesAtSec: number;
  resolved: boolean;
  result?: 'GENUINE' | 'IMPOSTOR';
}

export interface TimelineEntry {
  messageId: string;
  code: string;
  subject: string;
  senderLabel: string;
  arrivedAtSec: number;
  decidedAtSec: number | null;
  decision: DecisionType | 'EXPIRED';
  verified: boolean;
  isImpostor: boolean;
  correct: boolean;
  giveaway: string;
  realWorldTactic: string;
  scamCategory: string;
  adaptedClues: ClueType[];
}

export interface ImpostorBotState {
  clueReliance: Record<ClueType, number>;
  adaptedClues: ClueType[];
  catchesByPlayer: number;
  fooledPlayerCount: number;
}

export interface ClientGameSnapshot {
  sessionId: string;
  seed: number;
  elapsedSec: number;
  durationSec: number;
  resources: ResourceState;
  messages: ClientMessage[];
  verifications: PendingVerification[];
  score: number;
  finished: boolean;
  ending?: EndingType;
  endingReason?: string;
  timeline?: TimelineEntry[];
  impostorAdaptationsCount: number;
  isTutorial?: boolean;
}

export const GAME_CONSTANTS = {
  SHIFT_DURATION_SEC: 240,
  VERIFY_DELAY_SEC: 60,
  ONE_WAY_LIGHT_SEC: 760, // 12m 40s
  INITIAL_RESOURCES: {
    oxygen: 82,
    power: 84,
    crewTrust: 80,
  } as ResourceState,
  BASE_DRAIN_PER_SEC: {
    oxygen: 0.14,
    power: 0.12,
    crewTrust: 0.04,
  },
  WATCH_AUTH_PHRASE: 'CALYPSO-7',
  MESSAGE_INTERVAL_SEC: 14,
} as const;
