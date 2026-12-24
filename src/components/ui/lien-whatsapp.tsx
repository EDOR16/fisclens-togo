import { lienWhatsApp, NUMERO_WHATSAPP_AFFICHE } from "@/lib/contact";

export function IconeWhatsApp({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.87 9.87 0 0 0 4.74 1.21c5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm0 18.15c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 4.54 0 8.24 3.7 8.24 8.24 0 4.55-3.7 8.24-8.24 8.24Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.25-.64.81-.78.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23a7.5 7.5 0 0 1-1.38-1.72c-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.13-.56-1.35-.77-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.15-1.18-.07-.1-.23-.16-.48-.28Z" />
    </svg>
  );
}

/** Lien WhatsApp avec le numéro visible : il reste utile à qui n'ouvre pas WhatsApp sur cet appareil. */
export function LienWhatsApp({ message, libelle = "WhatsApp", className = "" }: { message?: string; libelle?: string; className?: string }) {
  return (
    <a
      href={lienWhatsApp(message)}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-1.5 font-semibold underline-offset-4 hover:underline ${className}`}
    >
      <IconeWhatsApp className="h-4 w-4 shrink-0" />
      <span>
        {libelle} : <span className="whitespace-nowrap">{NUMERO_WHATSAPP_AFFICHE}</span>
      </span>
    </a>
  );
}

/** Bouton fixe en bas à droite de la page d'accueil. */
export function BoutonWhatsApp() {
  return (
    <a
      href={lienWhatsApp()}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Nous écrire sur WhatsApp au ${NUMERO_WHATSAPP_AFFICHE}`}
      className="fixed bottom-5 right-5 z-40 inline-flex min-h-12 items-center gap-2 rounded-full bg-[#0f7a43] px-4 text-sm font-semibold text-white shadow-lg transition-colors hover:bg-[#0B5D33] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f7a43]"
    >
      <IconeWhatsApp className="h-5 w-5" />
      <span className="hidden sm:inline">Écrivez-nous</span>
    </a>
  );
}
