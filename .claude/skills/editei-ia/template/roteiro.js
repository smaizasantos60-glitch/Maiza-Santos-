/* Roteiro do vídeo. É o único arquivo que muda de um vídeo para outro.
 * Na frase: [palavra] = marcação In/Out (destaque) · _palavra_ = serifa itálica.
 * Tipos de cena: abertura, card, checklist, contador, fluxo, branca, cta, assinatura.
 */
window.ROTEIRO = {
  tema: "azul",            // "azul" ou "laranja"
  fps: 30,
  narracao: "",            // ex.: "narracao.mp3" (opcional, entra no render)
  trilha: "",              // ex.: "trilha.mp3" (opcional, fica 15 dB abaixo e sai 1,5 s antes do fim)
  cenas: [
    { tipo: "abertura", dur: 2.2, frase: "editar um reel levava _horas_", impacto: "ACABOU." },
    { tipo: "card", dur: 3.6, titulo: "reel_cliente.prproj", status: "editando",
      etiquetas: ["CORTE", "COR", "LEGENDA", "SFX"],
      frase: "agora a IA faz os [cortes] enquanto você _finaliza_" },
    { tipo: "checklist", dur: 3.4, titulo: "O QUE VEM NO KIT",
      itens: ["Skill de edição", "2 temas prontos", "Presets do Premiere", "Cenas e prompts"],
      frase: "tudo [pronto] pra usar hoje" },
    { tipo: "contador", dur: 3.0, rotulo: "TEMPO DE EDIÇÃO", de: 9000, ate: 600, formato: "timecode",
      antes: "antes: 02:30:00", barra: 86, legenda: "86% MAIS RÁPIDO", frase: "do bruto ao [pronto] em _dez_ minutos" },
    { tipo: "fluxo", dur: 3.4, passos: ["Roteiro", "Corte", "Cor", "Legenda", "Export"],
      frase: "um fluxo só, do [roteiro] ao export" },
    { tipo: "branca", dur: 2.6, frase: "você não precisa editar _mais_", impacto: "RÁPIDO." },
    { tipo: "cta", dur: 3.2, titulo: "comenta", palavra: "EDITEI",
      remetente: "@raphasantos.ia", mensagem: "te mandei o link no direct",
      frase: "que eu te mando o [kit]" },
    { tipo: "assinatura", dur: 2.0, marca: "editei.ia", sub: "EDIÇÃO + IA", arquivo: "reel_final.mp4" }
    // troque marca/sub pelo seu nome, ou use logo: "minha-logo.png" (PNG com fundo preto ou transparente)
  ]
};
