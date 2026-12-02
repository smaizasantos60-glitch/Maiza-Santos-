"""Coloca vídeos/fotos de apoio (B-roll) como camada sobre o corte: um cartão com cantos
arredondados, borda clara e sombra, que entra subindo e sai descendo.

Uso: python camadas.py <pasta_do_projeto> [--entrada corte.mp4] [--saida camadas.mp4]

camadas.json na pasta do projeto:
{
  "cartao": {"x": 90, "y": 800, "w": 900, "h": 600, "raio": 40},
  "itens": [
    {"arquivo": "broll/IMG_9237.MOV", "ini": 3.4, "fim": 5.6, "src": 1.0, "cy": 0.5, "frase": "esta casa é minha"}
  ]
}
ini/fim: tempo na sequência (o corte); src: onde começa no arquivo de apoio; cy: altura do recorte
(0 = topo, 1 = base). Foto (.jpg/.png) também funciona.
"""
import json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFilter

PASTA = sys.argv[1]
arg = lambda k, d: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
ENTRADA = os.path.join(PASTA, arg('--entrada', 'corte.mp4'))
SAIDA = os.path.join(PASTA, arg('--saida', 'camadas.mp4'))
C = json.load(open(os.path.join(PASTA, 'camadas.json')))
K = {'x': 90, 'y': 800, 'w': 900, 'h': 600, 'raio': 40, **C.get('cartao', {})}
X, Y, Wc, Hc, R = K['x'], K['y'], K['w'], K['h'], K['raio']
FPS = C.get('fps', 30)
ENTRA, SAI, SOBE = 0.35, 0.25, 70      # segundos de entrada/saída e quanto o cartão sobe (px)

# ---- peças do cartão: máscara arredondada, borda e sombra ----
tmp = os.path.join(PASTA, '.camadas'); os.makedirs(tmp, exist_ok=True)
m = Image.new('L', (Wc, Hc), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, Wc - 1, Hc - 1], R, fill=255)
m.save(os.path.join(tmp, 'mascara.png'))
b = Image.new('RGBA', (Wc, Hc), (0, 0, 0, 0))
ImageDraw.Draw(b).rounded_rectangle([1, 1, Wc - 2, Hc - 2], R, outline=(255, 255, 255, 215), width=5)
b.save(os.path.join(tmp, 'borda.png'))
PAD = 70
s = Image.new('RGBA', (Wc + 2 * PAD, Hc + 2 * PAD), (0, 0, 0, 0))
ImageDraw.Draw(s).rounded_rectangle([PAD, PAD + 18, PAD + Wc, PAD + Hc + 18], R, fill=(20, 8, 35, 150))
s.filter(ImageFilter.GaussianBlur(26)).save(os.path.join(tmp, 'sombra.png'))

ins = ['-i', ENTRADA,
       '-loop', '1', '-i', os.path.join(tmp, 'mascara.png'),
       '-loop', '1', '-i', os.path.join(tmp, 'borda.png'),
       '-loop', '1', '-i', os.path.join(tmp, 'sombra.png')]
f, base = [], '[0:v]'
f.append('[1:v]split=' + str(len(C['itens'])) + ''.join(f'[m{k}]' for k in range(len(C['itens']))))
f.append('[2:v]split=' + str(len(C['itens'])) + ''.join(f'[b{k}]' for k in range(len(C['itens']))))
f.append('[3:v]split=' + str(len(C['itens'])) + ''.join(f'[s{k}]' for k in range(len(C['itens']))))
for k, it in enumerate(C['itens']):
    d = round(it['fim'] - it['ini'], 3)
    arq = os.path.join(PASTA, it['arquivo'])
    foto = arq.lower().endswith(('.jpg', '.jpeg', '.png', '.webp'))
    ins += (['-loop', '1', '-t', str(d), '-i', arq] if foto else ['-ss', str(it.get('src', 0)), '-t', str(d), '-i', arq])
    n = 4 + k
    cy = it.get('cy', 0.5)
    t0 = it['ini']
    # leve aproximação dentro do cartão (Ken Burns) para a imagem nunca ficar parada
    zoom = it.get('zoom', 0.06)
    fade = (f"fade=t=in:st=0:d={ENTRA}:alpha=1,fade=t=out:st={max(d - SAI, 0)}:d={SAI}:alpha=1,"
            f"setpts=PTS-STARTPTS+{t0}/TB")
    f.append(f"[{n}:v]fps={FPS},scale={int(Wc * (1 + zoom)) + 2}:-2,"
             f"scale='{Wc}*(1+{zoom}*t/{d})':-1:eval=frame,"
             f"crop={Wc}:{Hc}:(iw-{Wc})/2:(ih-{Hc})*{cy},setsar=1,format=rgba[c{k}]")
    f.append(f"[m{k}]trim=duration={d},setpts=PTS-STARTPTS,format=gray,scale={Wc}:{Hc}[mm{k}]")
    f.append(f"[c{k}][mm{k}]alphamerge[ca{k}]")
    f.append(f"[b{k}]trim=duration={d},setpts=PTS-STARTPTS,format=rgba[bb{k}]")
    f.append(f"[ca{k}][bb{k}]overlay=0:0:format=auto,{fade}[card{k}]")
    f.append(f"[s{k}]trim=duration={d},format=rgba,{fade}[sh{k}]")
    # entrada: sobe {SOBE} px com desaceleração; saída: desce um pouco
    yexp = (f"{Y}+{SOBE}*pow(max(0,1-(t-{t0})/{ENTRA}),2)"
            f"+{SOBE * 0.6}*pow(max(0,(t-{t0 + d - SAI})/{SAI}),2)")
    en = f"between(t,{t0},{t0 + d})"
    f.append(f"{base}[sh{k}]overlay=x={X - PAD}:y='{yexp}-{PAD}':enable='{en}':eof_action=pass[v{k}a]")
    f.append(f"[v{k}a][card{k}]overlay=x={X}:y='{yexp}':enable='{en}':eof_action=pass[v{k}]")
    base = f'[v{k}]'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-threads', '4', *ins, '-filter_complex', ';'.join(f),
                '-map', base, '-map', '0:a', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18',
                '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-shortest', SAIDA], check=True)
print(f'{len(C["itens"])} camadas ->', SAIDA)
