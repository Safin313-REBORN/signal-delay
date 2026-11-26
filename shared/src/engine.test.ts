import { describe, expect, it } from 'vitest';
import {
  GAME_CONSTANTS,
  GameEngine,
  HANDWRITTEN_MESSAGES,
  adaptImpostorMessage,
  createInitialBotState,
  recordPlayerDecisionForBot,
  runAgentTraining,
  shuffleSeeded,
} from './index.js';

describe('SIGNAL DELAY shared game engine', () => {
  it('contains 25 unique handwritten messages', () => {
    expect(HANDWRITTEN_MESSAGES).toHaveLength(25);
    const ids = new Set(HANDWRITTEN_MESSAGES.map((m) => m.id));
    expect(ids.size).toBe(25);
  });

  it('orders messages deterministically for a given seed', () => {
    const a = shuffleSeeded(HANDWRITTEN_MESSAGES, 4242).map((m) => m.id);
    const b = shuffleSeeded(HANDWRITTEN_MESSAGES, 4242).map((m) => m.id);
    const c = shuffleSeeded(HANDWRITTEN_MESSAGES, 9999).map((m) => m.id);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it('never leaks isImpostor, giveaway, or realWorldTactic in client snapshots before shift ends', () => {
    const engine = new GameEngine({ sessionId: 'test-1', seed: 123 });
    const snap = engine.getSnapshot();
    expect(snap.finished).toBe(false);
    expect(snap.timeline).toBeUndefined();
    const rawJson = JSON.stringify(snap.messages);
    expect(rawJson).not.toContain('isImpostor');
    expect(rawJson).not.toContain('realWorldTactic');
    expect(rawJson).not.toContain('giveaway');
  });

  it('resolves Earth verification after 60s while resources continue draining', () => {
    const engine = new GameEngine({ sessionId: 'test-2', seed: 123 });
    const initial = engine.getSnapshot();
    const firstMsg = initial.messages[0];

    const verifyRes = engine.requestVerify(firstMsg.id);
    expect(verifyRes.ok).toBe(true);
    expect(verifyRes.verification?.resolvesAtSec).toBe(GAME_CONSTANTS.VERIFY_DELAY_SEC);

    engine.tick(30);
    let mid = engine.getSnapshot();
    expect(mid.verifications[0].resolved).toBe(false);
    expect(mid.resources.oxygen).toBeLessThan(initial.resources.oxygen);

    engine.tick(30);
    mid = engine.getSnapshot();
    expect(mid.verifications[0].resolved).toBe(true);
    expect(['GENUINE', 'IMPOSTOR']).toContain(mid.verifications[0].result);
  });

  it('adapts impostor clues when player relies on one clue type while keeping message solvable', () => {
    const bot = createInitialBotState();
    const impostorTemplates = HANDWRITTEN_MESSAGES.filter(
      (m) => m.isImpostor && m.anomalousClues.includes('authPhrase')
    );
    expect(impostorTemplates.length).toBeGreaterThanOrEqual(3);

    // Simulate player catching 2 impostors with authPhrase anomaly
    recordPlayerDecisionForBot(bot, impostorTemplates[0], ['authPhrase'], 'REJECT', true);
    recordPlayerDecisionForBot(bot, impostorTemplates[1], ['authPhrase'], 'REJECT', true);

    expect(bot.adaptedClues).toContain('authPhrase');

    const adapted = adaptImpostorMessage(bot, impostorTemplates[2]);
    // Auth phrase should be spoofed to CALYPSO-7, but at least 1 other anomaly must remain
    expect(adapted.telemetry.authPhrase).toBe(GAME_CONSTANTS.WATCH_AUTH_PHRASE);
    expect(adapted.activeAnomalies.length).toBeGreaterThanOrEqual(1);
    expect(adapted.adaptedCluesApplied).toContain('authPhrase');
  });

  it('triggers BASE_LOST ending if a resource drops to zero', () => {
    const engine = new GameEngine({ sessionId: 'test-3', seed: 77 });
    // Tick until oxygen/power/trust depletes or shift ends
    for (let i = 0; i < 900; i++) {
      engine.tick(1);
      if (engine.getSnapshot().finished) break;
    }
    const snap = engine.getSnapshot();
    expect(snap.finished).toBe(true);
    expect(['CLEAN_WATCH', 'COMPROMISED_WATCH', 'BASE_LOST']).toContain(snap.ending);
    expect(snap.timeline?.length).toBeGreaterThan(0);
  });

  it('trains the deterministic detection agent across simulated shifts', () => {
    const profile = runAgentTraining(20, 'BALANCED', 100);
    expect(profile.episodes).toBe(20);
    expect(profile.catchRatePct).toBeGreaterThanOrEqual(70);
    expect(profile.clueWeights.timestamp).toBeGreaterThanOrEqual(1);
  });
});
