#!/bin/bash
# Aggiorna i numeri di versione in index.html — si lancia con:
#
#     bash strumenti/versione.sh
#
# Servono a costringere il browser a ricaricare i file modificati: senza, si ricarica la
# pagina e non cambia niente, perché il browser riusa la copia vecchia.
#
# Aggiorna solo quello che serve davvero: se app.js non è cambiato rispetto all'ultima
# pubblicazione, il suo numero resta com'è. Così il numero cresce quando c'è un motivo.
cd "$(dirname "$0")/.." || exit 1

python3 - <<'PY'
import re, subprocess, datetime

OGGI = datetime.date.today().strftime('%Y%m%d')

def cambiato(f):
    """True se il file è diverso dall'ultimo commit (o non è ancora tracciato)."""
    r = subprocess.run(['git', 'diff', 'HEAD', '--name-only', '--', f],
                       capture_output=True, text=True)
    if r.stdout.strip():
        return True
    r = subprocess.run(['git', 'ls-files', '--others', '--exclude-standard', '--', f],
                       capture_output=True, text=True)
    return bool(r.stdout.strip())

fatto = []

# Gli auguri di Natale (auguri.js) stanno in tutte le pagine: il numero cresce ovunque, e prima
# del resto, cosi' anche le app segnano la loro versione nuova (23/12/2026).
if subprocess.run(['git', 'diff', 'HEAD', '--name-only', '--', 'auguri.js'],
                  capture_output=True, text=True).stdout.strip():
    import glob
    for f in sorted(glob.glob('*.html')):
        t = open(f, encoding='utf-8').read()
        t2 = re.sub(r"auguri\.js\?v=(\d+)", lambda m: f"auguri.js?v={int(m.group(1)) + 1}", t)
        if t2 != t:
            open(f, 'w', encoding='utf-8').write(t2)
            fatto.append(f"{f}: auguri.js -> versione nuova")

s = open('index.html', encoding='utf-8').read()
orig = s

# app.js e la costante V vanno insieme: V è il controllo che forza la ricarica della pagina
if cambiato('app.js'):
    m = re.search(r"app\.js\?v=(\d+)-\d+", s)
    if m:
        n = int(m.group(1)) + 1
        s = re.sub(r"app\.js\?v=\d+-\d+", f"app.js?v={n}-{OGGI}", s)
        fatto.append(f"app.js -> v{n}-{OGGI}")
        # il numero scritto dentro app.js deve coincidere (index.html lo confronta, 10/12/2026)
        a = open('app.js', encoding='utf-8').read()
        a2 = re.sub(r"const QM_APPJS_V='[\d-]+'", f"const QM_APPJS_V='{n}-{OGGI}'", a, count=1)
        if a2 != a:
            open('app.js', 'w', encoding='utf-8').write(a2)
    m = re.search(r"const V='(\d+)-\d+'", s)
    if m:
        n = int(m.group(1)) + 1
        s = re.sub(r"const V='\d+-\d+'", f"const V='{n}-{OGGI}'", s)
        fatto.append(f"ricarica pagina -> V={n}-{OGGI}")

if cambiato('style.css'):
    m = re.search(r"style\.css\?v=(\d+)", s)
    if m:
        n = int(m.group(1)) + 1
        s = re.sub(r"style\.css\?v=\d+", f"style.css?v={n}", s)
        fatto.append(f"style.css -> v{n}")
        # La Gestione Biancheria della Galleria usa lo stesso style.css (25/09/2026).
        gp = 'compass-ops.html'
        g = open(gp, encoding='utf-8').read()
        g2 = re.sub(r"style\.css\?v=\d+", f"style.css?v={n}", g)
        if g2 != g:
            open(gp, 'w', encoding='utf-8').write(g2)
            fatto.append(f"compass-ops.html: style.css -> v{n}")

if s != orig:
    open('index.html', 'w', encoding='utf-8').write(s)

# Le app standalone portano dentro di sé la propria versione (QM_APP_BUILD): all'avvio
# la confrontano con quella pubblicata e, se non coincide, si ricaricano. Senza questo
# aggiornamento automatico il numero resterebbe fermo e il controllo diventerebbe inutile:
# l'app crederebbe di essere aggiornata qualunque cosa succeda.
for app in ('housekeeper.html', 'housekeeper-boutique.html', 'housekeeper-galleria.html', 'breakfast.html', 'controllo-mattino.html',
            'inventory.html', 'dvr.html', 'registration-galleria.html',
            'compass-ops.html', 'richieste.html'):
    if not cambiato(app):
        continue
    t = open(app, encoding='utf-8').read()
    m = re.search(r"const QM_APP_BUILD='([\d-]+)\.(\d+)'", t)
    if not m:
        continue
    data, n = m.group(1), int(m.group(2))
    oggi_p = datetime.date.today().strftime('%Y-%m-%d')
    nuovo = f"{oggi_p}.{n + 1 if data == oggi_p else 1}"
    t = re.sub(r"const QM_APP_BUILD='[^']*'", f"const QM_APP_BUILD='{nuovo}'", t)
    # Compass OPS mostra nell'indirizzo un numero nel formato di Compass (33-20261125): cresce
    # di uno a ogni pubblicazione del file (25/11/2026).
    mv = re.search(r"const OPS_V='(\d+)-\d+'", t)
    if mv:
        nv = int(mv.group(1)) + 1
        t = re.sub(r"const OPS_V='\d+-\d+'", f"const OPS_V='{nv}-{OGGI}'", t)
        fatto.append(f"{app}: indirizzo -> v={nv}-{OGGI}")
    open(app, 'w', encoding='utf-8').write(t)
    fatto.append(f"{app} -> {nuovo}")

if fatto:
    for f in fatto:
        print('  aggiornato ' + f)
else:
    print('  nessun aggiornamento necessario: app.js e style.css non sono cambiati')
PY
