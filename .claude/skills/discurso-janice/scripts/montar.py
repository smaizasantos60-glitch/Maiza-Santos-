"""Monta o discurso editado a partir do cortes.json.

Uso: python montar.py <pasta_do_projeto> [--rapido]

Lê   cortes.json (escrito pelo Claude), palavras.json e audio16k.wav (do transcrever.py).
Gera corte.mp4 (vertical 1080x1920, áudio a -14 LUFS), legendas.json (no tempo do corte)
e chama legendas.cjs para queimar as legendas e o nome -> final.mp4.
"""
import json, os, subprocess, sys, re, wave
import numpy as np

PASTA = sys.argv[1]
RAPIDO = '--rapido' in sys.argv
AQUI = os.path.dirname(os.path.abspath(__file__))
C = json.load(open(os.path.join(PASTA, 'cortes.json')))
P = json.load(open(os.path.join(PASTA, 'palavras.json')))
FONTE = C['fonte']
FPS = C.get('fps', 30)
W, H = (540, 960) if RAPIDO else (1080, 1920)

# ---------- energia do áudio (janelas de 10 ms) para ajustar as bordas ----------
with wave.open(os.path.join(PASTA, 'audio16k.wav')) as wf:
    a = np.frombuffer(wf.readframes(wf.getnframes()), np.int16).astype(np.float32) / 32768
win = 160
rms = np.sqrt(np.mean(a[:len(a) // win * win].reshape(-1, win) ** 2, axis=1))
limiar = max(np.percentile(rms, 20) * 3, 0.004)
def fala(t):
    k = int(t * 100)
    return 0 <= k < len(rms) and rms[k] > limiar

def bordas(i0, i1):
    """início/fim do trecho w[i0]..w[i1], estendido pela energia, sem invadir a palavra vizinha."""
    ini, fim = P[i0]['s'], P[i1]['e']
    lim_ini = P[i0 - 1]['e'] + 0.03 if i0 > 0 else 0
    lim_fim = P[i1 + 1]['s'] - 0.03 if i1 + 1 < len(P) else len(rms) / 100
    # a palavra de borda às vezes carrega uma pausa (o Whisper estica o tempo dela): aperta para dentro
    t = ini
    while t < min(P[i0]['e'] - 0.12, ini + 0.6) and not fala(t):
        t += 0.01
    ini = t
    t = fim
    while t > max(P[i1]['s'] + 0.12, fim - 0.8) and not fala(t - 0.01):
        t -= 0.01
    fim = t
    # e estende para fora enquanto ainda há voz (sílaba que a transcrição cortou)
    t = ini
    while t - 0.01 > max(lim_ini, ini - 0.25) and fala(t - 0.01):
        t -= 0.01
    ini = max(lim_ini, t - 0.06)                  # folga de entrada
    t = fim
    while t + 0.01 < min(lim_fim, fim + 0.35) and fala(t + 0.01):
        t += 0.01
    fim = min(lim_fim, t + 0.15)                  # folga de saída (não comer sílaba)
    return round(ini, 3), round(fim, 3)

# ---------- trechos ----------
trechos = []
for tr in C['trechos']:
    de, ate = tr['de'], tr['ate']
    ini, fim = bordas(de, ate)
    trechos.append({'de': de, 'ate': ate, 'ini': ini, 'fim': fim, 'zoom': tr.get('zoom', 1.0)})
# junta trechos colados na origem (mesmo zoom), para não criar corte à toa
junt = []
for tr in trechos:
    if junt and tr['de'] == junt[-1]['ate'] + 1 and tr['zoom'] == junt[-1]['zoom']:
        junt[-1].update(ate=tr['ate'], fim=tr['fim'])
    else:
        junt.append(dict(tr))
trechos = junt

# ---------- vídeo + áudio ----------
pr = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
                                         'stream=width,height:stream_side_data=rotation', '-of', 'json', FONTE]))
fx = C.get('enquadramento', {}).get('x', 0.5)
fy = C.get('enquadramento', {}).get('y', 0.35)
filtros, cat, entradas = [], '', []
for k, tr in enumerate(trechos):
    # cada trecho é uma entrada própria (-ss/-t): o ffmpeg não precisa guardar quadros do bruto inteiro
    entradas += ['-ss', str(tr['ini']), '-t', str(round(tr['fim'] - tr['ini'], 3)), '-i', FONTE]
    z = tr['zoom']
    sw, sh = int(W * z) // 2 * 2, int(H * z) // 2 * 2
    filtros.append(
        f"[{k}:v]setpts=PTS-STARTPTS,fps={FPS},"
        f"scale={sw}:{sh}:force_original_aspect_ratio=increase,"
        f"crop={W}:{H}:(iw-{W})*{fx}:(ih-{H})*{fy},setsar=1[v{k}]")
    d = tr['fim'] - tr['ini']
    filtros.append(f"[{k}:a]asetpts=PTS-STARTPTS,"
                   f"afade=t=in:d=0.015,afade=t=out:st={max(d - 0.02, 0)}:d=0.02[a{k}]")
    cat += f'[v{k}][a{k}]'
filtros.append(f'{cat}concat=n={len(trechos)}:v=1:a=1[vc][ac]')
filtros.append('[ac]loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[ao]')
corte = os.path.join(PASTA, 'corte.mp4')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-threads', '4', *entradas, '-filter_complex', ';'.join(filtros),
                '-map', '[vc]', '-map', '[ao]', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26' if RAPIDO else '17',
                '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', corte], check=True)

# ---------- legendas no tempo do corte ----------
corr = {int(k): v for k, v in C.get('correcoes', {}).items()}
io = set(C.get('destaques', {}).get('io', []))
serif = set(C.get('destaques', {}).get('serif', []))
tirar = set(C.get('sem_legenda', []))
FRACAS = {'de', 'da', 'do', 'das', 'dos', 'que', 'para', 'pra', 'o', 'a', 'os', 'as', 'e', 'em', 'no', 'na', 'nos',
          'nas', 'um', 'uma', 'com', 'por', 'se', 'eu', 'é', 'à', 'ao', 'mais', 'muito', 'nossa', 'nosso', 'cada'}
MAX_P, MAX_C = C.get('legenda_palavras', 3), C.get('legenda_caracteres', 22)

blocos, seq0 = [], 0.0
for tr in trechos:
    ws = []
    for i in range(tr['de'], tr['ate'] + 1):
        if i in tirar:
            continue
        txt = corr.get(i, P[i]['w'])
        txt = re.sub(r'[.,;:…]+$', '', txt).strip()
        if not txt:
            continue
        ws.append({'i': i, 't': txt, 's': round(seq0 + P[i]['s'] - tr['ini'], 3), 'e': round(seq0 + P[i]['e'] - tr['ini'], 3),
                   'io': i in io, 'serif': i in serif, 'quebra': bool(re.search(r'[.,;:!?…]$', P[i]['w']))})
    # quebra em blocos de até MAX_P palavras / MAX_C caracteres, sem atravessar o corte
    chars = lambda b: len(' '.join(x['t'] for x in b))
    atual = []
    for w in ws:
        if atual and (len(atual) + 1 > MAX_P or chars(atual + [w]) > MAX_C or w['s'] - atual[-1]['e'] > 0.35):
            # não termina em palavra fraca: ela desce para o próximo bloco
            leva = []
            while len(atual) > 2 and atual[-1]['t'].lower() in FRACAS:
                leva.insert(0, atual.pop())
            blocos.append(atual)
            atual = leva
            if atual and (len(atual) + 1 > MAX_P or chars(atual + [w]) > MAX_C):
                blocos.append(atual); atual = []
        atual.append(w)
        if w['quebra']:
            blocos.append(atual); atual = []
    if atual:
        blocos.append(atual)
    seq0 += tr['fim'] - tr['ini']
DUR = round(seq0, 3)

# tempos de cada bloco: entra na 1a palavra, fica até o próximo (no máx. 0,5 s depois da última)
blocos = [b for b in blocos if b]
blocos.sort(key=lambda b: b[0]['s'])
# quebras revisadas à mão: "legendas": ["Hoje é um dia", "muito especial", ...] (uma por linha, na ordem)
if C.get('legendas'):
    fila = [w for b in blocos for w in b]
    simples = lambda x: re.sub(r'\W', '', x.lower())
    novos = []
    for linha in C['legendas']:
        alvo, b = simples(linha), []
        while fila and len(simples(''.join(w['t'] for w in b))) < len(alvo):
            b.append(fila.pop(0))
        if simples(''.join(w['t'] for w in b)) != alvo:
            sys.exit(f'legenda manual não bate com a fala: "{linha}" x "{" ".join(w["t"] for w in b)}"')
        novos.append(b)
    if fila:
        sys.exit('sobraram palavras sem legenda manual: ' + ' '.join(w['t'] for w in fila))
    blocos = novos
leg = []
for k, b in enumerate(blocos):
    ini = b[0]['s']
    prox = blocos[k + 1][0]['s'] if k + 1 < len(blocos) else DUR
    fim = min(prox, b[-1]['e'] + 0.5)
    leg.append({'ini': ini, 'fim': round(fim, 3), 'palavras': [{x: w[x] for x in ('t', 's', 'e', 'io', 'serif')} for w in b]})
# sem relâmpago: bloco < 0,3 s junta com o anterior se couber
limpo = []
for l in leg:
    ant = limpo[-1] if limpo else None
    junto = ant and ant['palavras'] + l['palavras']
    if ant and l['fim'] - l['ini'] < 0.3 and abs(ant['fim'] - l['ini']) < 0.05 \
            and len(junto) <= MAX_P + 1 and len(' '.join(w['t'] for w in junto)) <= MAX_C:
        ant['palavras'] = junto; ant['fim'] = l['fim']
    else:
        limpo.append(l)
# última passada: bloco que termina em palavra fraca passa essa palavra para o seguinte (se colado)
for a, b in zip(limpo, limpo[1:]):
    while len(a['palavras']) > 1 and a['palavras'][-1]['t'].lower() in FRACAS and abs(a['fim'] - b['ini']) < 0.05 \
            and len(b['palavras']) < MAX_P + 1:
        w = a['palavras'].pop(); b['palavras'].insert(0, w); b['ini'] = w['s']; a['fim'] = w['s']

nome = C.get('nome', {'titulo': 'Janice Ribeiro', 'sub': 'Primeira-dama de Lucas do Rio Verde'})
saida = {'dur': DUR, 'fps': FPS, 'legenda_y': C.get('legenda_y', 1450), 'nome_y': C.get('nome_y', 1080), 'nome': nome, 'legendas': limpo}
json.dump(saida, open(os.path.join(PASTA, 'legendas.json'), 'w'), ensure_ascii=False, indent=1)
open(os.path.join(PASTA, 'legendas.txt'), 'w').write('\n'.join(
    f"{l['ini']:6.2f} {l['fim'] - l['ini']:4.2f}s {len(' '.join(w['t'] for w in l['palavras'])):2d}c | "
    + ' '.join(('[' + w['t'] + ']') if w['io'] else ('_' + w['t'] + '_') if w['serif'] else w['t'] for w in l['palavras'])
    for l in limpo) + '\n')

bruto = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', FONTE]))
print(f'corte: {len(trechos)} trechos · bruto {bruto:.1f} s -> {DUR:.1f} s · {len(limpo)} legendas')

final = os.path.join(PASTA, C.get('saida', 'final.mp4'))
subprocess.run(['node', os.path.join(AQUI, 'legendas.cjs'), os.path.join(PASTA, 'legendas.json'), corte, final]
               + (['--rapido'] if RAPIDO else []), check=True)
