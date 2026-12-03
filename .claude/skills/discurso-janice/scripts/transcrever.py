"""Transcreve o bruto com o tempo de cada palavra e prepara a leitura por frase.

Uso: python transcrever.py <video> <pasta_do_projeto> [--modelo small|medium|large-v3]

Gera na pasta:
  palavras.json  [{i, w, s, e}]  (tempo no arquivo de origem, em segundos)
  frases.txt     uma frase por linha: id | inicio-fim | pausa antes | marcas | texto
                 com os índices das palavras, para o Claude escolher o que fica.
"""
import json, re, subprocess, sys, os, unicodedata
os.environ.setdefault('HF_HUB_DISABLE_XET', '1')   # o download via Xet costuma ser bloqueado por proxy

if len(sys.argv) < 3:
    sys.exit(__doc__)
VIDEO, PASTA = sys.argv[1], sys.argv[2]
MODELO = sys.argv[sys.argv.index('--modelo') + 1] if '--modelo' in sys.argv else 'small'
os.makedirs(PASTA, exist_ok=True)

wav = os.path.join(PASTA, 'audio16k.wav')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', VIDEO, '-vn', '-ac', '1', '-ar', '16000', wav], check=True)

from faster_whisper import WhisperModel
import wave, numpy as np
with wave.open(wav) as wf:
    audio = np.frombuffer(wf.readframes(wf.getnframes()), np.int16).astype(np.float32) / 32768.0
modelo = WhisperModel(MODELO, device='auto', compute_type='int8')
# o prompt com muletas faz o Whisper escrever os "é", "hã", "né" em vez de engolir
segs, info = modelo.transcribe(
    audio, language='pt', word_timestamps=True, vad_filter=False, beam_size=5,
    condition_on_previous_text=False,
    initial_prompt='Hã, é, ééé, hum, né... Então, é, a gente, a gente vai, vai falar. Boa noite a todos!')

palavras = []
for sg in segs:
    for w in sg.words or []:
        t = w.word.strip()
        if t:
            palavras.append({'i': len(palavras), 'w': t, 's': round(w.start, 3), 'e': round(w.end, 3)})

def norm(t):
    t = unicodedata.normalize('NFD', t.lower())
    return re.sub(r'[^a-z0-9]', '', ''.join(c for c in t if unicodedata.category(c) != 'Mn'))

MULETAS = {'e', 'ee', 'eee', 'eeee', 'ha', 'haa', 'hum', 'hm', 'ahn', 'an', 'ne', 'tipo', 'entao', 'ai', 'ah', 'eh', 'uh', 'humm'}
for k, p in enumerate(palavras):
    n = norm(p['w'])
    m = []
    if n in MULETAS and n not in ('e', 'entao', 'ai'):
        m.append('muleta')
    elif n in ('e', 'eh') and (p['e'] - p['s'] > 0.45 or '...' in p['w']):
        m.append('muleta')
    if p['e'] - p['s'] > 0.8:
        m.append('longa')
    if k > 0 and norm(palavras[k - 1]['w']) == n and n:
        m.append('repete')
    p['m'] = m

# frases: quebra em pontuação final ou pausa > 0.6 s
frases, atual = [], []
for k, p in enumerate(palavras):
    atual.append(p)
    pausa_dep = (palavras[k + 1]['s'] - p['e']) if k + 1 < len(palavras) else 9
    if re.search(r'[.!?…]$', p['w']) or pausa_dep > 0.6:
        frases.append(atual); atual = []
if atual:
    frases.append(atual)

linhas = []
for j, f in enumerate(frases):
    ant = frases[j - 1][-1]['e'] if j else 0.0
    marcas = sorted({m for p in f for m in p['m']})
    # repetição de 2 a 4 palavras seguidas dentro da frase (recomeço)
    ns = [norm(p['w']) for p in f]
    for n in (4, 3, 2):
        for a in range(len(ns) - 2 * n + 1):
            if ns[a:a + n] == ns[a + n:a + 2 * n]:
                marcas.append(f'recomeco@{f[a]["i"]}-{f[a + n - 1]["i"]}')
    texto = ' '.join(f"{p['w']}" for p in f)
    linhas.append(f"F{j:03d} | {f[0]['s']:7.2f}-{f[-1]['e']:7.2f} | pausa {f[0]['s'] - ant:4.1f} | "
                  f"w{f[0]['i']}-w{f[-1]['i']} | {','.join(marcas) or '-'} | {texto}")

json.dump(palavras, open(os.path.join(PASTA, 'palavras.json'), 'w'), ensure_ascii=False, indent=0)
open(os.path.join(PASTA, 'frases.txt'), 'w').write('\n'.join(linhas) + '\n')
dur = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', VIDEO]))
print(f'{len(palavras)} palavras, {len(frases)} frases, bruto de {dur:.1f} s · modelo {MODELO}')
print('Leia:', os.path.join(PASTA, 'frases.txt'))
