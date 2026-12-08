/**
 * Client IA Multi-Provider — Conseiller BI & Fiscal
 * Supporte : DeepSeek (primaire) + Qwen / Alibaba Cloud (fallback)
 * Les deux APIs sont compatibles avec le format OpenAI
 * Config via BI_AI_PROVIDER="deepseek"|"qwen" dans .env
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export interface BIInsight {
  type: "opportunity" | "warning" | "success" | "recommendation";
  title: string;
  description: string;
  impact?: string;
  confidence: number;
  priority: "high" | "medium" | "low";
}

export interface BIAnalysisResult {
  healthScore: number;
  summary: string;
  insights: BIInsight[];
  fiscalAlerts: string[];
  generatedAt: string;
  model: string;
  provider: string;
}

export interface BIDataContext {
  kpis: {
    ca: number;
    margeBrute: number | null; // null : aucun coût d'achat renseigné
    margePercent: number | null;
    clientsActifs: number;
    trésorerie: number | null; // null : aucune écriture de trésorerie validée
  };
  topProducts?: Array<{
    designation: string;
    ca: number;
    margePercent: number;
    volume: number;
  }>;
  forecastTotal?: number;
  topClientShare?: number;
  salesTrend?: "hausse" | "baisse" | "stable";
  categories?: Array<{ category: string; margePercent: number }>;
}

// ─── Configuration des providers ─────────────────────────────────────────────

interface AIProvider {
  name: string;
  baseUrl: string;
  apiKey: string | undefined;
  model: string;
}

// Circuit breaker en mémoire : met en pause un provider 10 minutes en cas d'erreur de quota/droits (402/403)
const disabledProviders = new Map<string, number>();

function isProviderDisabled(name: string): boolean {
  const until = disabledProviders.get(name);
  if (!until) return false;
  if (Date.now() > until) {
    disabledProviders.delete(name);
    return false;
  }
  return true;
}

function disableProvider(name: string, durationMs = 10 * 60 * 1000) {
  disabledProviders.set(name, Date.now() + durationMs);
}

function getProviders(): AIProvider[] {
  const primary = process.env.BI_AI_PROVIDER ?? "deepseek";
  if (primary === "local" || primary === "rules") {
    return [];
  }

  const deepseek: AIProvider = {
    name: "DeepSeek",
    baseUrl: "https://api.deepseek.com/v1",
    apiKey: process.env.DEEPSEEK_API_KEY,
    model: process.env.DEEPSEEK_MODEL ?? "deepseek-chat",
  };

  const qwen: AIProvider = {
    name: "Qwen",
    baseUrl: "https://dashscope-intl.aliyuncs.com/compatible-mode/v1",
    apiKey: process.env.QWEN_API_KEY,
    model: process.env.QWEN_MODEL ?? "qwen-plus",
  };

  const list = primary === "qwen" ? [qwen, deepseek] : [deepseek, qwen];
  return list.filter((p) => !isProviderDisabled(p.name));
}

// ─── Appel générique (OpenAI-compatible) ─────────────────────────────────────

async function callProvider(
  provider: AIProvider,
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  if (!provider.apiKey) {
    throw new Error(`Clé API ${provider.name} non configurée`);
  }
  if (isProviderDisabled(provider.name)) {
    throw new Error(`Provider ${provider.name} en pause suite à une erreur de quota ou droits`);
  }

  // Timeout court 4s pour éviter de bloquer l'interface si l'API externe est lente
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 4000);

  let response: Response;
  try {
    response = await fetch(`${provider.baseUrl}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${provider.apiKey}`,
      },
      body: JSON.stringify({
        model: provider.model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        response_format: { type: "json_object" },
        temperature: 0.3,
        max_tokens: 2000,
      }),
    });
  } finally {
    clearTimeout(timeoutId);
  }

  if (!response.ok) {
    const err = await response.text();
    // 402 (Insufficient Balance) ou 403 (Access Denied / Unpurchased model) -> mise en pause circuit breaker
    if (response.status === 402 || response.status === 403) {
      disableProvider(provider.name);
    }
    throw new Error(`${provider.name} API ${response.status}: ${err.slice(0, 200)}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error(`${provider.name} : réponse vide`);
  return content;
}

// ─── Prompts ──────────────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `Tu es un conseiller financier expert spécialisé dans les PME africaines,
particulièrement au Togo. Tu maîtrises le système fiscal OTR (Office Togolais des Recettes),
la norme comptable SYSCOHADA, et les dynamiques du marché togolais.

Ta réponse doit être un JSON valide avec exactement cette structure :
{
  "healthScore": <number 0-100>,
  "summary": "<synthèse exécutive 2-3 phrases en français>",
  "insights": [
    {
      "type": "<opportunity|warning|success|recommendation>",
      "title": "<titre court>",
      "description": "<description actionnable>",
      "impact": "<impact quantifié si possible, sinon null>",
      "confidence": <70-98>,
      "priority": "<high|medium|low>"
    }
  ],
  "fiscalAlerts": ["<alerte fiscale OTR/TVA si pertinent>"]
}

RÈGLE CRITIQUE D'INTÉGRITÉ SUR LA RENTABILITÉ :
Si la marge brute ou le taux de marge est négatif (margeBrute < 0 ou margePercent < 0) : l'entreprise est en situation de VENTE À PERTE et de DÉFICIT COMMERCIAL.
Tu NE DOIS SOUS AUCUN PRÉTEXTE qualifier la rentabilité ou la situation de "saine", "positive", "robuste" ou "favorable".
Tu DOIS impérativement :
- Alerter immédiatement dans le summary avec sévérité sur la marge brute négative et la vente à perte.
- Fixer un healthScore en zone d'alerte critique (< 45).
- Proposer des mesures d'urgence pour redresser les prix de vente ou renégocier les coûts d'achat.

Génère entre 4 et 6 insights actionnables. Sois précis, chiffré et contextualisé au marché togolais (FCFA, OTR, TVA 18%, IS 27%).`;

function buildUserPrompt(ctx: BIDataContext): string {
  return `Analyse ces données d'une PME togolaise et génère un rapport BI complet :

INDICATEURS CLÉS (KPIs) :
- Chiffre d'affaires HT : ${ctx.kpis.ca.toLocaleString("fr-FR")} FCFA
- Marge brute : ${ctx.kpis.margeBrute === null ? "non calculable (coûts d'achat non renseignés)" : `${ctx.kpis.margeBrute.toLocaleString("fr-FR")} FCFA (${ctx.kpis.margePercent ?? "N/A"}%)`}
- Trésorerie (comptes 5x) : ${ctx.kpis.trésorerie === null ? "non disponible" : `${ctx.kpis.trésorerie.toLocaleString("fr-FR")} FCFA`}
- Clients actifs : ${ctx.kpis.clientsActifs}
- Part du 1er client dans le CA : ${ctx.topClientShare ?? "N/A"}%
- Tendance des ventes : ${ctx.salesTrend ?? "inconnue"}

TOP PRODUITS PAR MARGE :
${
  ctx.topProducts
    ?.slice(0, 5)
    .map(
      (p, i) =>
        `${i + 1}. ${p.designation} — CA ${p.ca.toLocaleString("fr-FR")} FCFA, Marge ${p.margePercent}%, Vol ${p.volume} unités`
    )
    .join("\n") ?? "Aucune donnée produit"
}

PRÉVISION CA 30 JOURS : ${ctx.forecastTotal ? ctx.forecastTotal.toLocaleString("fr-FR") + " FCFA" : "Non disponible"}

RENTABILITÉ PAR CATÉGORIE :
${
  ctx.categories
    ?.map((c) => `- ${c.category} : ${c.margePercent}% de marge`)
    .join("\n") ?? "Aucune donnée catégorie"
}

Génère une analyse stratégique complète adaptée au contexte fiscal togolais (OTR, TVA 18%, IS 27%, SYSCOHADA).`;
}

// ─── Analyse BI — Multi-Provider avec fallback automatique ───────────────────

export async function analyzeBusinessData(ctx: BIDataContext): Promise<BIAnalysisResult> {
  const providers = getProviders();
  const userPrompt = buildUserPrompt(ctx);
  const errors: string[] = [];

  for (const provider of providers) {
    try {
      console.log(`[BI] Tentative avec ${provider.name} (${provider.model})...`);
      const raw = await callProvider(provider, SYSTEM_PROMPT, userPrompt);
      const parsed = JSON.parse(raw);

      console.log(`[BI] Succès avec ${provider.name}`);
      return {
        healthScore: parsed.healthScore ?? 70,
        summary: parsed.summary ?? `Analyse générée par ${provider.name} AI.`,
        insights: parsed.insights ?? [],
        fiscalAlerts: parsed.fiscalAlerts ?? [],
        generatedAt: new Date().toISOString(),
        model: provider.model,
        provider: provider.name,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[BI] ${provider.name} échoué: ${msg}`);
      errors.push(`${provider.name}: ${msg}`);
    }
  }

  // Tous les providers ont échoué
  throw new Error(`Tous les providers IA ont échoué. Erreurs: ${errors.join(" | ")}`);
}

// ─── Fallback local (moteur de règles) ───────────────────────────────────────

export function fallbackRulesAnalysis(ctx: BIDataContext): BIAnalysisResult {
  const insights: BIInsight[] = [];
  const margeBrute = ctx.kpis.margeBrute;
  const margePercent = ctx.kpis.margePercent;
  const margeConnue = margeBrute !== null;
  const isNegativeMargin = margeConnue && (margeBrute < 0 || (margePercent ?? 0) < 0);
  let score = isNegativeMargin ? 35 : 70;

  if (!margeConnue) {
    insights.push({
      type: "recommendation",
      title: "Marge brute non calculable",
      description:
        "Aucun coût d'achat n'est renseigné sur les articles vendus ou achetés. Complétez le coût d'achat HT des articles pour obtenir une marge réelle.",
      confidence: 100,
      priority: "medium",
    });
  } else if (isNegativeMargin) {
    insights.push({
      type: "warning",
      title: "Marge brute négative",
      description: `Marge actuelle de ${margePercent ?? "N/A"} % (${margeBrute.toLocaleString("fr-FR")} FCFA) : les coûts d'achat enregistrés dépassent le chiffre d'affaires. Vérifiez les prix de vente, les coûts d'achat saisis et les conditions fournisseurs.`,
      impact: `Écart de ${Math.abs(margeBrute).toLocaleString("fr-FR")} FCFA`,
      confidence: 99,
      priority: "high",
    });
  } else if ((margePercent ?? 0) >= 30) {
    score += 12;
    insights.push({
      type: "success",
      title: "Marge brute élevée",
      description: `Taux de marge brute de ${margePercent} % sur les ventes enregistrées.`,
      confidence: 92,
      priority: "low",
    });
  } else {
    score -= 10;
    insights.push({
      type: "warning",
      title: "Marge brute à surveiller",
      description: `Taux de marge brute de ${margePercent ?? "N/A"} % sur les ventes enregistrées. Examinez les articles les moins rentables dans l'onglet Rentabilité.`,
      confidence: 87,
      priority: "high",
    });
  }

  if ((ctx.topClientShare ?? 0) > 25) {
    score -= 12;
    insights.push({
      type: "warning",
      title: "Concentration du CA",
      description: `Le 1er client représente ${ctx.topClientShare}% du CA. Une stratégie de diversification est recommandée pour sécuriser le cash-flow.`,
      impact: "Réduction du risque de trésorerie",
      confidence: 90,
      priority: "high",
    });
  }

  if (ctx.topProducts?.[0]) {
    const best = ctx.topProducts[0];
    insights.push({
      type: "opportunity",
      title: `Levier de croissance : ${best.designation}`,
      description: `Ce produit génère ${best.margePercent}% de marge sur ${best.volume} unités vendues.`,
      confidence: 88,
      priority: "medium",
    });
  }

  insights.push({
    type: "recommendation",
    title: "Rapprocher ventes et comptabilité",
    description:
      "Les ventes de ce module ne sont pas des écritures comptables : rapprochez-les régulièrement du journal des ventes et des déclarations de TVA.",
    confidence: 90,
    priority: "high",
  });

  score = Math.max(10, Math.min(98, score));

  const summary =
    ctx.kpis.ca <= 0
      ? "Aucune vente enregistrée dans le module Ventes : pas d'analyse commerciale possible."
      : isNegativeMargin
      ? `Marge brute négative de ${margePercent ?? "N/A"} % (${(margeBrute ?? 0).toLocaleString("fr-FR")} FCFA) : les coûts d'achat enregistrés dépassent le chiffre d'affaires.`
      : `CA enregistré : ${ctx.kpis.ca.toLocaleString("fr-FR")} FCFA HT avec ${ctx.kpis.clientsActifs} client(s) distinct(s). ${
          margeConnue ? `Marge brute : ${margePercent ?? "N/A"} %.` : "Marge non calculable (coûts d'achat non renseignés)."
        } Analyse automatique par règles, à interpréter avec votre comptable.`;

  return {
    healthScore: score,
    summary,
    insights,
    fiscalAlerts:
      ctx.kpis.ca > 50_000_000
        ? ["CA > 50M FCFA : vérifiez le seuil d'assujettissement à l'IS (27%) auprès de l'OTR"]
        : [],
    generatedAt: new Date().toISOString(),
    model: "rules-engine-fallback",
    provider: "Local",
  };
}
