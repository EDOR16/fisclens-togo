"use client";

import { useState } from "react";
import { LienWhatsApp } from "@/components/ui/lien-whatsapp";
import { Stamp } from "@/components/landing/ui";
import { Switchers, useUI } from "@/lib/ui-providers";

const inputCls =
  "mt-1 w-full border-b-2 border-dashed border-white/40 bg-transparent py-2 font-mono text-paper outline-none focus:border-paper placeholder:text-paper/35";

export default function ForgotPasswordPage() {
  const { theme } = useUI();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMessage(null);
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setErr(data.message || "Une erreur est survenue. Réessayez.");
      setMessage(data.message);
    } catch {
      setErr("Impossible de joindre le serveur. Vérifiez votre connexion.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className={`${theme === "ink" ? "ink-ruled text-paper" : "paper-ruled text-ink"} min-h-screen font-body`}>
      <header className="mx-auto flex max-w-6xl items-center justify-end px-6 pt-8">
        <Switchers />
      </header>

      <section className="mx-auto max-w-md px-6 py-14">
        <div className="receipt rotate-[0.4deg] p-8">
          <div className="flex items-start justify-between gap-4">
            <h1 className="font-display text-2xl font-semibold text-ink">Mot de passe oublié</h1>
            <Stamp>Réinitialisation</Stamp>
          </div>
          <p className="mt-3 text-sm text-inkSoft">
            Indiquez l&apos;email de votre compte : vous recevrez un lien pour choisir un nouveau mot de passe.
          </p>

          {message ? (
            <div className="mt-8 space-y-4">
              <p className="border-l-4 border-[#157A46] pl-3 font-mono text-xs text-[#157A46]">{message}</p>
              <p className="font-mono text-[11px] text-inkSoft">
                Rien reçu après quelques minutes ? Vérifiez vos courriers indésirables, puis contactez
                l&apos;administrateur de la plateforme.
              </p>
              <LienWhatsApp className="font-mono text-xs text-[#157A46]" message="Bonjour, je n'ai pas reçu le lien pour réinitialiser mon mot de passe FiscLens." />
            </div>
          ) : (
            <form onSubmit={submit} className="mt-8 space-y-6">
              <label className="block font-mono text-xs uppercase tracking-widest text-inkSoft">
                Email
                <input
                  className={inputCls}
                  type="email"
                  value={email}
                  autoComplete="email"
                  placeholder="vous@entreprise.tg"
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </label>

              {err && <p className="border-l-4 border-[#B3261E] pl-3 font-mono text-xs text-[#B3261E]">{err}</p>}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-full bg-[#0B3D2E] py-3.5 font-semibold text-[#FBF7EC] transition hover:opacity-90 disabled:opacity-60"
              >
                {loading ? "…" : "Recevoir le lien"}
              </button>
            </form>
          )}

          <p className="mt-6 text-center font-mono text-xs text-inkSoft">
            <a href="/login" className="underline decoration-[#FCD116] decoration-2 underline-offset-2">
              Retour à la connexion
            </a>
          </p>
        </div>
      </section>
    </main>
  );
}
