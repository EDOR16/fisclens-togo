import { formaterNumero } from "./paiement-tmoney";

/** Numéro WhatsApp public de FiscLens, affiché sur le site. */
export const NUMERO_WHATSAPP = "+22893944001";
export const NUMERO_WHATSAPP_AFFICHE = formaterNumero(NUMERO_WHATSAPP);

/** Lien qui ouvre une conversation WhatsApp, avec un message déjà écrit que la personne peut modifier. */
export function lienWhatsApp(message = "Bonjour, je vous contacte au sujet de FiscLens."): string {
  return `https://wa.me/${NUMERO_WHATSAPP.slice(1)}?text=${encodeURIComponent(message)}`;
}
