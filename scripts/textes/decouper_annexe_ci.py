"""Découpe l'annexe fiscale 2026 de la Côte d'Ivoire en ses 41 articles.

Usage : python3 -I scripts/textes/decouper_annexe_ci.py annexe-fiscale-2026.pdf
Écrit src/data/textes/ci-annexe-2026.json. Chaque article garde l'exposé des
motifs et le texte. Seuls les retours à la ligne et les pieds de page changent ;
les tableaux mal lus par pdftotext (art. 14, 15 et 40) sont remis en lignes,
relus à l'œil dans le PDF (tableaux_annexe_ci.json).
"""

import json
import re
import subprocess
import sys
from pathlib import Path

SORTIE = Path(__file__).resolve().parents[2] / "src/data/textes/ci-annexe-2026.json"
DEBUT_BLOC = re.compile(r"^([-–−•▪○]|«|\d+[°º]?\s?[-/.)]|\d+[°º]|[a-e][/)]|[A-Z]\s?[-–]|[IVX]+\s?[-/]|Art\.?\s?\d|Section |Chapitre |Libellé)")

# Tableaux : (article, début, fin exclue, lignes relues dans le PDF).
TABLEAUX: list[tuple[str, str, str, str]] = json.loads((Path(__file__).with_name("tableaux_annexe_ci.json")).read_text("utf-8"))


def lire(pdf: str) -> list[str]:
    brut = subprocess.run(["pdftotext", "-layout", pdf, "-"], check=True, capture_output=True, text=True).stdout
    lignes = [re.sub(r"\s{2,}", "  ", l).strip() for l in brut.replace("\f", "\n").split("\n")]
    return [l for l in lignes if l and "Annexe fiscale à la loi de Finances pour la gestion 2026" not in l]


def recoller(lignes: list[str]) -> str:
    """Une ligne longue continue sur la suivante, sauf si celle-ci ouvre un alinéa."""
    blocs: list[str] = []
    precedente = ""
    for l in lignes:
        suite = blocs and len(precedente) >= 95 and not DEBUT_BLOC.match(l) and not re.search(r"[.;:]$|»[.;]?$", precedente)
        suite = suite or (blocs and l[0].islower() and not DEBUT_BLOC.match(l))
        if suite:
            blocs[-1] += " " + l
        else:
            blocs.append(l)
        precedente = l
    return "\n".join(re.sub(r" {2,}", " ", b) for b in blocs)


def main() -> None:
    lignes = lire(sys.argv[1])
    lignes = lignes[lignes.index("Article premier"):]
    bornes = [i for i, l in enumerate(lignes) if re.fullmatch(r"Article (premier|\d+)", l)]
    articles = []
    for a, b in zip(bornes, bornes[1:] + [len(lignes)]):
        numero = "1er" if lignes[a].endswith("premier") else lignes[a].split()[1]
        corps = lignes[a + 1:b]
        k = next(i for i, l in enumerate(corps) if re.match(r"A\s?[-–]\s?EXPOSE", l))
        texte = recoller(corps[k:])
        for article, debut, fin, lignes_tableau in TABLEAUX:
            if article == numero:
                i = texte.index(debut)
                texte = texte[:i] + lignes_tableau + "\n" + texte[texte.index(fin, i):]
        articles.append([numero, " ".join(corps[:k]), texte])
    assert [x[0] for x in articles] == ["1er"] + [str(n) for n in range(2, 42)]
    SORTIE.write_text(json.dumps({"id": "ci-annexe-2026", "articles": articles}, ensure_ascii=False, separators=(",", ":")), "utf-8")
    print(len(articles), "articles,", SORTIE.stat().st_size, "octets")


if __name__ == "__main__":
    main()
