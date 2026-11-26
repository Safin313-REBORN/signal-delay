import { GameEngine } from './engine.js';
import { ClueType, GAME_CONSTANTS } from './types.js';

export type TrainingFocus = ClueType | 'BALANCED';

export interface TrainedAgentProfile {
  focus: TrainingFocus;
  episodes: number;
  catchRatePct: number;
  falsePositivePct: number;
  avgScore: number;
  clueWeights: Record<ClueType, number>;
  trainedAt: string;
}

const AUTHORIZED_DSN = ['DSN-GOLDSTONE-14', 'DSN-MADRID-63', 'DSN-CANBERRA-43'];

function evaluateMessageWithWeights(
  telemetry: {
    observedDelaySeconds: number;
    oneWayLightSeconds: number;
    authPhrase: string;
    routingPath: string[];
    urgencyLevel: string;
  },
  weights: Record<ClueType, number>
): number {
  let suspicion = 0;

  if (Math.abs(telemetry.observedDelaySeconds - telemetry.oneWayLightSeconds) > 10) {
    suspicion += weights.timestamp;
  }
  if (telemetry.authPhrase !== GAME_CONSTANTS.WATCH_AUTH_PHRASE) {
    suspicion += weights.authPhrase;
  }
  const hasDsn = telemetry.routingPath.some((hop) => AUTHORIZED_DSN.includes(hop));
  const hasBadOrigin = telemetry.routingPath.some(
    (hop) => hop.includes('GOLDST0NE') || hop.includes('MGC') || hop.includes('EXT') || hop.includes('PHOBOS')
  );
  if (!hasDsn || hasBadOrigin) {
    suspicion += weights.routing;
  }
  if (telemetry.urgencyLevel === 'OVERRIDE_IMMEDIATE') {
    suspicion += weights.urgency;
  }

  return suspicion;
}

/**
 * Trains a deterministic defense/detection agent over N simulated shifts
 * against the adaptive impostor bot, updating clue weights via perceptron-style
 * reinforcement updates.
 */
export function runAgentTraining(
  episodes: number,
  focus: TrainingFocus,
  baseSeed = 2026
): TrainedAgentProfile {
  const safeEpisodes = Math.max(5, Math.min(200, Math.floor(episodes)));
  const weights: Record<ClueType, number> = {
    timestamp: focus === 'timestamp' ? 1.4 : 1.0,
    authPhrase: focus === 'authPhrase' ? 1.4 : 1.0,
    routing: focus === 'routing' ? 1.4 : 1.0,
    urgency: focus === 'urgency' ? 1.4 : 1.0,
  };

  let totalImpostors = 0;
  let caughtImpostors = 0;
  let totalGenuine = 0;
  let falsePositives = 0;
  let scoreSum = 0;

  for (let ep = 0; ep < safeEpisodes; ep++) {
    const engine = new GameEngine({
      sessionId: `train-${ep}`,
      seed: baseSeed + ep * 37,
    });

    const decided = new Set<string>();
    for (let sec = 0; sec <= 240; sec += 14) {
      const snap = engine.getSnapshot();
      for (const msg of snap.messages) {
        if (decided.has(msg.id) || msg.status !== 'PENDING') continue;
        decided.add(msg.id);

        const suspicion = evaluateMessageWithWeights(msg.telemetry, weights);
        const decision = suspicion >= 0.9 ? 'REJECT' : 'OBEY';
        const res = engine.decide(msg.id, decision);

        if (res.wasImpostor) {
          totalImpostors += 1;
          if (decision === 'REJECT') {
            caughtImpostors += 1;
          } else {
            // Missed an impostor: boost weights on anomalous signals we can observe
            if (Math.abs(msg.telemetry.observedDelaySeconds - msg.telemetry.oneWayLightSeconds) > 10) {
              weights.timestamp = Math.min(2.5, weights.timestamp + 0.08);
            }
            if (msg.telemetry.authPhrase !== GAME_CONSTANTS.WATCH_AUTH_PHRASE) {
              weights.authPhrase = Math.min(2.5, weights.authPhrase + 0.08);
            }
            if (!msg.telemetry.routingPath.some((h) => AUTHORIZED_DSN.includes(h))) {
              weights.routing = Math.min(2.5, weights.routing + 0.08);
            }
            if (msg.telemetry.urgencyLevel === 'OVERRIDE_IMMEDIATE') {
              weights.urgency = Math.min(2.5, weights.urgency + 0.08);
            }
          }
        } else {
          totalGenuine += 1;
          if (decision === 'REJECT') {
            falsePositives += 1;
          }
        }
      }
      engine.tick(14);
      if (engine.getSnapshot().finished) break;
    }

    scoreSum += engine.getSnapshot().score;
  }

  return {
    focus,
    episodes: safeEpisodes,
    catchRatePct: totalImpostors > 0 ? Math.round((caughtImpostors / totalImpostors) * 100) : 100,
    falsePositivePct: totalGenuine > 0 ? Math.round((falsePositives / totalGenuine) * 100) : 0,
    avgScore: Math.round(scoreSum / safeEpisodes),
    clueWeights: {
      timestamp: Math.round(weights.timestamp * 100) / 100,
      authPhrase: Math.round(weights.authPhrase * 100) / 100,
      routing: Math.round(weights.routing * 100) / 100,
      urgency: Math.round(weights.urgency * 100) / 100,
    },
    trainedAt: new Date().toISOString(),
  };
}
