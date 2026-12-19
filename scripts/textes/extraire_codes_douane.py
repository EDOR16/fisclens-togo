"""Extrait en ordre de lecture les codes des douanes mis en page sur deux colonnes :
Côte d'Ivoire (JO du 21/07/2023) et Guinée (cahier JO 2015, deux pages par feuille,
feuilles imprimées dans l'ordre du pliage : les pages sont remises dans l'ordre de leur folio).

Usage, depuis le dossier qui contient ci-code-legislatif.pdf et gn-code.pdf :
    python3 -I extraire_codes_douane.py
La gouttière est cherchée page par page. Avant `decouper_articles.py`, retirer à la main
le sommaire et les annonces du JO, et rétablir : CI « Articles 402 / 432 » ; GN « Article196 »
et « Article 434 ; » ; ML (colonnes coupées à 297 points) le second « Article 9 », qui est le 49.
"""
import sys,re,subprocess,html
def txt(pdf,p,a,b,y0,y1):
    return subprocess.run(['pdftotext','-f',str(p),'-l',str(p),'-x',str(a),'-y',str(y0),'-W',str(b-a),'-H',str(y1-y0),'-layout',pdf,'-'],capture_output=True,text=True).stdout.replace('\f','')
def mots(pdf,p):
    x=subprocess.run(['pdftotext','-bbox','-f',str(p),'-l',str(p),pdf,'-'],capture_output=True,text=True).stdout
    return [(float(a),float(b),float(c),html.unescape(t)) for a,b,c,t in re.findall(r'xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="[\d.]+">(.*?)</word>',x)]
def gout(w,lo,hi,y0,y1):
    occ={k:0 for k in range(lo,hi)}
    for a,y,c,t in w:
        if y0<y<y1:
            for k in range(max(lo,int(a)),min(hi-1,int(c))+1): occ[k]+=1
    m=min(occ.values()); z=[k for k in occ if occ[k]==m]; return z[len(z)//2],m
def bilan(out):
    n=[int(x) for x in re.findall(r'(?m)^\s*Article\s+(\d+)',open(out).read())]
    print(out,len(n),'manquants',sorted(set(range(1,max(n)+1))-set(n)),'ruptures',[(a,b) for a,b in zip(n,n[1:]) if b!=a+1][:40])
T=[]
for p in range(1,69):
    w=mots('ci-code-legislatif.pdf',p); g,m=gout(w,265,330,60,800); T.append(txt('ci-code-legislatif.pdf',p,0,g,52,800)+'\n'+txt('ci-code-legislatif.pdf',p,g,595,52,800))
    if m>2: print('CI page',p,'gouttiere',g,m)
open('ci-code.col','w').write('\f'.join(T)); bilan('ci-code.col')
H={}
for p in range(1,29):
    w=mots('gn-code.pdf',p)
    for a,b in ((0,595),(595,1191)):
        h=[t for x,y,c,t in w if a<=x<b and y<45 and re.fullmatch(r'\d{1,2}',t)]
        g,m=gout(w,a+270,a+325,50,800)
        if h: H[int(h[-1])]=(p,a,b,g,m)
        else: print('GN sans numero',p,a,[t for x,y,c,t in w if a<=x<b and y<60][:9])
print(sorted(H),[k for k,v in H.items() if v[4]>2])
T=[txt('gn-code.pdf',*v[:2],v[3],44,810)+'\n'+txt('gn-code.pdf',v[0],v[3],v[2],44,810) for k,v in sorted(H.items())]
open('gn-code.col','w').write('\f'.join(T)); bilan('gn-code.col')
