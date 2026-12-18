"use client";

import { useState } from "react";
import type { CatalogItem } from "@/lib/rate-card-catalog";

export default function CheckoutForm({ items, initialService }: { items: CatalogItem[]; initialService: string }) {
  const [service, setService] = useState(initialService);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/payments/flutterwave/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ service, name, email, note }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.checkoutUrl) {
        setError(data.error || "Checkout could not start.");
        return;
      }
      window.location.href = data.checkoutUrl;
    } catch {
      setError("Checkout could not start. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-10 space-y-5 font-mono text-sm">
      <label className="block">
        <span className="text-xs uppercase tracking-widest text-muted-foreground">Service</span>
        <select value={service} onChange={(event) => setService(event.target.value)} required className="mt-2 w-full border-2 border-border bg-paper p-3 text-ink">
          <option value="">Choose a service…</option>
          {items.map((item) => (
            <option key={item.slug} value={item.slug} disabled={item.quoteOnly}>
              {item.name}{item.amountCents !== null ? ` — $${(item.amountCents / 100).toFixed(2)}` : " — quoted after scoping"}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="text-xs uppercase tracking-widest text-muted-foreground">Name</span>
        <input value={name} onChange={(event) => setName(event.target.value)} required className="mt-2 w-full border-2 border-border bg-paper p-3 text-ink" />
      </label>
      <label className="block">
        <span className="text-xs uppercase tracking-widest text-muted-foreground">Email</span>
        <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required className="mt-2 w-full border-2 border-border bg-paper p-3 text-ink" />
      </label>
      <label className="block">
        <span className="text-xs uppercase tracking-widest text-muted-foreground">Note (optional)</span>
        <textarea value={note} onChange={(event) => setNote(event.target.value)} className="mt-2 w-full border-2 border-border bg-paper p-3 text-ink" rows={3} />
      </label>
      {error && <p className="border-2 border-border p-3 text-xs text-ink">{error}</p>}
      <button type="submit" disabled={loading} className="border-2 border-border bg-ink px-6 py-3 text-xs font-bold uppercase tracking-widest text-paper disabled:opacity-50">
        {loading ? "Opening Flutterwave…" : "Continue to payment →"}
      </button>
    </form>
  );
}
