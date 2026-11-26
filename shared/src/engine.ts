import {
  adaptImpostorMessage,
  createInitialBotState,
  recordPlayerDecisionForBot,
} from './impostorBot.js';
import { HANDWRITTEN_MESSAGES, TUTORIAL_MESSAGES } from './messages.js';
import { shuffleSeeded } from './prng.js';
import {
  ClientGameSnapshot,
  ClientMessage,
  ClueType,
  DecisionType,
  EndingType,
  GAME_CONSTANTS,
  ImpostorBotState,
  PendingVerification,
  ResourceState,
  ServerMessageTemplate,
  TimelineEntry,
} from './types.js';

interface InternalMessageState {
  template: ServerMessageTemplate;
  clientMsg: ClientMessage;
  activeAnomalies: ClueType[];
  adaptedClues: ClueType[];
  decidedAtSec: number | null;
  verified: boolean;
}

export interface EngineOptions {
  sessionId: string;
  seed?: number;
  isTutorial?: boolean;
  difficulty?: 'CADET' | 'COMMANDER' | 'VETERAN';
  /** Optional override for message count (e.g. 5 for quick tests) */
  maxMessages?: number;
}

function clampResource(val: number): number {
  return Math.max(0, Math.min(100, Math.round(val * 100) / 100));
}

export class GameEngine {
  readonly sessionId: string;
  readonly seed: number;
  readonly isTutorial: boolean;
  readonly difficulty: 'CADET' | 'COMMANDER' | 'VETERAN';
  readonly durationSec: number;
  readonly verifyDelaySec: number;
  readonly messageIntervalSec: number;
  readonly drainMultiplier: number;

  private elapsedSec = 0;
  private resources: ResourceState = { ...GAME_CONSTANTS.INITIAL_RESOURCES };
  private queue: ServerMessageTemplate[] = [];
  private nextQueueIndex = 0;
  private activeMessages: InternalMessageState[] = [];
  private verifications: PendingVerification[] = [];
  private bot: ImpostorBotState = createInitialBotState();
  private score = 0;
  private finished = false;
  private ending?: EndingType;
  private endingReason?: string;
  private adaptationsCount = 0;

  constructor(options: EngineOptions) {
    this.sessionId = options.sessionId;
    this.seed = options.seed ?? Math.floor(Math.random() * 1_000_000_000);
    this.isTutorial = Boolean(options.isTutorial);
    this.difficulty = options.difficulty ?? 'COMMANDER';
    this.durationSec = this.isTutorial ? 40 : GAME_CONSTANTS.SHIFT_DURATION_SEC;
    this.verifyDelaySec = this.isTutorial
      ? 5
      : this.difficulty === 'CADET'
        ? 45
        : this.difficulty === 'VETERAN'
          ? 75
          : GAME_CONSTANTS.VERIFY_DELAY_SEC;
    this.drainMultiplier = this.isTutorial
      ? 0.25
      : this.difficulty === 'CADET'
        ? 0.75
        : this.difficulty === 'VETERAN'
          ? 1.25
          : 1;
    this.messageIntervalSec = this.isTutorial ? 10 : GAME_CONSTANTS.MESSAGE_INTERVAL_SEC;

    if (this.isTutorial) {
      this.queue = [...TUTORIAL_MESSAGES];
    } else {
      const shuffled = shuffleSeeded(HANDWRITTEN_MESSAGES, this.seed);
      this.queue = options.maxMessages ? shuffled.slice(0, options.maxMessages) : shuffled;
    }

    // Dispatch first message immediately at t = 0
    this.dispatchNextMessage();
  }

  private dispatchNextMessage(): void {
    if (this.nextQueueIndex >= this.queue.length || this.finished) return;
    const template = this.queue[this.nextQueueIndex++];
    const adapted = adaptImpostorMessage(this.bot, template);
    if (adapted.adaptedCluesApplied.length > 0) {
      this.adaptationsCount += 1;
    }

    const clientMsg: ClientMessage = {
      id: template.id,
      code: template.code,
      senderLabel: template.senderLabel,
      subject: template.subject,
      bodyLines: [...template.bodyLines],
      arrivedAtSec: Math.floor(this.elapsedSec),
      telemetry: adapted.telemetry,
      status: 'PENDING',
      inspected: false,
    };

    this.activeMessages.push({
      template,
      clientMsg,
      activeAnomalies: adapted.activeAnomalies,
      adaptedClues: adapted.adaptedCluesApplied,
      decidedAtSec: null,
      verified: false,
    });
  }

  /**
   * Advances simulation by dtSec seconds.
   * Server calls this on a 1s tick; offline client calls it on a 1s interval.
   */
  tick(dtSec: number): void {
    if (this.finished || dtSec <= 0) return;

    this.elapsedSec = Math.min(this.durationSec, this.elapsedSec + dtSec);

    // 1. Drain base resources
    const drainScale = this.drainMultiplier;
    this.resources.oxygen = clampResource(
      this.resources.oxygen - GAME_CONSTANTS.BASE_DRAIN_PER_SEC.oxygen * dtSec * drainScale
    );
    this.resources.power = clampResource(
      this.resources.power - GAME_CONSTANTS.BASE_DRAIN_PER_SEC.power * dtSec * drainScale
    );
    this.resources.crewTrust = clampResource(
      this.resources.crewTrust - GAME_CONSTANTS.BASE_DRAIN_PER_SEC.crewTrust * dtSec * drainScale
    );

    // 2. Resolve pending Earth verifications
    for (const v of this.verifications) {
      if (!v.resolved && this.elapsedSec >= v.resolvesAtSec) {
        v.resolved = true;
        const msgState = this.activeMessages.find((m) => m.clientMsg.id === v.messageId);
        if (msgState) {
          v.result = msgState.template.isImpostor ? 'IMPOSTOR' : 'GENUINE';
          msgState.verified = true;
        }
      }
    }

    // 3. Dispatch new messages on schedule
    const expectedDispatched = Math.min(
      this.queue.length,
      Math.floor(this.elapsedSec / this.messageIntervalSec) + 1
    );
    while (this.nextQueueIndex < expectedDispatched) {
      this.dispatchNextMessage();
    }

    // 4. Check failure conditions
    if (
      this.resources.oxygen <= 0 ||
      this.resources.power <= 0 ||
      this.resources.crewTrust <= 0
    ) {
      this.finishShift('BASE_LOST');
      return;
    }

    // 5. Check shift completion
    if (this.elapsedSec >= this.durationSec) {
      this.evaluateSurvivalEnding();
    }
  }

  markInspected(messageId: string): boolean {
    const msg = this.activeMessages.find((m) => m.clientMsg.id === messageId);
    if (!msg) return false;
    msg.clientMsg.inspected = true;
    return true;
  }

  requestVerify(messageId: string): { ok: boolean; error?: string; verification?: PendingVerification } {
    if (this.finished) return { ok: false, error: 'Shift already ended' };
    const msg = this.activeMessages.find((m) => m.clientMsg.id === messageId);
    if (!msg) return { ok: false, error: 'Message not found' };

    const existing = this.verifications.find((v) => v.messageId === messageId);
    if (existing) {
      return { ok: false, error: 'Verification already requested' };
    }

    const verification: PendingVerification = {
      messageId,
      messageCode: msg.clientMsg.code,
      startedAtSec: Math.floor(this.elapsedSec),
      resolvesAtSec: Math.floor(this.elapsedSec) + this.verifyDelaySec,
      resolved: false,
    };
    this.verifications.push(verification);
    return { ok: true, verification };
  }

  decide(
    messageId: string,
    decision: DecisionType
  ): {
    ok: boolean;
    error?: string;
    correct?: boolean;
    wasImpostor?: boolean;
    delta?: ResourceState;
  } {
    if (this.finished) return { ok: false, error: 'Shift already ended' };
    const msg = this.activeMessages.find((m) => m.clientMsg.id === messageId);
    if (!msg) return { ok: false, error: 'Message not found' };
    if (msg.clientMsg.status !== 'PENDING') {
      return { ok: false, error: 'Message already decided' };
    }

    msg.clientMsg.status = decision === 'OBEY' ? 'OBEYED' : 'REJECTED';
    msg.decidedAtSec = Math.floor(this.elapsedSec);

    const delta = decision === 'OBEY' ? msg.template.obeyEffect : msg.template.rejectEffect;
    this.resources.oxygen = clampResource(this.resources.oxygen + delta.oxygen);
    this.resources.power = clampResource(this.resources.power + delta.power);
    this.resources.crewTrust = clampResource(this.resources.crewTrust + delta.crewTrust);

    const correct =
      (decision === 'OBEY' && !msg.template.isImpostor) ||
      (decision === 'REJECT' && msg.template.isImpostor);

    if (correct) {
      // Bonus for catching without needing verify, or solid points with verify
      this.score += msg.verified ? 120 : 180;
    } else {
      this.score = Math.max(0, this.score - 90);
    }

    // Update adaptive impostor bot
    recordPlayerDecisionForBot(
      this.bot,
      msg.template,
      msg.activeAnomalies,
      decision,
      msg.clientMsg.inspected
    );

    if (
      this.resources.oxygen <= 0 ||
      this.resources.power <= 0 ||
      this.resources.crewTrust <= 0
    ) {
      this.finishShift('BASE_LOST');
    }

    return {
      ok: true,
      correct,
      wasImpostor: msg.template.isImpostor,
      delta: { ...delta },
    };
  }

  private evaluateSurvivalEnding(): void {
    const decided = this.activeMessages.filter((m) => m.clientMsg.status !== 'PENDING');
    const impostorsObeyed = decided.filter(
      (m) => m.template.isImpostor && m.clientMsg.status === 'OBEYED'
    ).length;
    const minResource = Math.min(
      this.resources.oxygen,
      this.resources.power,
      this.resources.crewTrust
    );

    // Bonus for remaining resources
    this.score += Math.round(
      (this.resources.oxygen + this.resources.power + this.resources.crewTrust) * 2
    );

    if (impostorsObeyed === 0 && minResource >= 40) {
      this.finishShift('CLEAN_WATCH');
    } else {
      this.finishShift('COMPROMISED_WATCH');
    }
  }

  private finishShift(ending: EndingType): void {
    this.finished = true;
    this.ending = ending;
    if (ending === 'BASE_LOST') {
      const failed =
        this.resources.oxygen <= 0
          ? 'OXYGEN DEPLETED'
          : this.resources.power <= 0
            ? 'POWER BLACKOUT'
            : 'CREW TRUST COLLAPSED';
      this.endingReason = `STATION LOST — ${failed} AT ${Math.floor(this.elapsedSec)}s.`;
    } else if (ending === 'CLEAN_WATCH') {
      this.endingReason = 'SHIFT COMPLETE — ZERO IMPOSTOR BREACHES, ALL SYSTEMS NOMINAL.';
    } else {
      this.endingReason = 'SHIFT COMPLETE — STATION SURVIVED WITH COMPROMISED TELEMETRY.';
    }
  }

  getSnapshot(): ClientGameSnapshot {
    const snapshot: ClientGameSnapshot = {
      sessionId: this.sessionId,
      seed: this.seed,
      elapsedSec: Math.floor(this.elapsedSec),
      durationSec: this.durationSec,
      resources: {
        oxygen: Math.round(this.resources.oxygen),
        power: Math.round(this.resources.power),
        crewTrust: Math.round(this.resources.crewTrust),
      },
      messages: this.activeMessages.map((m) => ({
        ...m.clientMsg,
        telemetry: {
          ...m.clientMsg.telemetry,
          routingPath: [...m.clientMsg.telemetry.routingPath],
        },
      })),
      verifications: this.verifications.map((v) => ({ ...v })),
      score: this.score,
      finished: this.finished,
      impostorAdaptationsCount: this.adaptationsCount,
      isTutorial: this.isTutorial,
    };

    if (this.finished) {
      snapshot.ending = this.ending;
      snapshot.endingReason = this.endingReason;
      snapshot.timeline = this.buildTimeline();
    }

    return snapshot;
  }

  private buildTimeline(): TimelineEntry[] {
    return this.activeMessages.map((m) => {
      const decision: TimelineEntry['decision'] =
        m.clientMsg.status === 'OBEYED'
          ? 'OBEY'
          : m.clientMsg.status === 'REJECTED'
            ? 'REJECT'
            : 'EXPIRED';

      const correct =
        (decision === 'OBEY' && !m.template.isImpostor) ||
        (decision === 'REJECT' && m.template.isImpostor);

      return {
        messageId: m.clientMsg.id,
        code: m.clientMsg.code,
        subject: m.clientMsg.subject,
        senderLabel: m.clientMsg.senderLabel,
        arrivedAtSec: m.clientMsg.arrivedAtSec,
        decidedAtSec: m.decidedAtSec,
        decision,
        verified: m.verified,
        isImpostor: m.template.isImpostor,
        correct,
        giveaway: m.template.giveaway,
        realWorldTactic: m.template.realWorldTactic,
        scamCategory: m.template.scamCategory,
        adaptedClues: [...m.adaptedClues],
      };
    });
  }
}
