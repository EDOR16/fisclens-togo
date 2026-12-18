"use client";

import * as React from "react";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import { BF, BJ, CD, CF, CG, CI, CM, GA, GN, GQ, GW, KM, ML, NE, SN, TD, TG, type FlagComponent } from "country-flag-icons/react/3x2";
import { libelleNiveauPack, paysParCode, paysSelectionnables, type Pays } from "@/lib/pays/registre";
import { cn } from "@/lib/utils";

/**
 * Drapeaux en SVG (bibliothèque country-flag-icons, licence MIT), intégrés au
 * code : rien n'est téléchargé à l'affichage. Les emojis drapeaux ne sont pas
 * utilisés car Windows les affiche en lettres (« TG »).
 */
const DRAPEAUX: Record<string, FlagComponent> = {
  BF, BJ, CD, CF, CG, CI, CM, GA, GN, GQ, GW, KM, ML, NE, SN, TD, TG,
};

export function drapeauDisponible(code: string): boolean {
  return Object.prototype.hasOwnProperty.call(DRAPEAUX, code);
}

export function DrapeauPays({ code, className }: { code: string; className?: string }) {
  const Drapeau = DRAPEAUX[code];
  const classes = cn("inline-block h-[0.9em] w-[1.35em] shrink-0 rounded-[2px] shadow-[0_0_0_1px_rgba(0,0,0,0.12)]", className);
  if (!Drapeau) return <span aria-hidden="true" className={cn(classes, "bg-muted")} />;
  return <Drapeau aria-hidden="true" className={classes} />;
}

type Props = {
  value: string;
  onChange: (code: string) => void;
  /** Classes du bouton, pour reprendre le style des champs de l'écran. */
  className?: string;
  /** Affiche « (UEMOA) » ou « (CEMAC) » après le nom. */
  afficherZone?: boolean;
  id?: string;
  name?: string;
  required?: boolean;
  "aria-label"?: string;
};

function zone(p: Pays) {
  return p.zone === "UEMOA" ? "UEMOA" : p.zone === "CEMAC" ? "CEMAC" : "";
}

/** Liste des pays proposés à la création d'un dossier, avec drapeau et niveau du pack. */
export function SelecteurPays({ value, onChange, className, afficherZone, id, name, required, ...rest }: Props) {
  const choix = paysParCode(value);
  return (
    <SelectPrimitive.Root value={value} onValueChange={onChange} name={name} required={required}>
      <SelectPrimitive.Trigger
        id={id}
        aria-label={rest["aria-label"]}
        className={cn("flex items-center justify-between gap-2 text-left", className)}
      >
        <span className="flex min-w-0 items-center gap-2">
          {choix && <DrapeauPays code={choix.code} />}
          <SelectPrimitive.Value placeholder="Choisir un pays">
            {choix ? (
              <span className="truncate normal-case tracking-normal">
                {choix.nom}
                {afficherZone && zone(choix) ? ` (${zone(choix)})` : ""}
              </span>
            ) : null}
          </SelectPrimitive.Value>
        </span>
        <SelectPrimitive.Icon asChild>
          <ChevronDown className="h-4 w-4 shrink-0 opacity-60" aria-hidden="true" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={4}
          className="z-[100] max-h-[min(24rem,var(--radix-select-content-available-height))] w-[var(--radix-select-trigger-width)] min-w-[16rem] overflow-hidden rounded-md border border-border bg-card text-foreground shadow-lg"
        >
          <SelectPrimitive.Viewport className="p-1">
            {paysSelectionnables().map((p) => {
              const niveau = libelleNiveauPack(p);
              return (
                <SelectPrimitive.Item
                  key={p.code}
                  value={p.code}
                  textValue={p.nom}
                  className="relative flex cursor-pointer select-none items-center gap-3 rounded-sm py-2 pl-3 pr-8 text-sm outline-none data-[highlighted]:bg-primary/10 data-[state=checked]:font-semibold"
                >
                  <DrapeauPays code={p.code} className="text-lg" />
                  <span className="flex min-w-0 flex-col">
                    <SelectPrimitive.ItemText>
                      {p.nom}
                      {afficherZone && zone(p) ? ` (${zone(p)})` : ""}
                    </SelectPrimitive.ItemText>
                    <span className="text-xs font-normal text-muted-foreground">{niveau}</span>
                  </span>
                  <SelectPrimitive.ItemIndicator className="absolute right-2 inline-flex items-center">
                    <Check className="h-4 w-4" aria-hidden="true" />
                  </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              );
            })}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
