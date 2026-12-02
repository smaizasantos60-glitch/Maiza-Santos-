# Tipos de cena e campos

Todas as cenas aceitam `tipo`, `dur` (segundos) e `frase` (legenda palavra por palavra).
Na frase: `[palavra]` = marcação In/Out · `_palavra_` = serifa itálica.

| tipo | O que aparece | Campos extras |
|---|---|---|
| `abertura` | tela preta, a timeline acende, frase no centro e palavra gigante | `impacto` |
| `card` | card de vidro 3D com uma timeline sendo editada, playhead andando e etiquetas flutuando em volta | `titulo`, `status`, `etiquetas` (lista, até 6), `trilhas` (lista de listas com larguras em px), `impacto` |
| `checklist` | card com itens que ganham check no tempo da fala | `titulo`, `itens` (lista, até 5) |
| `contador` | número grande subindo ou descendo + barra | `rotulo`, `de`, `ate`, `formato` (`numero` ou `timecode`, em segundos), `sufixo`, `antes`, `barra` (0–100), `legenda` |
| `fluxo` | blocos numerados acendendo em sequência, ligados por linhas | `passos` (lista, até 5) |
| `branca` | **contraste**: fundo branco, frase preta e palavra gigante no degradê | `impacto`, `impactoTamanho` |
| `cta` | caixa de comentário com a palavra sendo digitada e a mensagem do direct chegando | `titulo`, `palavra`, `remetente`, `mensagem` |
| `assinatura` | barra de exportação enche e vira a logo | `marca` (texto, ex.: `seunome.ia`: a parte depois do último ponto fica no degradê), `sub`, ou `logo` (arquivo de imagem); `arquivo` |

## Exemplo completo

```js
window.ROTEIRO = {
  tema: "azul", fps: 30, narracao: "", trilha: "",
  cenas: [
    { tipo: "abertura", dur: 2.2, frase: "editar reel levava _horas_", impacto: "ACABOU." },
    { tipo: "card", dur: 3.6, titulo: "reel_cliente.prproj", etiquetas: ["CORTE","COR","LEGENDA","SFX"],
      frase: "a IA faz os [cortes] enquanto você _finaliza_" },
    { tipo: "checklist", dur: 3.4, titulo: "O QUE VEM NO KIT",
      itens: ["Skill de edição","2 temas prontos","Presets do Premiere","Cenas e prompts"],
      frase: "tudo [pronto] para usar hoje" },
    { tipo: "contador", dur: 3, de: 9000, ate: 600, formato: "timecode", antes: "antes: 02:30:00",
      barra: 86, legenda: "86% MAIS RÁPIDO", frase: "do bruto ao [pronto]" },
    { tipo: "fluxo", dur: 3.4, passos: ["Roteiro","Corte","Cor","Legenda","Export"],
      frase: "um fluxo só, do _roteiro_ ao export" },
    { tipo: "branca", dur: 2.6, frase: "você não precisa editar _mais_", impacto: "RÁPIDO." },
    { tipo: "cta", dur: 3.2, palavra: "EDITEI", frase: "que eu te mando o [kit]" },
    { tipo: "assinatura", dur: 2, marca: "seunome.ia", sub: "EDIÇÃO + IA" }
  ]
};
```

## Sincronizar com a narração
Dois campos opcionais em qualquer cena, em segundos **contados do início da cena**:
- `fala: [inicio, fim]`: quando a frase começa e termina na narração (a legenda entra palavra por palavra nesse intervalo).
- `impactoEm`: quando a palavra gigante aparece.
Para achar os tempos, meça as pausas da narração (`ffmpeg -i narracao.mp3 -af silencedetect=noise=-35dB:d=0.25 -f null -`) e corte as cenas dentro das pausas.

## Durações recomendadas
- `abertura` 1,8 a 2,5 s · `card` 3 a 4 s · `checklist` 3 a 4 s (0,6 s por item) · `contador` 2,5 a 3,5 s
- `fluxo` 3 a 4 s · `branca` 2 a 3 s · `cta` 3 a 3,5 s · `assinatura` 1,8 a 2,2 s
- Se a frase for longa, aumente o `dur`: cada palavra precisa de pelo menos 0,3 s.

## Efeitos sonoros automáticos
O motor marca um som em cada animação e o `render.mjs` coloca no quadro exato:
`whoosh` (troca de cena), `pop` (etiqueta e bloco), `clique` (marcação In/Out), `check` (item),
`impacto` (palavra gigante e logo), `tecla` (digitação), `ding` (direct), `riser` (antes da cena
branca), `glitch` (flash).
