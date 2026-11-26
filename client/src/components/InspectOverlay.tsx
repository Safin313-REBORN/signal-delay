import { useEffect } from 'react';
import { ClientMessage } from '@signal-delay/shared';
import { useGameStore } from '../store/gameStore';

interface InspectOverlayProps {
  message: ClientMessage;
  onClose: () => void;
}

export function InspectOverlay({ message, onClose }: InspectOverlayProps) {
  const submitDecision = useGameStore((s) => s.submitDecision);
  const requestVerify = useGameStore((s) => s.requestVerify);
  const verifications = useGameStore((s) => s.snapshot?.verifications ?? []);

  const existingVerify = verifications.find((v) => v.messageId === message.id);
  const isPending = message.status === 'PENDING';
  const t = message.telemetry;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const delayDelta = Math.abs(t.observedDelaySeconds - t.oneWayLightSeconds);
  const delayPlausible = delayDelta <= 10;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="inspect-title"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        background: 'rgba(16, 18, 20, 0.72)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'var(--space-2)',
      }}
      onClick={onClose}
    >
      <div
        className="panel"
        style={{ width: '100%', maxWidth: 780, maxHeight: '92vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="panel-header" style={{ background: 'var(--color-ink)', color: 'var(--color-paper)' }}>
          <span id="inspect-title">FORENSIC TELEMETRY INSPECTOR // {message.code}</span>
          <button
            type="button"
            className="btn"
            style={{ padding: '4px 10px', fontSize: 11 }}
            onClick={onClose}
          >
            Close <span className="kbd">ESC</span>
          </button>
        </div>

        <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <div>
              <div className="mono" style={{ fontSize: 11, color: 'var(--color-ink-muted)' }}>
                CLAIMED SENDER: {message.senderLabel}
              </div>
              <h2 style={{ fontSize: 26 }}>{message.subject}</h2>
            </div>
            <div className="mono" style={{ fontSize: 12, textAlign: 'right' }}>
              EXPECTED LIGHT DELAY: <strong>{t.oneWayLightSeconds}s</strong>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: 12,
            }}
          >
            {/* Clue 1: Light Delay Timestamp */}
            <div className="panel" style={{ background: 'var(--color-paper-bright)' }}>
              <div className="panel-header">
                <span>1. LIGHT-DELAY PHYSICS</span>
                <span>{delayPlausible ? 'DELTA <= 10S' : 'TIMING ANOMALY'}</span>
              </div>
              <div className="panel-body mono" style={{ fontSize: 12, lineHeight: 1.6 }}>
                <div>SENT: {t.sentAtMet}</div>
                <div>RECV: {t.receivedAtMet}</div>
                <div>
                  TRANSIT: <strong>{t.observedDelaySeconds}s</strong> (REF: {t.oneWayLightSeconds}s)
                </div>
              </div>
            </div>

            {/* Clue 2: Authentication Phrase */}
            <div className="panel" style={{ background: 'var(--color-paper-bright)' }}>
              <div className="panel-header">
                <span>2. AUTHENTICATION PHRASE</span>
                <span>WATCH KEY CHECK</span>
              </div>
              <div className="panel-body mono" style={{ fontSize: 12, lineHeight: 1.6 }}>
                <div>
                  PRESENTED: <strong style={{ fontSize: 14 }}>{t.authPhrase}</strong>
                </div>
                <div style={{ color: 'var(--color-ink-muted)' }}>{t.expectedAuthHint}</div>
              </div>
            </div>

            {/* Clue 3: DSN Routing */}
            <div className="panel" style={{ background: 'var(--color-paper-bright)' }}>
              <div className="panel-header">
                <span>3. DSN RELAY ROUTING</span>
                <span>{t.routingPath.length} HOPS</span>
              </div>
              <div className="panel-body mono" style={{ fontSize: 12, lineHeight: 1.6 }}>
                <div>{t.routingPath.join(' -> ')}</div>
                <div style={{ color: 'var(--color-ink-muted)', marginTop: 4 }}>
                  AUTHORIZED DSN: GOLDSTONE-14, MADRID-63, CANBERRA-43
                </div>
              </div>
            </div>

            {/* Clue 4: Urgency & Protocol */}
            <div className="panel" style={{ background: 'var(--color-paper-bright)' }}>
              <div className="panel-header">
                <span>4. URGENCY &amp; PROTOCOL</span>
                <span>{t.urgencyLevel}</span>
              </div>
              <div className="panel-body mono" style={{ fontSize: 12, lineHeight: 1.6 }}>
                <div>{t.urgencyNote}</div>
              </div>
            </div>
          </div>

          {isPending && (
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 8,
                paddingTop: 12,
                borderTop: 'var(--rule)',
              }}
            >
              <button
                type="button"
                className="btn btn-teal"
                onClick={() => submitDecision(message.id, 'OBEY')}
              >
                Obey Directive
              </button>
              <button
                type="button"
                className="btn btn-alarm"
                onClick={() => submitDecision(message.id, 'REJECT')}
              >
                Reject as Impostor
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={Boolean(existingVerify)}
                onClick={() => requestVerify(message.id)}
              >
                {existingVerify
                  ? existingVerify.resolved
                    ? `Earth Result: ${existingVerify.result}`
                    : 'Earth Verify Pending...'
                  : 'Verify with Earth (60s)'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
