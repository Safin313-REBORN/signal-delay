import { ClueType, ImpostorBotState, ServerMessageTemplate } from './types.js';

const ADAPT_THRESHOLD = 2;

export function createInitialBotState(): ImpostorBotState {
  return {
    clueReliance: {
      timestamp: 0,
      authPhrase: 0,
      routing: 0,
      urgency: 0,
    },
    adaptedClues: [],
    catchesByPlayer: 0,
    fooledPlayerCount: 0,
  };
}

/**
 * Deterministic rule engine for the adaptive impostor.
 * Tracks which clues the player relies on when catching impostors,
 * and adapts future impostor transmissions to fix those clues.
 */
export function recordPlayerDecisionForBot(
  bot: ImpostorBotState,
  template: ServerMessageTemplate,
  activeAnomalies: ClueType[],
  decision: 'OBEY' | 'REJECT',
  inspected: boolean
): void {
  if (!template.isImpostor) return;

  if (decision === 'REJECT') {
    bot.catchesByPlayer += 1;
    const weight = inspected ? 1 : 0.5;
    for (const clue of activeAnomalies) {
      bot.clueReliance[clue] += weight;
      if (
        bot.clueReliance[clue] >= ADAPT_THRESHOLD &&
        !bot.adaptedClues.includes(clue)
      ) {
        bot.adaptedClues.push(clue);
      }
    }
  } else {
    bot.fooledPlayerCount += 1;
  }
}

/**
 * Applies deterministic adaptation to an outgoing impostor message.
 * If the player has relied heavily on a clue, the impostor patches it
 * using cleanOverrides, while ensuring at least one anomaly remains
 * (using fallbackAnomaly if needed) so the message stays solvable.
 */
export function adaptImpostorMessage(
  bot: ImpostorBotState,
  template: ServerMessageTemplate
): {
  telemetry: ServerMessageTemplate['telemetry'];
  activeAnomalies: ClueType[];
  adaptedCluesApplied: ClueType[];
} {
  if (!template.isImpostor) {
    return {
      telemetry: { ...template.telemetry, routingPath: [...template.telemetry.routingPath] },
      activeAnomalies: [...template.anomalousClues],
      adaptedCluesApplied: [],
    };
  }

  let telemetry: ServerMessageTemplate['telemetry'] = {
    ...template.telemetry,
    routingPath: [...template.telemetry.routingPath],
  };
  let activeAnomalies = [...template.anomalousClues];
  const adaptedCluesApplied: ClueType[] = [];

  for (const reliedClue of bot.adaptedClues) {
    if (!activeAnomalies.includes(reliedClue)) continue;

    // Only patch if we have a clean override AND either another anomaly remains or we have a fallback
    const remaining = activeAnomalies.filter((c) => c !== reliedClue);
    const canPatch =
      template.cleanOverrides &&
      (remaining.length > 0 || template.fallbackAnomaly !== undefined);

    if (!canPatch) continue;

    if (reliedClue === 'timestamp' && template.cleanOverrides?.observedDelaySeconds !== undefined) {
      telemetry.observedDelaySeconds = template.cleanOverrides.observedDelaySeconds;
      if (template.cleanOverrides.receivedAtMet) {
        telemetry.receivedAtMet = template.cleanOverrides.receivedAtMet;
      }
      activeAnomalies = remaining;
      adaptedCluesApplied.push(reliedClue);
    } else if (reliedClue === 'authPhrase' && template.cleanOverrides?.authPhrase) {
      telemetry.authPhrase = template.cleanOverrides.authPhrase;
      activeAnomalies = remaining;
      adaptedCluesApplied.push(reliedClue);
    } else if (reliedClue === 'routing' && template.cleanOverrides?.routingPath) {
      telemetry.routingPath = [...template.cleanOverrides.routingPath];
      activeAnomalies = remaining;
      adaptedCluesApplied.push(reliedClue);
    } else if (reliedClue === 'urgency' && template.cleanOverrides?.urgencyLevel) {
      telemetry.urgencyLevel = template.cleanOverrides.urgencyLevel;
      if (template.cleanOverrides.urgencyNote) {
        telemetry.urgencyNote = template.cleanOverrides.urgencyNote;
      }
      activeAnomalies = remaining;
      adaptedCluesApplied.push(reliedClue);
    }
  }

  // Ensure solvability: if all anomalies were patched, inject fallbackAnomaly
  if (activeAnomalies.length === 0 && template.fallbackAnomaly) {
    telemetry = {
      ...telemetry,
      ...template.fallbackAnomaly.telemetryPatch,
    };
    activeAnomalies.push(template.fallbackAnomaly.clue);
  }

  return { telemetry, activeAnomalies, adaptedCluesApplied };
}
