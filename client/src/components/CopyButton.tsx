import { useState } from 'react';

export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      className="btn"
      style={{ padding: '3px 8px', fontSize: 10 }}
      onClick={handleCopy}
      aria-label={`Copy ${text}`}
    >
      {copied ? 'Copied!' : label}
    </button>
  );
}
