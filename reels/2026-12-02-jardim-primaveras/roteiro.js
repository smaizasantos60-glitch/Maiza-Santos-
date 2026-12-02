/* Janice Ribeiro · Entrega das 30 casas do Jardim Primaveras (RASCUNHO para aprovação) */
window.ROTEIRO = {
  tema: "lilas",
  fps: 30,
  narracao: "",
  trilha: "",
  cenas: [
    { tipo: "abertura", dur: 2.4, frase: "30 famílias ganharam a sua [casa]", impacto: "30." },
    { tipo: "card", dur: 3.6, titulo: "Jardim Primaveras", status: "entregue",
      etiquetas: ["HABITAÇÃO", "FAMÍLIA", "DIGNIDADE", "SER FAMÍLIA"],
      frase: "no Jardim Primaveras, o [sonho] virou _endereço_" },
    { tipo: "contador", dur: 3.0, rotulo: "CASAS ENTREGUES", de: 0, ate: 30, formato: "numero",
      barra: 100, legenda: "JARDIM PRIMAVERAS", frase: "trinta [famílias], trinta histórias _novas_" },
    { tipo: "checklist", dur: 3.4, titulo: "O QUE UMA CASA MUDA",
      itens: ["Segurança", "Endereço próprio", "Raízes no bairro", "Futuro para os filhos"],
      frase: "uma casa muda [tudo] dentro de uma família" },
    { tipo: "fluxo", dur: 3.4, passos: ["Cadastro", "Seleção", "Obra", "Entrega das chaves"],
      frase: "do cadastro à [entrega] das chaves" },
    { tipo: "branca", dur: 2.6, frase: "lar é onde a família _floresce_", impacto: "LAR." },
    { tipo: "assinatura", dur: 2.2, marca: "Janice", sub: "RIBEIRO", arquivo: "jardim_primaveras.mp4" }
  ]
};
