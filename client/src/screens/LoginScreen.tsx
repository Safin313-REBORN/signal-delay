import { FormEvent, useState } from 'react';
import { useGameStore } from '../store/gameStore';

type AuthMode = 'CALLSIGN' | 'ACCOUNT' | 'VERIFY' | 'RESET';

export function LoginScreen() {
  const login = useGameStore((s) => s.login);
  const offlineMode = useGameStore((s) => s.offlineMode);
  const setOfflineMode = useGameStore((s) => s.setOfflineMode);
  const errorBanner = useGameStore((s) => s.errorBanner);
  const clearError = useGameStore((s) => s.clearError);
  const setScreen = useGameStore((s) => s.setScreen);

  const [mode, setMode] = useState<AuthMode>('CALLSIGN');
  const [callsign, setCallsign] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [maskInput, setMaskInput] = useState(false);
  const [isRegister, setIsRegister] = useState(false);

  const [policyConsent, setPolicyConsent] = useState(false);
  const [ageConsent, setAgeConsent] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const validateConsents = () => {
    if (!policyConsent || !ageConsent) {
      setConsentError('Please confirm both the Privacy/Terms acknowledgement and age consent.');
      setSuccessMsg(null);
      return false;
    }
    setConsentError(null);
    return true;
  };

  const handleCallsignSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validateConsents()) return;
    setBusy(true);
    const ok = await login(callsign, false);
    if (ok) setSuccessMsg('Callsign authorized. Routing to Mission Briefing...');
    setBusy(false);
  };

  const handleGuest = async () => {
    if (!validateConsents()) return;
    setBusy(true);
    const ok = await login('', true);
    if (ok) setSuccessMsg('Guest callsign assigned. Routing to Mission Briefing...');
    setBusy(false);
  };

  const handleAccountSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validateConsents()) return;
    setLocalError(null);
    setSuccessMsg(null);
    if (!email.includes('@') || password.length < 8) {
      setLocalError('Enter a valid email and password (min 8 characters).');
      return;
    }
    setBusy(true);
    try {
      if (isRegister) {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ callsign, email, password }),
        });
        const data = (await res.json()) as { error?: string; showcaseVerifyCode?: string };
        if (!res.ok) {
          setLocalError(data.error || 'Registration failed.');
        } else {
          setSuccessMsg(
            `Account created. Verification code${data.showcaseVerifyCode ? `: ${data.showcaseVerifyCode}` : ' sent to your email'}.`
          );
          setMode('VERIFY');
        }
      } else {
        const res = await fetch('/api/auth/login-account', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        const data = (await res.json()) as { token?: string; callsign?: string; error?: string };
        if (!res.ok || !data.token || !data.callsign) {
          setLocalError(data.error || 'Invalid credentials.');
        } else {
          useGameStore.setState({
            token: data.token,
            callsign: data.callsign,
            isGuest: false,
            screen: 'MENU',
            errorBanner: null,
          });
        }
      }
    } catch {
      setLocalError('Server unreachable. Switch to Offline mode or use Quick Callsign.');
    }
    setBusy(false);
  };

  const handleVerifyEmail = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setBusy(true);
    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setLocalError(data.error || 'Verification failed.');
      } else {
        setSuccessMsg('Email verified! You may now sign in with your account.');
        setIsRegister(false);
        setMode('ACCOUNT');
      }
    } catch {
      setLocalError('Server unreachable.');
    }
    setBusy(false);
  };

  const handleResetRequest = async () => {
    setLocalError(null);
    if (!email.includes('@')) {
      setLocalError('Enter your account email first.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/auth/reset-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { showcaseResetCode?: string; error?: string };
      if (!res.ok) setLocalError(data.error || 'Reset request failed.');
      else {
        setSuccessMsg(
          `Reset code issued${data.showcaseResetCode ? `: ${data.showcaseResetCode}` : ' — check your email'}.`
        );
      }
    } catch {
      setLocalError('Server unreachable.');
    }
    setBusy(false);
  };

  const handleResetConfirm = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setBusy(true);
    try {
      const res = await fetch('/api/auth/reset-confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code, newPassword: password }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) setLocalError(data.error || 'Password reset failed.');
      else {
        setSuccessMsg('Password updated! You may now sign in.');
        setIsRegister(false);
        setMode('ACCOUNT');
      }
    } catch {
      setLocalError('Server unreachable.');
    }
    setBusy(false);
  };

  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'var(--space-3)',
      }}
    >
      <div className="grid-12" style={{ width: '100%', maxWidth: 960 }}>
        <section className="panel col-7" aria-label="Operator Sign-In">
          <div className="panel-header">
            <span>ARES STATION // OPERATOR IDENTIFICATION</span>
            <span>MINIMAL DATA</span>
          </div>
          <div className="panel-body">
            <h1 style={{ fontSize: 44, marginBottom: 8 }}>SIGNAL DELAY</h1>
            <p style={{ color: 'var(--color-ink-muted)', marginTop: 0, marginBottom: 16 }}>
              Enter a callsign, play as guest, or sign in with an operator account.
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
              <button
                type="button"
                className={`btn ${mode === 'CALLSIGN' ? 'btn-primary' : ''}`}
                style={{ padding: '6px 10px', fontSize: 11 }}
                onClick={() => setMode('CALLSIGN')}
              >
                Quick Callsign
              </button>
              <button
                type="button"
                className={`btn ${mode === 'ACCOUNT' || mode === 'VERIFY' ? 'btn-primary' : ''}`}
                style={{ padding: '6px 10px', fontSize: 11 }}
                onClick={() => setMode('ACCOUNT')}
              >
                Account Login / Register
              </button>
              <button
                type="button"
                className={`btn ${mode === 'RESET' ? 'btn-primary' : ''}`}
                style={{ padding: '6px 10px', fontSize: 11 }}
                onClick={() => setMode('RESET')}
              >
                Reset Password
              </button>
            </div>

            {(errorBanner || localError) && (
              <div role="alert" className="alert-error mono" style={{ marginBottom: 12 }}>
                {localError || errorBanner}
              </div>
            )}

            {successMsg && (
              <div role="status" className="alert-success mono" style={{ marginBottom: 12 }}>
                {successMsg}
              </div>
            )}

            {mode === 'CALLSIGN' && (
              <form onSubmit={handleCallsignSubmit}>
                <label
                  htmlFor="callsign-input"
                  className="mono"
                  style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 8 }}
                >
                  STATION CALLSIGN (2–16 CHARS, A-Z / 0-9 / - / _)
                </label>
                <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                  <input
                    id="callsign-input"
                    type={maskInput ? 'password' : 'text'}
                    maxLength={16}
                    autoFocus
                    value={callsign}
                    onChange={(e) => {
                      clearError();
                      setCallsign(e.target.value.toUpperCase());
                    }}
                    placeholder="E.G. ARES-CDR-01"
                    className="mono"
                    style={{
                      flex: 1,
                      padding: '10px 12px',
                      border: 'var(--rule-heavy)',
                      borderRadius: 'var(--radius)',
                      background: 'var(--color-paper-bright)',
                      color: 'var(--color-ink)',
                      fontSize: 16,
                    }}
                  />
                  <button
                    type="button"
                    className="btn"
                    aria-pressed={maskInput}
                    onClick={() => setMaskInput((v) => !v)}
                  >
                    {maskInput ? 'Show' : 'Hide'}
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
                  <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={policyConsent}
                      onChange={(e) => {
                        setConsentError(null);
                        setPolicyConsent(e.target.checked);
                      }}
                    />
                    <span>
                      I acknowledge the{' '}
                      <button
                        type="button"
                        onClick={() => setScreen('LEGAL')}
                        style={{
                          background: 'none',
                          border: 'none',
                          padding: 0,
                          color: 'var(--color-ink)',
                          textDecoration: 'underline',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        Privacy Policy, Terms of Service &amp; Refund Policy
                      </button>
                      .
                    </span>
                  </label>

                  <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={ageConsent}
                      onChange={(e) => {
                        setConsentError(null);
                        setAgeConsent(e.target.checked);
                      }}
                    />
                    <span>I confirm I am at least 13 years old (or have parent/guardian consent).</span>
                  </label>
                </div>

                {consentError && (
                  <div role="alert" className="alert-error mono" style={{ marginBottom: 12 }}>
                    {consentError}
                  </div>
                )}

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button type="submit" className="btn btn-primary" disabled={busy}>
                    {busy ? 'Authorizing...' : 'Authorize Callsign'}
                  </button>
                  <button type="button" className="btn" onClick={handleGuest} disabled={busy}>
                    Play as Guest
                  </button>
                </div>
              </form>
            )}

            {mode === 'ACCOUNT' && (
              <form onSubmit={handleAccountSubmit}>
                {isRegister && (
                  <>
                    <label htmlFor="acc-callsign" className="mono" style={{ display: 'block', fontSize: 11, fontWeight: 600, marginBottom: 4 }}>
                      CALLSIGN
                    </label>
                    <input
                      id="acc-callsign"
                      type="text"
                      maxLength={16}
                      value={callsign}
                      onChange={(e) => setCallsign(e.target.value.toUpperCase())}
                      placeholder="ARES-CDR-01"
                      className="mono"
                      style={{ width: '100%', padding: '8px 10px', border: 'var(--rule)', background: 'var(--color-paper-bright)', color: 'var(--color-ink)', marginBottom: 10 }}
                    />
                  </>
                )}
                <label htmlFor="acc-email" className="mono" style={{ display: 'block', fontSize: 11, fontWeight: 600, marginBottom: 4 }}>
                  EMAIL
                </label>
                <input
                  id="acc-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="commander@signaldelay.space"
                  className="mono"
                  style={{ width: '100%', padding: '8px 10px', border: 'var(--rule)', background: 'var(--color-paper-bright)', color: 'var(--color-ink)', marginBottom: 10 }}
                />
                <label htmlFor="acc-pass" className="mono" style={{ display: 'block', fontSize: 11, fontWeight: 600, marginBottom: 4 }}>
                  PASSWORD (MIN 8 CHARS)
                </label>
                <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                  <input
                    id="acc-pass"
                    type={maskInput ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mono"
                    style={{ flex: 1, padding: '8px 10px', border: 'var(--rule)', background: 'var(--color-paper-bright)', color: 'var(--color-ink)' }}
                  />
                  <button type="button" className="btn" aria-pressed={maskInput} onClick={() => setMaskInput((v) => !v)}>
                    {maskInput ? 'Hide' : 'Show'}
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 }}>
                  <label style={{ display: 'flex', gap: 8, fontSize: 12, cursor: 'pointer' }}>
                    <input type="checkbox" checked={policyConsent} onChange={(e) => setPolicyConsent(e.target.checked)} />
                    <span>I acknowledge the Privacy Policy &amp; Terms.</span>
                  </label>
                  <label style={{ display: 'flex', gap: 8, fontSize: 12, cursor: 'pointer' }}>
                    <input type="checkbox" checked={ageConsent} onChange={(e) => setAgeConsent(e.target.checked)} />
                    <span>I confirm I am 13+ (or have guardian consent).</span>
                  </label>
                </div>
                {consentError && <div role="alert" className="alert-error mono" style={{ marginBottom: 10 }}>{consentError}</div>}

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button type="submit" className="btn btn-primary" disabled={busy}>
                    {busy ? 'Working...' : isRegister ? 'Register & Verify Email' : 'Sign In'}
                  </button>
                  <button type="button" className="btn" onClick={() => setIsRegister((v) => !v)}>
                    {isRegister ? 'Have an account? Sign In' : 'Need an account? Register'}
                  </button>
                </div>
              </form>
            )}

            {mode === 'VERIFY' && (
              <form onSubmit={handleVerifyEmail}>
                <label htmlFor="verify-code" className="mono" style={{ display: 'block', fontSize: 11, fontWeight: 600, marginBottom: 4 }}>
                  6-DIGIT EMAIL VERIFICATION CODE
                </label>
                <input
                  id="verify-code"
                  type="text"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="mono"
                  style={{ width: '100%', padding: '8px 10px', border: 'var(--rule)', background: 'var(--color-paper-bright)', color: 'var(--color-ink)', marginBottom: 12 }}
                />
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  Verify Email
                </button>
              </form>
            )}

            {mode === 'RESET' && (
              <form onSubmit={handleResetConfirm}>
                <label htmlFor="reset-email" className="mono" style={{ display: 'block', fontSize: 11, fontWeight: 600, marginBottom: 4 }}>
                  ACCOUNT EMAIL
                </label>
                <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                  <input
                    id="reset-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mono"
                    style={{ flex: 1, padding: '8px 10px', border: 'var(--rule)', background: 'var(--color-paper-bright)', color: 'var(--color-ink)' }}
                  />
                  <button type="button" className="btn" onClick={handleResetRequest} disabled={busy}>
                    Send Code
                  </button>
                </div>
                <label htmlFor="reset-code" className="mono" style={{ display: 'block', fontSize: 11, fontWeight: 600, marginBottom: 4 }}>
                  RESET CODE
                </label>
                <input
                  id="reset-code"
                  type="text"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="mono"
                  style={{ width: '100%', padding: '8px 10px', border: 'var(--rule)', background: 'var(--color-paper-bright)', color: 'var(--color-ink)', marginBottom: 10 }}
                />
                <label htmlFor="reset-pass" className="mono" style={{ display: 'block', fontSize: 11, fontWeight: 600, marginBottom: 4 }}>
                  NEW PASSWORD (MIN 8 CHARS)
                </label>
                <input
                  id="reset-pass"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mono"
                  style={{ width: '100%', padding: '8px 10px', border: 'var(--rule)', background: 'var(--color-paper-bright)', color: 'var(--color-ink)', marginBottom: 12 }}
                />
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  Update Password
                </button>
              </form>
            )}

            <div
              style={{
                marginTop: 24,
                paddingTop: 16,
                borderTop: 'var(--rule-faint)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <span className="mono" style={{ fontSize: 12 }}>
                CONNECTION MODE: {offlineMode ? 'OFFLINE SHOWCASE' : 'SERVER AUTHORITATIVE'}
              </span>
              <button
                type="button"
                className="btn"
                style={{ padding: '6px 10px', fontSize: 11 }}
                onClick={() => setOfflineMode(!offlineMode)}
              >
                Switch to {offlineMode ? 'Online' : 'Offline'}
              </button>
            </div>
          </div>
        </section>

        <aside className="panel col-5" aria-label="Goldstone DSN Antenna Reference">
          <div className="panel-header">
            <span>DSN GOLDSTONE-14</span>
            <span>NASA/JPL-CALTECH</span>
          </div>
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="duotone-wrap" style={{ height: 210 }}>
              <img
                src="/assets/dsn-antenna.jpg"
                alt="70-meter Deep Space Station 14 antenna at Goldstone"
                className="duotone-img"
              />
              <div className="duotone-tint-teal" />
            </div>
            <p className="mono" style={{ fontSize: 11, margin: 0, color: 'var(--color-ink-muted)' }}>
              ONE-WAY LIGHT TIME: 760 SECONDS. AUTHENTIC TRANSMISSIONS CANNOT ARRIVE FASTER
              THAN LIGHT.
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
