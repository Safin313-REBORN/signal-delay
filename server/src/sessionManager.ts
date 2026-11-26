import { DecisionType, GameEngine } from '@signal-delay/shared';
import { Server as SocketIOServer } from 'socket.io';
import { LeaderboardDb } from './db.js';

interface ActiveSession {
  engine: GameEngine;
  callsign: string;
  recorded: boolean;
  lastActivityAt: number;
}

export class SessionManager {
  private sessions = new Map<string, ActiveSession>();
  private intervalHandle: NodeJS.Timeout | null = null;

  constructor(
    private io: SocketIOServer,
    private db: LeaderboardDb
  ) {}

  startLoop(): void {
    if (this.intervalHandle) return;
    this.intervalHandle = setInterval(() => {
      const now = Date.now();
      for (const [sessionId, session] of this.sessions.entries()) {
        const snapBefore = session.engine.getSnapshot();
        if (!snapBefore.finished) {
          session.engine.tick(1);
          const snapAfter = session.engine.getSnapshot();
          this.io.to(sessionId).emit('game:state', snapAfter);

          if (snapAfter.finished && !session.recorded && !snapAfter.isTutorial && snapAfter.ending) {
            session.recorded = true;
            this.db.insertScore({
              callsign: session.callsign,
              score: snapAfter.score,
              ending: snapAfter.ending,
              seed: snapAfter.seed,
              survivedSec: snapAfter.elapsedSec,
            });
          }
        } else if (now - session.lastActivityAt > 15 * 60 * 1000) {
          this.sessions.delete(sessionId);
        }
      }
    }, 1000);
  }

  stopLoop(): void {
    if (this.intervalHandle) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }
  }

  startSession(
    sessionId: string,
    callsign: string,
    options: { seed?: number; isTutorial?: boolean; difficulty?: 'CADET' | 'COMMANDER' | 'VETERAN' }
  ) {
    const engine = new GameEngine({
      sessionId,
      seed: options.seed,
      isTutorial: options.isTutorial,
      difficulty: options.difficulty,
    });
    this.sessions.set(sessionId, {
      engine,
      callsign,
      recorded: false,
      lastActivityAt: Date.now(),
    });
    return engine.getSnapshot();
  }

  getSession(sessionId: string): ActiveSession | undefined {
    const s = this.sessions.get(sessionId);
    if (s) s.lastActivityAt = Date.now();
    return s;
  }

  inspect(sessionId: string, messageId: string) {
    const s = this.getSession(sessionId);
    if (!s) return null;
    s.engine.markInspected(messageId);
    return s.engine.getSnapshot();
  }

  verify(sessionId: string, messageId: string) {
    const s = this.getSession(sessionId);
    if (!s) return { ok: false, error: 'No active session' };
    const res = s.engine.requestVerify(messageId);
    return { ...res, snapshot: s.engine.getSnapshot() };
  }

  decide(sessionId: string, messageId: string, decision: DecisionType) {
    const s = this.getSession(sessionId);
    if (!s) return { ok: false, error: 'No active session' };
    const res = s.engine.decide(messageId, decision);
    const snapshot = s.engine.getSnapshot();

    if (snapshot.finished && !s.recorded && !snapshot.isTutorial && snapshot.ending) {
      s.recorded = true;
      this.db.insertScore({
        callsign: s.callsign,
        score: snapshot.score,
        ending: snapshot.ending,
        seed: snapshot.seed,
        survivedSec: snapshot.elapsedSec,
      });
    }

    return { ...res, snapshot };
  }
}
