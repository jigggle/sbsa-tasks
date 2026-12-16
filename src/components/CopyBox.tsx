"use client";
import { useState } from "react";

// Shows a one-time secret with a Copy button. Parent decides when to clear it.
export function CopyBox({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const full = value.startsWith("/") && typeof window !== "undefined" ? window.location.origin + value : value;
  async function copy() {
    try { await navigator.clipboard.writeText(full); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setCopied(false); }
  }
  return (
    <div>
      <span className="f">{label}</span>
      <div className="copybox">
        <span className="code" tabIndex={0}>{full}</span>
        <button type="button" className="btn small" onClick={copy}>{copied ? "Copied" : "Copy"}</button>
      </div>
    </div>
  );
}
