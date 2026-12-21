"""Prépare deux codes avant `decouper_articles.py`.

Usage : python3 -I preparer_togo_benin.py togo <texte.txt> <dossier>
        python3 -I preparer_togo_benin.py benin <texte.txt> <dossier>
(textes extraits par `pdftotext`, sans -layout)

Togo, édition OTR d'avril 2025 : retire les notes de bas de page (loi qui a modifié
l'article) et leurs numéros collés au texte (« 36Art. 253 »), remplace l'annexe TVA par
`annexe-tva-togo.txt` et sépare le CGI du livre des procédures fiscales.
Bénin, édition de décembre 2020 : sépare le code national du code de la CEDEAO.
"""
import os
import re
import sys

pays, source, dossier = sys.argv[1:4]
t = open(source, encoding="utf-8").read()


def ecrire(nom, texte):
    open(os.path.join(dossier, nom), "w", encoding="utf-8").write(texte)


def unique(motif, texte, apres=0):
    m = [x for x in re.finditer(motif, texte, re.M) if x.start() >= apres]
    if len(m) != 1:
        sys.exit(f"« {motif} » trouvé {len(m)} fois")
    return m[0].start()


if pays == "togo":
    t = re.sub(r"^(?:Article \d+ de la loi n°|Loi N°|Ordonnance 2020).{0,60}loi de finances.{0,60}\n", "", t, flags=re.M | re.I)
    t = re.sub(r"^36- La prime", "6- La prime", t, flags=re.M)  # note 3 collée à « 6- »
    t = re.sub(r"^(\f?)(?:[1-9]|[1-7]\d)(?=[A-ZÀ-Ý][a-zà-ÿ'’]|En |Le |La |Il )", r"\1", t, flags=re.M)
    t = t.replace("Art. 238 bis75 :", "Art. 238 bis :").replace("\n171 bis : ", "\nArt. 171 bis : ")
    t = re.sub(r"^Loi N°2020-019 précitée\.?\n", "", t, flags=re.M)
    debut = unique(r"^Annexe TVA : liste", t)
    fin = unique(r"^-? ?\n?Un acte réglementaire précise la sous-position", t, debut)
    ici = os.path.dirname(os.path.abspath(__file__))
    table = open(os.path.join(ici, "annexe-tva-togo.txt"), encoding="utf-8").read().strip().split("\n")
    t = t[:debut] + "Annexe TVA : liste des produits exonérés (art. 180-V) :\n" + "\n".join("▪ " + l for l in table) + "\n" + t[fin:]
    corps = t.rfind("LIVRE PREMIER", 0, unique(r"^Art\. 1 : Il est établi un impôt annuel", t))
    lpf = max(m.start() for m in re.finditer(r"^\f?LIVRE DES PROCEDURES FISCALES$", t, re.M))
    ecrire("tg-cgi.txt", t[corps:lpf])
    ecrire("tg-lpf.txt", t[lpf:])
else:
    # « Article 78 nouveau » : article réécrit par une loi de finances ; la mention passe dans le texte.
    t = re.sub(r"^(\f?Article \d+) nouveau : ?", r"\1 : (nouveau) ", t, flags=re.M)
    t = t.replace("Article 286 ; Dédouanement", "Article 286 : Dédouanement")
    t = t.replace("Article 460-2 quinter :", "Article 460-2 quinquies : [« 460-2 quinter » dans le document]")
    t = t.replace("Article : 278 quater :", "Article 278 quater :").replace("Article\n\n176 : ", "Article 176 : ")
    p = t.split("\f")
    national = "\f".join(p[10:219])
    ecrire("bj-douane.txt", national[:unique(r"^\f?Fait à Cotonou", national)])
    ecrire("bj-douane-cedeao.txt", "\f".join(p[225:405]))
