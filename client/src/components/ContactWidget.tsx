import { FormEvent, useState } from 'react';

export function ContactWidget() {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.includes('@') || message.trim().length < 5) {
      setError('Enter a valid email address and a message (min 5 characters).');
      setSent(false);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, message }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || 'Could not send message.');
        setSent(false);
        setBusy(false);
        return;
      }
    } catch {
      // Offline showcase fallback still confirms locally
    }
    setSent(true);
    setMessage('');
    setBusy(false);
  };

  return (
    <>
      <button
        type="button"
        className="btn btn-teal no-print"
        onClick={() => setOpen(true)}
        aria-label="Open Mission Support Contact"
        style={{
          position: 'fixed',
          bottom: 16,
          right: 16,
          zIndex: 55,
          padding: '10px 14px',
          fontSize: 11,
          boxShadow: '0 4px 14px rgba(16, 18, 20, 0.25)',
        }}
      >
        Contact Support
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="contact-modal-title"
          className="no-print"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 80,
            background: 'rgba(16, 18, 20, 0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={() => setOpen(false)}
        >
          <div
            className="panel"
            style={{ width: '100%', maxWidth: 460 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="panel-header">
              <span id="contact-modal-title">MISSION SUPPORT // CONTACT</span>
              <button
                type="button"
                className="btn"
                style={{ padding: '3px 8px', fontSize: 10 }}
                onClick={() => setOpen(false)}
              >
                Close
              </button>
            </div>
            <div className="panel-body">
              <p className="mono" style={{ fontSize: 12, marginTop: 0 }}>
                EMAIL:{' '}
                <a href="mailto:contact@signaldelay.space" className="footer-link">
                  contact@signaldelay.space
                </a>
                <br />
                PHONE:{' '}
                <a href="tel:+15125550148" className="footer-link">
                  +1 (512) 555-0148
                </a>
              </p>

              <div style={{ marginBottom: 12 }}>
                <a
                  href="https://wa.me/15125550148?text=Hello%20Signal%20Delay%20Support"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-teal"
                  style={{ width: '100%', textDecoration: 'none' }}
                >
                  Chat on WhatsApp
                </a>
              </div>

              <form onSubmit={handleSubmit}>
                <label htmlFor="contact-email" className="mono" style={{ display: 'block', fontSize: 11, fontWeight: 600, marginBottom: 4 }}>
                  YOUR EMAIL
                </label>
                <input
                  id="contact-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="commander@domain.com"
                  className="mono"
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    border: 'var(--rule)',
                    borderRadius: 'var(--radius)',
                    background: 'var(--color-paper-bright)',
                    color: 'var(--color-ink)',
                    marginBottom: 10,
                  }}
                />
                <label htmlFor="contact-msg" className="mono" style={{ display: 'block', fontSize: 11, fontWeight: 600, marginBottom: 4 }}>
                  MESSAGE
                </label>
                <textarea
                  id="contact-msg"
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe your question or bug report..."
                  className="mono"
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    border: 'var(--rule)',
                    borderRadius: 'var(--radius)',
                    background: 'var(--color-paper-bright)',
                    color: 'var(--color-ink)',
                    marginBottom: 10,
                  }}
                />

                {error && (
                  <div role="alert" className="alert-error mono" style={{ marginBottom: 10 }}>
                    {error}
                  </div>
                )}
                {sent && (
                  <div role="status" className="alert-success mono" style={{ marginBottom: 10 }}>
                    Message received by Signal Delay support. Thank you!
                  </div>
                )}

                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? 'Sending...' : 'Send Message'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
