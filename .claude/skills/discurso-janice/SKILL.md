---
name: discurso-janice
description: Edita vídeos de fala e discurso da Janice Ribeiro (primeira-dama de Lucas do Rio Verde, secretária de Assistência Social e Habitação) em eventos - entrega de casas, eventos de mulheres, eventos gerais. Transcreve, corta muletas, erros, recomeços, embargadas e pausas, escolhe os trechos mais fortes, deixa em 9:16 e queima legendas palavra por palavra em itálico branco (palavra-chave em moldura de seleção lilás), com câmera virtual, filtro de cor e efeitos sonoros. Use sempre que chegar um vídeo de fala ou discurso da Janice para editar.
---

# Discurso da Janice

Quem pede é a editora da Janice. Ela manda o bruto (celular ou câmera, vertical ou horizontal) e
quer de volta um reel pronto: **só o que é forte, sem tropeço, com legenda bonita e a identidade dela.**

Leia antes: `../editei-ia/referencias/perfil-janice.md` (linguagem e cores) e
`../fluxo-de-edicao/guias/etapa-cortes.md` (o ofício do corte). Scripts em `scripts/`.

## Pasta do vídeo
`discursos/AAAA-MM-DD-assunto/`, na raiz do repositório. O bruto **não** vai para o git
(`*.mp4` e `*.mov` estão no .gitignore): fica na pasta só durante a edição.
O vídeo chega por upload no chat (`/root/.claude/uploads/...`) ou por link do Google Drive
(baixe com o conector Google Drive, `download_file_content`).

## 1. Transcrever
```bash
python3 -I scripts/transcrever.py <bruto.mp4> discursos/<pasta> [--modelo medium]
```
`small` é rápido e bom para testar; para entregar use `medium` (melhor em nomes e no "é"/"hã").
Gera `palavras.json` (cada palavra com índice e tempo) e `frases.txt` (uma frase por linha:
`id | início-fim | pausa antes | wN-wM | marcas | texto`). Marcas: `muleta`, `repete`,
`recomeco@a-b` (palavras repetidas em sequência), `longa` (palavra > 0,8 s, costuma esconder
uma embargada ou um recomeço).

## 2. Decidir o corte (o seu trabalho)
Leia o `frases.txt` inteiro. Quando precisar ver os índices de um trecho:
`python3 -c "import json;P=json.load(open('<pasta>/palavras.json'));print(' '.join(f\"{p['i']}:{p['w']}\" for p in P[A:B]))"`

**O que sai**
- Muletas ("é...", "hã", "né", "então" solto), recomeços ("a gente vai, a gente vai fazer": fica o último take limpo), frases abandonadas, a embargada (pausa longa no meio da frase, palavra `longa`, frase que recomeça).
- Protocolo longo: lista de autoridades, "boa noite a todos", agradecimentos nominais extensos (a não ser que a editora peça).
- Trechos fracos ou repetidos. O reel tem uma **linha de raciocínio**: abertura forte → o fato (o que foi entregue, quantas famílias, qual ação) → o significado (dignidade, família, mulheres) → o fecho emocional (Deus, agradecimento curto).

**O que fica**
- Frases com número concreto, emoção, nome do bairro ou do programa, falas sobre família, mulheres, filhos, Deus, dignidade.
- **Alvo: 40 a 90 s.** Se o bruto tiver muito conteúdo bom, sugira dois reels.
- Ordem: a gravada. Reordenar só se uma frase muito forte funcionar como gancho no início; diga isso no resumo.
- Nunca corte no meio de uma ideia de um jeito que mude o sentido do que ela disse.

**Escreva `discursos/<pasta>/cortes.json`:**
```json
{
  "fonte": "discursos/<pasta>/bruto.mp4",
  "trechos": [ {"de": 4, "ate": 13}, {"de": 18, "ate": 27, "zoom": 1.12} ],
  "sem_legenda": [],
  "correcoes": {"30": "Isso", "66": "Jardim"},
  "destaques": {"io": [24, 38], "serif": [43]},
  "legendas": ["Hoje é um dia", "muito especial", "..."],
  "enquadramento": {"x": 0.5, "y": 0.35},
  "legenda_y": 1450
}
```
- `trechos`: índices de palavra (inclusive), na ordem. Para tirar uma palavra do meio (o segundo "recebendo"), quebre em dois trechos. O script acha as bordas pela energia do áudio, põe folga e junta trechos colados; `"separar": true` num trecho impede essa junção (use para tirar uma hesitação entre duas palavras seguidas).
- `zoom` (opcional): força o zoom-base de um trecho. Sem ele, a câmera alterna 1.00 / 1.10 a cada corte sozinha.
- `camera` (opcional): `{"empurrao": 0.035, "alterna": 1.10, "soco": 0.07, "tremor": 4, "altura": 0.42, "ligada": true}`.
- `cor`: `false` desliga o filtro de cor. `sons`: `{"cortes": true, "destaques": true}`.
- `correcoes`: o que a transcrição errou (nomes, "Deus", "Lucas do Rio Verde", números). A legenda mostra o que ela falou, com a grafia certa.
- `destaques.io`: **uma** palavra-chave por frase (itálico dentro da moldura de seleção lilás). `serif`: no máximo uma palavra de emoção por frase (itálico rosa). Ao todo, cerca de 1 destaque a cada 2 ou 3 legendas, não mais.
- `nome` (opcional, só se pedirem): `{"titulo": "Janice Ribeiro", "sub": "..."}` mostra a placa com o nome no começo.
- `enquadramento.x`: em vídeo horizontal, onde ela está (0 = esquerda, 0,5 = centro, 1 = direita). Confira com um quadro: `ffmpeg -ss 5 -i bruto.mp4 -frames:v 1 q.jpg`.
- `legendas` (opcional, mas faça na entrega): rode primeiro sem, leia `legendas.txt`, e reescreva à mão as quebras ruins. Regras: até 3 palavras e cerca de 22 caracteres por linha; não terminar em palavra fraca ("de", "que", "para", "a"); não deixar palavra sozinha com menos de 0,3 s. O texto precisa bater com a fala (o script confere).

## 3. Montar
```bash
python3 -I scripts/montar.py discursos/<pasta> --rapido   # prévia 540x960, para conferir corte e legendas
python3 -I scripts/montar.py discursos/<pasta>            # final 1080x1920, -14 LUFS -> final.mp4
python3 -I scripts/montar.py discursos/<pasta> --so-corte # só o corte limpo (sem câmera, cor, sons, legenda)
python3 -I scripts/camadas.py discursos/<pasta>            # camadas de B-roll sobre o corte -> camadas.mp4
```
Saem: `corte.mp4` (só o corte), `legendas.txt` (para revisar), `final.mp4`.

## 3b. Camadas de apoio (B-roll), quando a editora mandar vídeos ou fotos do evento
1. Faça uma folha de prévias de cada arquivo (`ffmpeg -i X -vf "fps=6/<dur>,scale=150:-1,tile=6x1" -frames:v 1 X.jpg`) e **confira o nome de cada uma isoladamente** antes de mapear: já troquei duas cenas por ler a folha empilhada na ordem errada.
2. Para cada frase forte, escolha a cena que **mostra o que ela está dizendo** (chave na frase das chaves, crianças em "crianças", papel picado em "felicidade", casa em "bairro novo", autoridades em "parceria"). Entre 2 e 4 s cada, sem cobrir o gancho inteiro.
3. Escreva `camadas.json` (formato no topo de `scripts/camadas.py`) e rode `python3 -I scripts/camadas.py discursos/<pasta>`: sai `camadas.mp4`. **Padrão: tela cheia** — a cena cobre a Janice inteira enquanto a voz dela continua (é o B-roll que a editora pediu: "camada" = vídeo por cima, cobrindo tudo, não um cartão pequeno). Fusão de 0,12 s na entrada e na saída e leve aproximação dentro da cena. `"modo": "cartao"` existe, mas a editora não quer.

## 4. Conferir antes de entregar
Extraia quadros (`ffmpeg -ss <s> -i final.mp4 -frames:v 1 q.jpg`) do início, de cada zoom e do fim, e olhe:
- [ ] Legenda não cobre o rosto (se cobrir, mude `legenda_y`; o padrão 1450 deixa a faixa de baixo livre para o logo da Janice) e não passa das bordas.
- [ ] Os zooms não cortam a cabeça.
- [ ] Nenhum corte no meio de palavra (ouça os pontos de corte com `ffmpeg -ss <s-1> -t 2`; se a transcrição estiver ruim no trecho, avise).

## 5. Entregar
Mande o `final.mp4` com `SendUserFile` e um resumo curto:
- duração do bruto → duração do reel;
- o que saiu (ex.: "tirei a lista de autoridades, 6 muletas, 2 recomeços e a embargada em 2:14");
- o que ficou em dúvida (um trecho bom que ficou de fora, uma palavra que a transcrição não entendeu);
- uma linha do que dá para ajustar (tirar/voltar um trecho, outra palavra em destaque, legenda mais alta).

Ajustes pedidos depois: mude o `cortes.json` e rode o `montar.py` de novo. O que valer para todos os vídeos dela (tamanho da legenda, posição, o que sempre cortar) vai para a seção **Aprendizados** abaixo.

## Requisitos
Python 3 com `faster-whisper` (`pip install faster-whisper`), Node 18+ com `playwright`
(`npm i playwright && npx playwright install chromium`, na pasta `scripts/` ou global), `ffmpeg` no PATH.
No primeiro uso o Whisper baixa o modelo da Hugging Face.

## Aprendizados
- **ATENÇÃO (02/12): o estilo atual NÃO está aprovado.** A editora não gostou do resultado do vídeo da entrega de casas (itálico + moldura + câmera + cor + sons) e não quer isso como padrão. Ela vai mandar um vídeo editado por ela como referência. Até lá, antes de editar um vídeo novo, pergunte qual estilo usar; as notas abaixo são histórico do que foi tentado, não regras.
- Legenda: **tudo em Instrument Serif Italic branco** (pedido de 02/12: "a itálica ficou muito bonita"), sombra bem leve, sem caixa; palavras aparecem quando ditas. Palavra-chave (`io`) dentro da **moldura de seleção** lilás com alças nos cantos (da referência); emoção (`serif`) em rosa #E4559F.
- **Sempre** com câmera, cor e sons (a editora reclamou quando faltaram): zoom lento em cada trecho, zoom alternado a cada corte, soco de zoom + clique em cada palavra-chave, tremor leve de mão; cor quente com sombras lilás, vinheta e grão leve; whoosh nos cortes, pop nas palavras rosas.
- **Tropeços escondidos:** o Whisper "limpa" a fala (ex.: "muitas, muitas alegrias, né, muito sucesso" saiu como "muitas alegrias, muito sucesso"). Antes de decidir o corte, retranscreva com o prompt de muletas cada trecho com palavra `longa` ou pausa estranha e corrija o `palavras.json` (inserindo as palavras com os tempos certos).
- **Sem placa de nome** por padrão (`nome` fica fora do cortes.json). Só coloque se a editora pedir.
- Legenda em `legenda_y` 1450: abaixo do meio do quadro, deixando a faixa de baixo (de ~1600 a 1920) livre para o logo da Janice, que a editora coloca depois.
- Em fala curta e limpa (menos de 1 min), quase tudo fica: o trabalho é tirar as pausas escondidas dentro das palavras e as muletas soltas, não reescrever o discurso.
- A cada corte, alterne o zoom (1.0 / 1.12) para disfarçar o pulo de imagem.
- Bruto em 4K do iPhone (HEVC, .MOV): baixe do Drive pelo link direto (`drive.usercontent.google.com/download?id=<ID>&export=download&confirm=t`), porque o conector só baixa até 10 MB.
