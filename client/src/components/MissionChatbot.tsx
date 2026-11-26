import { FormEvent, useState } from 'react';
import { ClientMessage, GAME_CONSTANTS } from '@signal-delay/shared';
import { useGameStore } from '../store/gameStore';

interface ChatLine {
  id: string;
  sender: 'USER' | 'ARES-7';
  text: string;
}

function generateBotReply(query: string, msg?: ClientMessage): string {
  const q = query.toLowerCase();
  const trained = useGameStore.getState().trainedProfile;
  const snap = useGameStore.getState().snapshot;

  if (q.includes('scam') || q.includes('tactic') || q.includes('real')) {
    return 'Common impostor tactics mirror real-world social engineering: (1) Artificial urgency ("DO NOT VERIFY"), (2) Lookalike sender typosquatting (GOLDST0NE vs GOLDSTONE), (3) Replay attacks with stale tokens, and (4) Speed-of-light timestamp impossibilities.';
  }

  if (q.includes('delay') || q.includes('light') || q.includes('time') || q.includes('physics')) {
    if (!msg) {
      return `Earth-Mars one-way light time is ${GAME_CONSTANTS.ONE_WAY_LIGHT_SEC}s (12m 40s). Any Earth message arriving faster than ~750s breaks the speed of light.`;
    }
    const delta = Math.abs(msg.telemetry.observedDelaySeconds - msg.telemetry.oneWayLightSeconds);
    return `${msg.code} reports ${msg.telemetry.observedDelaySeconds}s transit vs ${msg.telemetry.oneWayLightSeconds}s light-speed floor (delta ${delta}s). ${
      delta <= 10 ? 'Physics check: PLAUSIBLE.' : 'WARNING: Transit time violates light-delay physics!'
    }`;
  }

  if (q.includes('auth') || q.includes('phrase') || q.includes('key')) {
    if (!msg) {
      return `Current Watch Phrase is ${GAME_CONSTANTS.WATCH_AUTH_PHRASE}. Watch out for homoglyphs like CALYPS0-7 (zero instead of O).`;
    }
    const match = msg.telemetry.authPhrase === GAME_CONSTANTS.WATCH_AUTH_PHRASE;
    return `${msg.code} presents "${msg.telemetry.authPhrase}" vs expected "${GAME_CONSTANTS.WATCH_AUTH_PHRASE}". ${
      match ? 'Auth phrase matches.' : 'MISMATCH: Stale or spoofed watch phrase!'
    }`;
  }

  if (q.includes('route') || q.includes('dsn') || q.includes('hop')) {
    if (!msg) {
      return 'Authorized Deep Space Network stations: DSN-GOLDSTONE-14, DSN-MADRID-63, DSN-CANBERRA-43.';
    }
    return `${msg.code} routing chain: ${msg.telemetry.routingPath.join(' -> ')}. Check carefully for lookalikes (GOLDST0NE, HOUSTON-MGC) or local/external nodes.`;
  }

  if (q.includes('verify') || q.includes('resource') || q.includes('o2') || q.includes('power')) {
    if (!snap) {
      return 'Earth verification takes 60s on Commander (45s Cadet, 75s Veteran). Resources keep draining while you wait.';
    }
    const minRes = Math.min(snap.resources.oxygen, snap.resources.power, snap.resources.crewTrust);
    return `Current min resource is ${minRes}%. ${
      minRes < 35
        ? 'Resources are low — avoid unnecessary 60s waits unless telemetry is ambiguous.'
        : 'Reserves are healthy enough for a 60s Earth verification if needed.'
    }`;
  }

  if (msg) {
    const t = msg.telemetry;
    const delayDelta = Math.abs(t.observedDelaySeconds - t.oneWayLightSeconds);
    const flags: string[] = [];
    if (delayDelta > 10) flags.push(`transit=${t.observedDelaySeconds}s (expected ~${t.oneWayLightSeconds}s)`);
    if (t.authPhrase !== GAME_CONSTANTS.WATCH_AUTH_PHRASE) flags.push(`auth="${t.authPhrase}"`);
    if (t.urgencyLevel === 'OVERRIDE_IMMEDIATE') flags.push('OVERRIDE_IMMEDIATE urgency');
    const weightNote = trained
      ? ` [Trained Agent (${trained.focus}, ${trained.catchRatePct}% catch rate) active]`
      : '';
    return flags.length > 0
      ? `Telemetry scan of ${msg.code}: noticed ${flags.join(', ')}. Inspect routing hops (${t.routingPath.join(' -> ')}) before deciding.${weightNote}`
      : `Telemetry scan of ${msg.code}: delay (${t.observedDelaySeconds}s) and auth (${t.authPhrase}) look nominal; double-check routing (${t.routingPath.join(' -> ')}) for subtle lookalikes.${weightNote}`;
  }

  return 'ARES-7 Advisor online. Ask me to check light delay, auth phrase, DSN routing, verify timing, or real-world scam tactics.';
}

export function MissionChatbot({ selectedMessage }: { selectedMessage?: ClientMessage }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [lines, setLines] = useState<ChatLine[]>([
    {
      id: 'init',
      sender: 'ARES-7',
      text: 'ARES-7 TELEMETRY ADVISOR READY. Ask about light-delay math, auth phrases, routing, or scam tactics.',
    },
  ]);

  const ask = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const reply = generateBotReply(trimmed, selectedMessage);
    setLines((prev) => [
      ...prev.slice(-10),
      { id: `u-${Date.now()}`, sender: 'USER', text: trimmed },
      { id: `b-${Date.now() + 1}`, sender: 'ARES-7', text: reply },
    ]);
    setInput('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    ask(input);
  };

  return (
    <div className="no-print" style={{ position: 'fixed', bottom: 16, left: 16, zIndex: 55 }}>
      {!open ? (
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setOpen(true)}
          aria-label="Open ARES-7 Mission Advisor Chatbot"
          style={{ padding: '10px 14px', fontSize: 11, boxShadow: '0 4px 14px rgba(16, 18, 20, 0.25)' }}
        >
          ARES-7 Advisor Chat
        </button>
      ) : (
        <section
          className="panel"
          aria-label="ARES-7 Mission Advisor Chatbot"
          style={{
            width: 'min(360px, calc(100vw - 32px))',
            boxShadow: '0 8px 28px rgba(16, 18, 20, 0.35)',
          }}
        >
          <div className="panel-header" style={{ background: 'var(--color-ink)', color: 'var(--color-paper)' }}>
            <span>ARES-7 ADVISOR // CHATBOT</span>
            <button
              type="button"
              className="btn"
              style={{ padding: '2px 8px', fontSize: 10 }}
              onClick={() => setOpen(false)}
            >
              Hide
            </button>
          </div>
          <div className="panel-body" style={{ padding: 10 }}>
            <div
              className="mono"
              style={{
                height: 190,
                overflowY: 'auto',
                padding: 8,
                border: 'var(--rule)',
                background: 'var(--color-paper-bright)',
                fontSize: 11,
                lineHeight: 1.5,
                marginBottom: 8,
              }}
            >
              {lines.map((l) => (
                <div key={l.id} style={{ marginBottom: 8 }}>
                  <strong style={{ color: l.sender === 'ARES-7' ? 'var(--color-teal)' : 'var(--color-signal)' }}>
                    [{l.sender}]
                  </strong>{' '}
                  <span>{l.text}</span>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 8 }}>
              {['Analyze TX', 'Light Delay', 'Check Auth', 'Check Route'].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  className="btn"
                  style={{ padding: '3px 7px', fontSize: 10 }}
                  onClick={() => ask(chip)}
                >
                  {chip}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} style={{ display: 'flex', gap: 6 }}>
              <label htmlFor="chatbot-input" className="skip-link">
                Ask ARES-7 Advisor
              </label>
              <input
                id="chatbot-input"
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask ARES-7..."
                className="mono"
                style={{
                  flex: 1,
                  padding: '6px 8px',
                  border: 'var(--rule)',
                  borderRadius: 'var(--radius)',
                  background: 'var(--color-paper-bright)',
                  color: 'var(--color-ink)',
                  fontSize: 11,
                }}
              />
              <button type="submit" className="btn btn-primary" style={{ padding: '6px 10px', fontSize: 11 }}>
                Ask
              </button>
            </form>
          </div>
        </section>
      )}
    </div>
  );
}
