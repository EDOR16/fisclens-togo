"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Stamp } from "@/components/landing/ui";
import { Switchers, useUI } from "@/lib/ui-providers";
import { MOT_DE_PASSE_MIN, erreurNouveauMotDePasse } from "@/lib/auth/reinitialisation";

const inputCls =
  "mt-1 w-full border-b-2 border-dashed border-white/40 bg-transparent py-2 font-mono text-paper outline-none focus:border-paper placeholder:text-paper/35";

function Formulaire() {
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const uid = params.get("uid") ?? "";

  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [fait, setFait] = useState(false);
  const [loading, setLoading] = useState(false);

  if (!token || !uid) {
    return (
      <p className="mt-8 border-l-4 border-[#B3261E] pl-3 font-mono text-xs text-[#B3261E]">
        Lien incomplet. Utilisez le lien reçu par email, ou{" "}
        <a href="/forgot" className="underline">refaites une demande</a>.
      </p>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    const erreur = erreurNouveauMotDePasse(password, confirmation);
    if (erreur) return setErr(erreur);
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uid, token, password, confirmation }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setErr(data.message || "Une erreur est survenue. Réessayez.");
      setFait(true);
    } catch {
      setErr("Impossible de joindre le serveur. Vérifiez votre connexion.");
    } finally {
      setLoading(false);
    }
  }

  if (fait) {
    return (
      <div className="mt-8 space-y-6">
        <p className="border-l-4 border-[#157A46] pl-3 font-mono text-xs text-[#157A46]">
          Mot de passe modifié. Vous pouvez vous connecter.
        </p>
        <a
          href="/login"
          className="block w-full rounded-full bg-[#0B3D2E] py-3.5 text-center font-semibold text-[#FBF7EC] transition hover:opacity-90"
        >
          Se connecter
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-8 space-y-6">
      <label className="block font-mono text-xs uppercase tracking-widest text-inkSoft">
        Nouveau mot de passe
        <span className="relative block">
          <input
            className={inputCls + " pr-10"}
            type={showPwd ? "text" : "password"}
            value={password}
            autoComplete="new-password"
            minLength={MOT_DE_PASSE_MIN}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button
            type="button"
            onClick={() => setShowPwd((v) => !v)}
            aria-label="Afficher le mot de passe"
            className="absolute right-1 top-1/2 -translate-y-1/2 px-2 font-mono text-[10px] text-paper/70"
          >
            {showPwd ? "CACHER" : "VOIR"}
          </button>
        </span>
        <span className="mt-1 block text-[10px] normal-case text-inkSoft">
          {MOT_DE_PASSE_MIN} caractères au minimum.
        </span>
      </label>

      <label className="block font-mono text-xs uppercase tracking-widest text-inkSoft">
        Confirmation
        <input
          className={inputCls}
          type={showPwd ? "text" : "password"}
          value={confirmation}
          autoComplete="new-password"
          onChange={(e) => setConfirmation(e.target.value)}
          required
        />
      </label>

      {err && <p className="border-l-4 border-[#B3261E] pl-3 font-mono text-xs text-[#B3261E]">{err}</p>}

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-full bg-[#0B3D2E] py-3.5 font-semibold text-[#FBF7EC] transition hover:opacity-90 disabled:opacity-60"
      >
        {loading ? "…" : "Enregistrer le nouveau mot de passe"}
      </button>
    </form>
  );
}

export default function ResetPasswordPage() {
  const { theme } = useUI();
  return (
    <main className={`${theme === "ink" ? "ink-ruled text-paper" : "paper-ruled text-ink"} min-h-screen font-body`}>
      <header className="mx-auto flex max-w-6xl items-center justify-end px-6 pt-8">
        <Switchers />
      </header>
      <section className="mx-auto max-w-md px-6 py-14">
        <div className="receipt rotate-[0.4deg] p-8">
          <div className="flex items-start justify-between gap-4">
            <h1 className="font-display text-2xl font-semibold text-ink">Nouveau mot de passe</h1>
            <Stamp>Lien 15 min</Stamp>
          </div>
          <Suspense fallback={<p className="mt-8 font-mono text-xs text-inkSoft">Chargement…</p>}>
            <Formulaire />
          </Suspense>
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
