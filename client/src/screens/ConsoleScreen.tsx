import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ClientMessage } from '@signal-delay/shared';
import { useGameStore } from '../store/gameStore';
import { telemetryAudio } from '../audio/synth';
import { InspectOverlay } from '../components/InspectOverlay';
import { AresStation3D } from '../components/AresStation3D';
import { MarsOrbital3D } from '../components/MarsOrbital3D';
import { ConfirmModal } from '../components/ConfirmModal';

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function ResourceGauge({
  label,
  value,
  lowPulse,
}: {
  label: string;
  value: number;
  lowPulse?: boolean;
}) {
  const status = value <= 25 ? 'CRITICAL' : value <= 50 ? 'CAUTION' : 'NOMINAL';
  const barColor =
    value <= 25
      ? 'var(--color-alarm)'
      : value <= 50
        ? 'var(--color-signal)'
        : 'var(--color-teal)';

  return (
    <div className={lowPulse && value <= 25 ? 'pulse-low-o2' : ''} style={{ marginBottom: 12 }}>
      <div
        className="mono"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: 12,
          marginBottom: 4,
        }}
      >
        <span>
          <strong>{label}</strong>
        </span>
        <span>
          {value}% [{status}]
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={100}
        style={{
          height: 12,
          border: 'var(--rule)',
          borderRadius: 'var(--radius)',
          background: 'var(--color-paper-bright)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${Math.max(0, Math.min(100, value))}%`,
            background: barColor,
            transition: 'width 300ms var(--ease-out), background-color 200ms linear',
          }}
        />
      </div>
    </div>
  );
}

function EarthMarsPulse({ progress }: { progress: number }) {
  const pulseRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!pulseRef.current) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    gsap.to(pulseRef.current, {
      scale: 1.25,
      opacity: 0.75,
      duration: 0.55,
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut',
    });
  }, []);

  return (
    <div
      style={{
        position: 'relative',
        height: 28,
        display: 'flex',
        alignItems: 'center',
        margin: '6px 0',
      }}
      aria-label={`Earth verification signal ${Math.round(progress * 100)}% complete`}
    >
      <span className="mono" style={{ fontSize: 10, fontWeight: 600 }}>MARS</span>
      <div
        style={{
          flex: 1,
          height: 2,
          background: 'var(--color-ink-faint)',
          margin: '0 8px',
          position: 'relative',
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            height: '100%',
            width: `${Math.min(100, Math.max(0, progress * 100))}%`,
            background: 'var(--color-teal)',
            transition: 'width 300ms linear',
          }}
        />
        <div
          ref={pulseRef}
          style={{
            position: 'absolute',
            top: -5,
            left: `calc(${Math.min(100, Math.max(0, progress * 100))}% - 6px)`,
            width: 12,
            height: 12,
            borderRadius: '50%',
            background: 'var(--color-signal)',
            border: '1px solid var(--color-ink)',
            transition: 'left 300ms linear',
          }}
        />
      </div>
      <span className="mono" style={{ fontSize: 10, fontWeight: 600 }}>EARTH</span>
    </div>
  );
}

export function ConsoleScreen() {
  const snapshot = useGameStore((s) => s.snapshot);
  const callsign = useGameStore((s) => s.callsign);
  const offlineMode = useGameStore((s) => s.offlineMode);
  const selectedMessageId = useGameStore((s) => s.selectedMessageId);
  const inspectOpen = useGameStore((s) => s.inspectOpen);
  const lastFeedback = useGameStore((s) => s.lastFeedback);
  const distortionActive = useGameStore((s) => s.distortionActive);
  const muted = useGameStore((s) => s.muted);
  const errorBanner = useGameStore((s) => s.errorBanner);
  const clearError = useGameStore((s) => s.clearError);

  const selectMessage = useGameStore((s) => s.selectMessage);
  const openInspect = useGameStore((s) => s.openInspect);
  const closeInspect = useGameStore((s) => s.closeInspect);
  const requestVerify = useGameStore((s) => s.requestVerify);
  const submitDecision = useGameStore((s) => s.submitDecision);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const abortToMenu = useGameStore((s) => s.abortToMenu);

  const [printedLines, setPrintedLines] = useState(1);
  const [view3D, setView3D] = useState<'STATION' | 'ORBITAL'>('STATION');
  const [abortConfirmOpen, setAbortConfirmOpen] = useState(false);

  const selectedMsg: ClientMessage | undefined = useMemo(() => {
    if (!snapshot) return undefined;
    return (
      snapshot.messages.find((m) => m.id === selectedMessageId) ??
      snapshot.messages[snapshot.messages.length - 1]
    );
  }, [snapshot, selectedMessageId]);

  // Line-by-line printing effect
  useEffect(() => {
    if (!selectedMsg) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setPrintedLines(selectedMsg.bodyLines.length);
      return;
    }
    setPrintedLines(1);
    const timer = setInterval(() => {
      setPrintedLines((prev) => {
        if (prev >= selectedMsg.bodyLines.length) {
          clearInterval(timer);
          return prev;
        }
        telemetryAudio.playTeletypeTick();
        return prev + 1;
      });
    }, 340);
    return () => clearInterval(timer);
  }, [selectedMsg?.id]);

  // Keyboard shortcuts — registered once using store.getState() to avoid 1Hz listener churn
  const printedLinesRef = useRef(printedLines);
  printedLinesRef.current = printedLines;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const state = useGameStore.getState();
      const snap = state.snapshot;
      if (!snap || state.inspectOpen) return;

      const currentMsg =
        snap.messages.find((m) => m.id === state.selectedMessageId) ??
        snap.messages[snap.messages.length - 1];

      if (e.key === ' ' && currentMsg && printedLinesRef.current < currentMsg.bodyLines.length) {
        e.preventDefault();
        setPrintedLines(currentMsg.bodyLines.length);
        return;
      }

      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const msgs = snap.messages;
        if (msgs.length === 0) return;
        const idx = msgs.findIndex((m) => m.id === currentMsg?.id);
        const nextIdx =
          e.key === 'ArrowDown'
            ? Math.min(msgs.length - 1, idx + 1)
            : Math.max(0, idx - 1);
        state.selectMessage(msgs[nextIdx].id);
        return;
      }

      if (!currentMsg) return;
      const k = e.key.toLowerCase();
      if (k === '4' || k === 'i') {
        e.preventDefault();
        state.openInspect(currentMsg.id);
      } else if (currentMsg.status === 'PENDING') {
        if (k === '1' || k === 'o') {
          e.preventDefault();
          state.submitDecision(currentMsg.id, 'OBEY');
        } else if (k === '2' || k === 'r') {
          e.preventDefault();
          state.submitDecision(currentMsg.id, 'REJECT');
        } else if (k === '3' || k === 'v') {
          e.preventDefault();
          state.requestVerify(currentMsg.id);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!snapshot) return null;

  const selectedVerify = snapshot.verifications.find(
    (v) => v.messageId === selectedMsg?.id
  );
  const remainingSec = Math.max(0, snapshot.durationSec - snapshot.elapsedSec);

  return (
    <div className={distortionActive ? 'distortion-active' : ''} style={{ minHeight: '100vh', padding: 'var(--space-2)' }}>
      <div style={{ maxWidth: 1360, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Top Telemetry Bar */}
        <header
          className="panel"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 16px',
            gap: 12,
            background: 'var(--color-ink)',
            color: 'var(--color-paper)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 22, letterSpacing: '0.06em', margin: 0 }}>
              SIGNAL DELAY
            </h1>
            <span className="mono" style={{ fontSize: 12, color: 'var(--color-signal)' }}>
              {snapshot.isTutorial ? '40S TRAINING DRILL' : '4-MIN SHIFT'}
            </span>
            <span className="mono" style={{ fontSize: 12 }}>
              OP: {callsign}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <span className="mono" style={{ fontSize: 14 }}>
              REMAINING: <strong>{formatClock(remainingSec)}</strong>
            </span>
            <span className="mono" style={{ fontSize: 14 }}>
              SCORE: <strong>{snapshot.score}</strong>
            </span>
            <span className="mono" style={{ fontSize: 11, opacity: 0.8 }}>
              [{offlineMode ? 'OFFLINE' : 'SERVER'}]
            </span>
            <button
              type="button"
              className="btn"
              style={{ padding: '5px 10px', fontSize: 11 }}
              onClick={toggleMute}
            >
              {muted ? 'Audio: OFF' : 'Audio: ON'}
            </button>
            <button
              type="button"
              className="btn"
              style={{ padding: '5px 10px', fontSize: 11 }}
              onClick={() => setAbortConfirmOpen(true)}
            >
              Abort
            </button>
          </div>
        </header>

        {/* Error Banner */}
        {errorBanner && (
          <div
            role="alert"
            className="mono"
            style={{
              padding: '8px 14px',
              border: 'var(--rule)',
              background: 'var(--color-alarm-soft)',
              fontSize: 12,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <span>ERROR: {errorBanner}</span>
            <button type="button" className="btn" style={{ padding: '3px 8px', fontSize: 10 }} onClick={clearError}>
              Dismiss
            </button>
          </div>
        )}

        {/* Feedback Banner */}
        {lastFeedback && Date.now() - lastFeedback.timestamp < 4500 && (
          <div
            role="status"
            className="mono"
            style={{
              padding: '8px 14px',
              border: 'var(--rule)',
              background: lastFeedback.correct ? 'var(--color-teal-soft)' : 'var(--color-alarm-soft)',
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            {lastFeedback.correct
              ? lastFeedback.wasImpostor
                ? 'IMPOSTOR INTERCEPTED — Sabotage prevented.'
                : 'DIRECTIVE CONFIRMED — Station systems updated.'
              : lastFeedback.wasImpostor
                ? 'BREACH — You obeyed an impostor transmission!'
                : 'FALSE REJECTION — Genuine directive missed.'}
          </div>
        )}

        {/* 12-Column Console Grid */}
        <div className="grid-12" style={{ alignItems: 'stretch' }}>
          {/* LEFT: Message Feed (3 cols) */}
          <aside className="panel col-3" aria-label="Incoming Transmissions Feed">
            <div className="panel-header">
              <span>TRANSMISSION FEED</span>
              <span>{snapshot.messages.length} RX</span>
            </div>
            <div style={{ maxHeight: 540, overflowY: 'auto' }}>
              {[...snapshot.messages].reverse().map((msg) => {
                const isSelected = msg.id === selectedMsg?.id;
                const verify = snapshot.verifications.find((v) => v.messageId === msg.id);
                return (
                  <button
                    key={msg.id}
                    type="button"
                    onClick={() => selectMessage(msg.id)}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      padding: '10px 12px',
                      border: 'none',
                      borderBottom: 'var(--rule-faint)',
                      background: isSelected ? 'var(--color-ink)' : 'transparent',
                      color: isSelected ? 'var(--color-paper)' : 'var(--color-ink)',
                      cursor: 'pointer',
                      display: 'block',
                    }}
                  >
                    <div
                      className="mono"
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 11,
                        marginBottom: 4,
                      }}
                    >
                      <span>{msg.code}</span>
                      <span>
                        {msg.status === 'PENDING'
                          ? verify
                            ? verify.resolved
                              ? `EARTH: ${verify.result}`
                              : 'VERIFYING'
                            : 'PENDING'
                          : msg.status}
                      </span>
                    </div>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>{msg.subject}</div>
                    <div
                      className="mono"
                      style={{
                        fontSize: 11,
                        opacity: 0.78,
                        marginTop: 2,
                      }}
                    >
                      {msg.senderLabel}
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* CENTRE: Selected Transmission (5 cols) */}
          <section className="panel col-5" aria-label="Selected Transmission">
            <div className="panel-header">
              <span>ACTIVE TRANSMISSION // {selectedMsg?.code ?? 'NONE'}</span>
              <span>WATCH KEY: CALYPSO-7</span>
            </div>
            <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {selectedMsg ? (
                <>
                  <div style={{ borderBottom: 'var(--rule-faint)', paddingBottom: 12 }}>
                    <div className="mono" style={{ fontSize: 11, color: 'var(--color-ink-muted)' }}>
                      FROM: {selectedMsg.senderLabel} // RX +{selectedMsg.arrivedAtSec}s
                    </div>
                    <h2 style={{ fontSize: 28, marginTop: 4 }}>{selectedMsg.subject}</h2>
                  </div>

                  {/* Line-by-line teletype body */}
                  <div
                    className="mono"
                    style={{
                      minHeight: 170,
                      padding: 14,
                      border: 'var(--rule)',
                      background: 'var(--color-paper-bright)',
                      fontSize: 13,
                      lineHeight: 1.7,
                    }}
                  >
                    {selectedMsg.bodyLines.slice(0, printedLines).map((line, idx) => (
                      <p key={idx} style={{ margin: '0 0 8px 0' }}>
                        &gt; {line}
                      </p>
                    ))}
                    {printedLines < selectedMsg.bodyLines.length && (
                      <button
                        type="button"
                        className="btn"
                        style={{ padding: '4px 10px', fontSize: 11, marginTop: 8 }}
                        onClick={() => setPrintedLines(selectedMsg.bodyLines.length)}
                      >
                        Skip Print <span className="kbd">SPACE</span>
                      </button>
                    )}
                  </div>

                  {/* Earth Verification Status Banner if requested */}
                  {selectedVerify && (
                    <div
                      className="mono"
                      style={{
                        padding: '10px 12px',
                        border: 'var(--rule)',
                        background: selectedVerify.resolved
                          ? selectedVerify.result === 'GENUINE'
                            ? 'var(--color-teal-soft)'
                            : 'var(--color-alarm-soft)'
                          : 'var(--color-signal-soft)',
                        fontSize: 12,
                      }}
                    >
                      {selectedVerify.resolved ? (
                        <strong>
                          EARTH VERIFICATION CONFIRMED: {selectedVerify.result}
                        </strong>
                      ) : (
                        <span>
                          EARTH VERIFICATION IN FLIGHT — ETA{' '}
                          {Math.max(0, selectedVerify.resolvesAtSec - snapshot.elapsedSec)}s
                        </span>
                      )}
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                      gap: 8,
                    }}
                  >
                    <button
                      type="button"
                      className="btn btn-teal"
                      disabled={selectedMsg.status !== 'PENDING'}
                      onClick={() => submitDecision(selectedMsg.id, 'OBEY')}
                    >
                      Obey <span className="kbd">1</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-alarm"
                      disabled={selectedMsg.status !== 'PENDING'}
                      onClick={() => submitDecision(selectedMsg.id, 'REJECT')}
                    >
                      Reject <span className="kbd">2</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={
                        selectedMsg.status !== 'PENDING' || Boolean(selectedVerify)
                      }
                      onClick={() => requestVerify(selectedMsg.id)}
                    >
                      Verify (60s) <span className="kbd">3</span>
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => openInspect(selectedMsg.id)}
                    >
                      Inspect Clues <span className="kbd">4</span>
                    </button>
                  </div>
                </>
              ) : (
                <p className="mono">Waiting for incoming Deep Space Network carrier...</p>
              )}
            </div>
          </section>

          {/* RIGHT: Resources & Pending Verifications (4 cols) */}
          <aside className="panel col-4" aria-label="Base Resources and Earth Verification">
            <div className="panel-header">
              <span>BASE TELEMETRY</span>
              <span>ADAPTATIONS: {snapshot.impostorAdaptationsCount}</span>
            </div>
            <div className="panel-body">
              <ResourceGauge label="OXYGEN" value={snapshot.resources.oxygen} lowPulse />
              <ResourceGauge label="POWER" value={snapshot.resources.power} />
              <ResourceGauge label="CREW TRUST" value={snapshot.resources.crewTrust} />

              <div style={{ borderTop: 'var(--rule)', paddingTop: 12, marginTop: 14 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 8,
                  }}
                >
                  <span className="mono" style={{ fontSize: 11, fontWeight: 600 }}>
                    3D TACTICAL TELEMETRY
                  </span>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      type="button"
                      className={`btn ${view3D === 'STATION' ? 'btn-primary' : ''}`}
                      style={{ padding: '3px 8px', fontSize: 10 }}
                      onClick={() => setView3D('STATION')}
                    >
                      Ares 3D
                    </button>
                    <button
                      type="button"
                      className={`btn ${view3D === 'ORBITAL' ? 'btn-primary' : ''}`}
                      style={{ padding: '3px 8px', fontSize: 10 }}
                      onClick={() => setView3D('ORBITAL')}
                    >
                      Orbit 3D
                    </button>
                  </div>
                </div>

                {view3D === 'STATION' ? (
                  <AresStation3D
                    resources={snapshot.resources}
                    messageCount={snapshot.messages.length}
                    distortionActive={distortionActive}
                    height={164}
                  />
                ) : (
                  <MarsOrbital3D
                    height={164}
                    interactive
                    verificationProgress={(() => {
                      const active = snapshot.verifications.find((v) => !v.resolved);
                      if (!active) return null;
                      const total = Math.max(1, active.resolvesAtSec - active.startedAtSec);
                      return Math.min(1, Math.max(0, (snapshot.elapsedSec - active.startedAtSec) / total));
                    })()}
                  />
                )}
              </div>

              <div style={{ borderTop: 'var(--rule)', paddingTop: 12, marginTop: 16 }}>
                <div className="mono" style={{ fontSize: 11, fontWeight: 600, marginBottom: 8 }}>
                  EARTH-MARS VERIFICATION QUEUE
                </div>
                {snapshot.verifications.length === 0 ? (
                  <p className="mono" style={{ fontSize: 12, color: 'var(--color-ink-muted)', margin: 0 }}>
                    No active verification queries. Press [Verify] on uncertain orders.
                  </p>
                ) : (
                  snapshot.verifications.map((v) => {
                    const total = Math.max(1, v.resolvesAtSec - v.startedAtSec);
                    const elapsed = Math.min(total, Math.max(0, snapshot.elapsedSec - v.startedAtSec));
                    const progress = v.resolved ? 1 : elapsed / total;
                    return (
                      <div
                        key={v.messageId}
                        style={{
                          padding: '8px 10px',
                          border: 'var(--rule-faint)',
                          marginBottom: 8,
                          background: 'var(--color-paper-bright)',
                        }}
                      >
                        <div className="mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
                          <strong>{v.messageCode}</strong>
                          <span>
                            {v.resolved
                              ? `RESULT: ${v.result}`
                              : `${Math.max(0, v.resolvesAtSec - snapshot.elapsedSec)}s`}
                          </span>
                        </div>
                        <EarthMarsPulse progress={progress} />
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>

      {inspectOpen && selectedMsg && (
        <InspectOverlay message={selectedMsg} onClose={closeInspect} />
      )}

      <ConfirmModal
        open={abortConfirmOpen}
        title="ABORT ACTIVE SHIFT?"
        message="Aborting now will end your current 4-minute watch and discard unsaved shift progress."
        confirmLabel="Yes, Abort Shift"
        cancelLabel="Resume Watch"
        danger
        onConfirm={() => {
          setAbortConfirmOpen(false);
          abortToMenu();
        }}
        onCancel={() => setAbortConfirmOpen(false)}
      />
    </div>
  );
}
