/** Signale les éléments d'essai mis à l'écart, et permet de les afficher. */
export function BandeauEssai({ nombre, quoi, visible, onChange }: { nombre: number; quoi: string; visible: boolean; onChange: (v: boolean) => void }) {
  if (!nombre) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-2 text-xs text-[#33604C]">
      {nombre} {quoi} {visible ? "affiché" : "masqué"}{nombre > 1 ? "s" : ""}
      <button type="button" onClick={() => onChange(!visible)} className="font-semibold text-[#0B3D2E] underline underline-offset-2">
        {visible ? "Masquer" : "Afficher"}
      </button>
    </p>
  );
}
