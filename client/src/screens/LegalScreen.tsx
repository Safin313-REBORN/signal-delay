import { FormEvent, useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { ConfirmModal } from '../components/ConfirmModal';

type LegalTab =
  | 'PRIVACY'
  | 'TERMS'
  | 'REFUND'
  | 'COOKIES'
  | 'DELETION'
  | 'AUDIT';

export function LegalScreen() {
  const setScreen = useGameStore((s) => s.setScreen);
  const callsign = useGameStore((s) => s.callsign);
  const deleteCallsignData = useGameStore((s) => s.deleteCallsignData);
  const deleteAccount = useGameStore((s) => s.deleteAccount);

  const [tab, setTab] = useState<LegalTab>('PRIVACY');
  const [delInput, setDelInput] = useState(callsign || '');
  const [delConfirm, setDelConfirm] = useState(false);
  const [delModalOpen, setDelModalOpen] = useState(false);
  const [delStatus, setDelStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const handleDelete = (e: FormEvent) => {
    e.preventDefault();
    if (!delConfirm) {
      setDelStatus({ ok: false, text: 'Please confirm permanent deletion before submitting.' });
      return;
    }
    setDelModalOpen(true);
  };

  const executeDelete = async () => {
    setDelModalOpen(false);
    const res = await deleteCallsignData(delInput);
    setDelStatus({ ok: res.ok, text: res.message });
  };

  return (
    <main style={{ minHeight: '100vh', padding: 'var(--space-4) var(--space-3)' }}>
      <div style={{ maxWidth: 1080, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Breadcrumbs
          items={[
            { label: 'Home', href: '/', screen: 'MENU' },
            { label: 'Legal & Privacy', href: '/legal' },
          ]}
        />
        <header
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            borderBottom: 'var(--rule-heavy)',
            paddingBottom: 12,
          }}
        >
          <div>
            <h1 style={{ fontSize: 40 }}>LEGAL, PRIVACY &amp; COMPLIANCE</h1>
            <p className="mono" style={{ margin: '4px 0 0 0', fontSize: 12, color: 'var(--color-ink-muted)' }}>
              EFFECTIVE: NOVEMBER 26, 2026 // ZERO DARK PATTERNS // ZERO TRACKING SDKs
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setScreen(callsign ? 'MENU' : 'LOGIN')}
          >
            Return
          </button>
        </header>

        <nav aria-label="Legal Policy Sections" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {(
            [
              ['PRIVACY', 'Privacy Policy'],
              ['TERMS', 'Terms of Service'],
              ['REFUND', 'Refund Policy'],
              ['COOKIES', 'Cookie Policy'],
              ['DELETION', 'Data Deletion'],
              ['AUDIT', 'Business, SDKs & Licences'],
            ] as [LegalTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`btn ${tab === id ? 'btn-primary' : ''}`}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </nav>

        <section className="panel">
          <div className="panel-header">
            <span>DOCUMENT // {tab}</span>
            <span>PLAIN-LANGUAGE COMPLIANCE</span>
          </div>
          <div className="panel-body" style={{ fontSize: 14, lineHeight: 1.65 }}>
            {tab === 'PRIVACY' && (
              <>
                <h2 style={{ fontSize: 26, marginBottom: 8 }}>Privacy Policy</h2>
                <p>
                  <strong>Data Minimization (Only Necessary Data):</strong> SIGNAL DELAY collects
                  only a pseudonymous station callsign (or auto-generated <code>GUEST-XXXX</code>{' '}
                  ID), your game score, shift seed, and survival time. We do <strong>not</strong>{' '}
                  collect names, email addresses, passwords, phone numbers, IP tracking profiles,
                  or payment details.
                </p>
                <p>
                  <strong>Children&apos;s Privacy &amp; Age Consent:</strong> Players must confirm
                  they are at least 13 years old (or the applicable digital consent age in their
                  jurisdiction) or have verifiable parent/guardian consent before entering a
                  custom callsign.
                </p>
                <p>
                  <strong>Email &amp; Unsubscribe Policy:</strong> SIGNAL DELAY does not send
                  marketing emails or newsletters. Should you ever contact support via email,
                  every reply includes a clear one-click{' '}
                  <a href="mailto:contact@signaldelay.space?subject=Unsubscribe%20Request">
                    unsubscribe / opt-out link
                  </a>{' '}
                  and we honor opt-outs immediately.
                </p>
                <p style={{ marginBottom: 0 }}>
                  <strong>Your Rights:</strong> You may delete your callsign leaderboard records at
                  any time under the <strong>Data Deletion</strong> tab.
                </p>
              </>
            )}

            {tab === 'TERMS' && (
              <>
                <h2 style={{ fontSize: 26, marginBottom: 8 }}>Terms of Service</h2>
                <p>
                  <strong>Fictional Simulation:</strong> SIGNAL DELAY is a fictional game-jam
                  simulation. All transmissions, Mars base telemetry, and scam tactics are
                  educational/entertainment scenarios and do not constitute professional security or
                  aerospace advice.
                </p>
                <p>
                  <strong>Acceptable Use:</strong> Do not submit offensive callsigns, attempt to
                  disrupt the Socket.IO server, or bypass rate limits. Callsigns are sanitized to
                  uppercase alphanumeric characters (2–16 chars).
                </p>
                <p style={{ marginBottom: 0 }}>
                  <strong>No Unsupported Claims:</strong> We make no exaggerated or unverified
                  efficacy claims. This software is provided &ldquo;as is&rdquo; under the MIT
                  License.
                </p>
              </>
            )}

            {tab === 'REFUND' && (
              <>
                <h2 style={{ fontSize: 26, marginBottom: 8 }}>Refund Policy &amp; Fee Transparency</h2>
                <p>
                  <strong>100% Free — No Hidden Fees:</strong> SIGNAL DELAY is completely free to
                  play (<strong>$0.00</strong>). There are no paid tiers, no microtransactions, no
                  loot boxes, no subscriptions, and no hidden fees.
                </p>
                <p style={{ marginBottom: 0 }}>
                  <strong>Refunds:</strong> Because no payments are collected, no charges can occur.
                  If a future optional paid edition is ever offered through a storefront, full
                  refunds will be honored within 14 days of purchase with no restocking fee.
                </p>
              </>
            )}

            {tab === 'COOKIES' && (
              <>
                <h2 style={{ fontSize: 26, marginBottom: 8 }}>Cookie &amp; Local Storage Policy</h2>
                <p>
                  <strong>Essential Storage Only:</strong> SIGNAL DELAY does not set advertising,
                  behavioral profiling, or third-party tracking cookies.
                </p>
                <ul className="mono" style={{ fontSize: 12 }}>
                  <li>
                    <code>signal_delay_cookie_consent_v1</code> — Stores your consent banner
                    choice locally.
                  </li>
                  <li>
                    <code>signal_delay_offline_leaderboard_v1</code> — Stores local scores when
                    playing in Offline Showcase Mode.
                  </li>
                </ul>
                <p style={{ marginBottom: 0 }}>
                  You can clear all local storage at any time via the <strong>Data Deletion</strong>{' '}
                  tab or your browser settings.
                </p>
              </>
            )}

            {tab === 'DELETION' && (
              <>
                <h2 style={{ fontSize: 26, marginBottom: 8 }}>Data Deletion Request</h2>
                <p>
                  Enter a callsign below to permanently delete its leaderboard entries from both
                  your browser&apos;s local storage and the SQLite server database.
                </p>
                <form onSubmit={handleDelete} style={{ maxWidth: 460 }}>
                  <label
                    htmlFor="delete-callsign-input"
                    className="mono"
                    style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 6 }}
                  >
                    CALLSIGN TO DELETE
                  </label>
                  <input
                    id="delete-callsign-input"
                    type="text"
                    maxLength={16}
                    value={delInput}
                    onChange={(e) => setDelInput(e.target.value.toUpperCase())}
                    placeholder="E.G. ARES-CDR-01"
                    className="mono"
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      border: 'var(--rule-heavy)',
                      borderRadius: 'var(--radius)',
                      background: 'var(--color-paper-bright)',
                      marginBottom: 12,
                    }}
                  />
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      fontSize: 13,
                      marginBottom: 12,
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={delConfirm}
                      onChange={(e) => setDelConfirm(e.target.checked)}
                    />
                    <span>I confirm I want to permanently delete all records for this callsign.</span>
                  </label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    <button type="submit" className="btn btn-alarm">
                      Delete Callsign Data
                    </button>
                    {callsign && (
                      <button
                        type="button"
                        className="btn"
                        onClick={async () => {
                          const res = await deleteAccount();
                          setDelStatus({ ok: res.ok, text: res.message });
                        }}
                      >
                        Delete Account ({callsign})
                      </button>
                    )}
                  </div>
                </form>
                {delStatus && (
                  <p
                    role={delStatus.ok ? 'status' : 'alert'}
                    className={`${delStatus.ok ? 'alert-success' : 'alert-error'} mono`}
                    style={{ marginTop: 12 }}
                  >
                    {delStatus.text}
                  </p>
                )}

                <ConfirmModal
                  open={delModalOpen}
                  title="PERMANENTLY DELETE CALLSIGN DATA?"
                  message={`All leaderboard and local records for "${delInput || 'callsign'}" will be permanently erased.`}
                  confirmLabel="Delete Permanently"
                  danger
                  onConfirm={executeDelete}
                  onCancel={() => setDelModalOpen(false)}
                />
              </>
            )}

            {tab === 'AUDIT' && (
              <>
                <h2 style={{ fontSize: 26, marginBottom: 8 }}>
                  Business Details, SDK Audit &amp; Licences
                </h2>
                <p>
                  <strong>Publisher / Studio Details:</strong> Signal Delay Interactive (Austin, TX,
                  USA), Contact: <code>contact@signaldelay.space</code>.
                </p>
                <p>
                  <strong>Third-Party SDK Audit:</strong> Zero advertising, analytics, telemetry,
                  or social-login SDKs are installed. Runtime dependencies are strictly functional:
                  React, Zustand, GSAP, Three.js, Socket.IO, Fastify, and Better-SQLite3.
                </p>
                <p>
                  <strong>Anti-Dark-Pattern &amp; Integrity Pledge:</strong> No fake reviews, no
                  countdown pressure to buy anything, no pre-checked consent boxes, and equal-weight
                  cookie choices.
                </p>
                <p style={{ marginBottom: 0 }}>
                  <strong>Licensed Fonts &amp; Images:</strong> Barlow Condensed, IBM Plex Sans, and
                  IBM Plex Mono (SIL OFL 1.1). Mars &amp; DSN imagery: NASA/JPL-Caltech/USGS/MSSS
                  Public Domain (<code>PIA02992</code>, <code>PIA15691</code>, <code>PIA13277</code>).
                </p>
              </>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
