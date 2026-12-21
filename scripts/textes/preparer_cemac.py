"""Prépare le Code des douanes de la CEMAC (règlement n° 05/19-UEAC-010 A-CM-33) pour
`decouper_articles.py`.

Usage :
    pdftotext -layout CEMAC-Reglement-2019-05-revision-code-douanes.pdf cemac.txt
    python3 -I preparer_cemac.py cemac.txt cemac.pret
    python3 -I decouper_articles.py cemac.pret ../../src/data/textes/cemac-douane.json cemac-douane --paragraphe-texte

« Article 101.  1. Tout conducteur… » : le premier paragraphe passe à la ligne, sinon son
rang est pris pour la suite du numéro. « Articles 40. » et le second « Article 24. », qui est
le 25, sont des fautes d'impression du document.
"""
import re
import sys

t = open(sys.argv[1], encoding="utf-8").read()
t = t.replace("\nArticles 40.", "\nArticle 40.", 1).replace("\nArticle. 108.", "\nArticle 108.", 1)
i = t.index("Article 24.", t.index("\nArticle 24.") + 5)
t = t[:i] + "Article 25." + t[i + len("Article 25."):]
t = re.sub(r"(?m)^(\f?Article \d+)(?=[ ]{2,}\d)", r"\1.", t)  # points oubliés : 105, 190, 212, 214
t = re.sub(r"(?m)^(\f?Article \d+\.)[ ]+(?=\d{1,2}[.°)])", r"\1\n              ", t)
n = [int(x) for x in re.findall(r"(?m)^\f?Article (\d+)\.", t)]
if n != list(range(1, 493)):
    sys.exit(f"numéros inattendus : {[(a, b) for a, b in zip(n, n[1:]) if b != a + 1]}")
# « A. Première classe », « Notes interprétatives »… : intitulés seuls juste avant un article.
SEUL = r"(?:[A-F]\. [A-ZÀ-Ý][^\n]*|Introduction générale|Définitions|Les méthodes d’évaluation|Notes interprétatives)"
t = re.sub(rf"(?m)^([\f ]*)({SEUL})(?=\n(?:\s*\n)*(?:\s*\d+\s*\n)?\s*Article \d+\.)", r"\1¤ \2", t)
open(sys.argv[2], "w", encoding="utf-8").write(t)
