// Regras puras (sem banco) usadas pela API; ficam aqui para serem testadas isoladamente.

export const CRITICIDADES = ['BAIXA', 'MEDIA', 'ALTA', 'CRITICA'];

export function normalizarNomeSetor(nome) {
  return String(nome || '').trim().replace(/\s+/g, ' ').toLocaleUpperCase('pt-BR');
}

// Dias de prazo válidos: inteiro de 0 a 365. Vazio usa o padrão; inválido vira NaN.
export function diasDePrazo(valor, padrao) {
  if (valor === undefined || valor === null || valor === '') return padrao;
  const numero = Number(valor);
  return Number.isInteger(numero) && numero >= 0 && numero <= 365 ? numero : NaN;
}

// Data (AAAA-MM-DD) no fuso informado, somando dias corridos.
export function dataLocalMaisDias(data, dias, fusoHorario = 'America/Sao_Paulo') {
  const [ano, mes, dia] = new Intl.DateTimeFormat('en-CA', {
    timeZone: fusoHorario, year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(data).split('-').map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia + dias)).toISOString().slice(0, 10);
}

// Confere a assinatura do arquivo para não aceitar outro conteúdo com cabeçalho de imagem.
export function imagemValida(buffer, tipo) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false;
  if (tipo === 'image/jpeg') return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (tipo === 'image/png') {
    return buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  if (tipo === 'image/webp') return buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
  return false;
}

// Assinatura desenhada no app: data URL PNG de até 200 KB. Devolve o texto normalizado ou null.
export const TAMANHO_MAXIMO_ASSINATURA = 200 * 1024;
export function assinaturaValida(dataUrl) {
  const prefixo = 'data:image/png;base64,';
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith(prefixo)) return null;
  const base64 = dataUrl.slice(prefixo.length);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return null;
  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length > TAMANHO_MAXIMO_ASSINATURA || !imagemValida(buffer, 'image/png')) return null;
  return prefixo + base64;
}

const TEXTOS_NAO_CONFORME = new Set(['NÃO CONFORME', 'NAO CONFORME', 'NC']);

function chave(valor) {
  return valor === null || valor === undefined ? '' : String(valor).trim().toLocaleUpperCase('pt-BR');
}

// Converte "12,5" ou 12.5 em número; vazio ou texto inválido viram null.
export function paraNumero(valor) {
  if (valor === null || valor === undefined || String(valor).trim() === '') return null;
  const numero = Number(String(valor).trim().replace(',', '.'));
  return Number.isFinite(numero) ? numero : null;
}

function limite(valor) {
  return paraNumero(valor);
}

// Mesma regra do app (src/app/utils/conformidade.ts): diz se a resposta do item é não conforme.
export function respostaNaoConforme(item, valor) {
  if (!item) return false;
  if (item.tipoResposta === 'Numero') {
    const numero = paraNumero(valor);
    if (numero === null) return false;
    const minimo = limite(item.limiteMinimo);
    const maximo = limite(item.limiteMaximo);
    return (minimo !== null && numero < minimo) || (maximo !== null && numero > maximo);
  }
  if (item.tipoResposta !== 'Selecao' && item.tipoResposta !== 'Radio') return false;
  const resposta = chave(valor);
  if (!resposta) return false;
  if (!Array.isArray(item.opcoesNaoConformes)) return TEXTOS_NAO_CONFORME.has(resposta);
  return item.opcoesNaoConformes.some(opcao => chave(opcao) === resposta);
}

// Itens marcados como "bloqueia o equipamento" que foram respondidos como não conformes.
export function itensQueBloqueiam(itens, respostas) {
  const respostaPorItem = new Map(
    (Array.isArray(respostas) ? respostas : []).map(resposta => [String(resposta?.item), resposta?.resposta])
  );
  return (Array.isArray(itens) ? itens : []).filter(item =>
    item?.bloqueiaEquipamento === true && respostaNaoConforme(item, respostaPorItem.get(String(item.item)))
  );
}

// ---- Fase 5: manutenção preventiva e indicadores ----

const MS_POR_HORA = 60 * 60 * 1000;
const MS_POR_DIA = 24 * MS_POR_HORA;

// Soma dias a uma data 'AAAA-MM-DD' (sem fuso: é uma data de calendário).
export function somarDiasData(texto, dias) {
  const [ano, mes, dia] = String(texto).slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia + dias)).toISOString().slice(0, 10);
}

// Dias de 'de' até 'ate' (datas 'AAAA-MM-DD'); negativo se 'ate' já passou.
export function diasEntre(de, ate) {
  const inicio = Date.parse(`${String(de).slice(0, 10)}T00:00:00Z`);
  const fim = Date.parse(`${String(ate).slice(0, 10)}T00:00:00Z`);
  return Math.round((fim - inicio) / MS_POR_DIA);
}

// O plano abre OS quando faltam lead_days (ou menos) para o vencimento.
export function planoPrecisaDeOs(plano, hoje) {
  if (!plano?.active || !plano.next_due) return false;
  return diasEntre(hoje, plano.next_due) <= Number(plano.lead_days || 0);
}

// VENCIDO (passou da data), PROXIMO (dentro da antecedência) ou EM_DIA.
export function situacaoPlano(plano, hoje) {
  const dias = diasEntre(hoje, plano.next_due);
  if (dias < 0) return { situacao: 'VENCIDO', dias };
  if (dias <= Number(plano.lead_days || 0)) return { situacao: 'PROXIMO', dias };
  return { situacao: 'EM_DIA', dias };
}

function sobreposicao(inicioA, fimA, inicioB, fimB) {
  return Math.max(0, Math.min(fimA, fimB) - Math.max(inicioA, inicioB));
}

/**
 * Períodos em que o equipamento ficou bloqueado dentro de [inicio, fim), a partir dos eventos
 * BLOQUEIO/LIBERACAO (em qualquer ordem; os anteriores ao início definem a situação inicial).
 * Datas em milissegundos.
 */
export function intervalosBloqueio(eventos, inicio, fim) {
  const ordenados = [...(eventos || [])]
    .map(evento => ({ tipo: evento.event_type, quando: new Date(evento.created_at).getTime() }))
    .filter(evento => (evento.tipo === 'BLOQUEIO' || evento.tipo === 'LIBERACAO') && Number.isFinite(evento.quando))
    .sort((a, b) => a.quando - b.quando);
  const intervalos = [];
  let bloqueadoDesde = null;
  for (const evento of ordenados) {
    if (evento.quando >= fim) break;
    if (evento.tipo === 'BLOQUEIO' && bloqueadoDesde === null) bloqueadoDesde = evento.quando;
    if (evento.tipo === 'LIBERACAO' && bloqueadoDesde !== null) {
      if (evento.quando > inicio) intervalos.push({ inicio: Math.max(bloqueadoDesde, inicio), fim: evento.quando });
      bloqueadoDesde = null;
    }
  }
  if (bloqueadoDesde !== null) intervalos.push({ inicio: Math.max(bloqueadoDesde, inicio), fim });
  return intervalos.filter(intervalo => intervalo.fim > intervalo.inicio);
}

/**
 * Indicadores de um equipamento no período [inicio, fim) (milissegundos):
 * - falhas: OS corretivas (checklist ou avulsa) abertas no período;
 * - MTTR: média de horas entre abertura e conclusão das corretivas concluídas no período;
 * - disponibilidade: fração do período em que não esteve bloqueado;
 * - MTBF: horas disponíveis no período ÷ falhas (null sem falhas).
 */
export function indicadoresEquipamento({ inicio, fim, ordens, eventos }) {
  const horasPeriodo = Math.max(0, fim - inicio) / MS_POR_HORA;
  const corretivas = (ordens || []).filter(ordem => ordem.origin !== 'PREVENTIVA');
  const falhas = corretivas.filter(ordem => {
    const aberta = new Date(ordem.opened_at).getTime();
    return aberta >= inicio && aberta < fim;
  }).length;
  const reparos = corretivas
    .filter(ordem => ordem.status === 'CONCLUIDA' && ordem.completed_at)
    .map(ordem => ({
      aberta: new Date(ordem.opened_at).getTime(),
      concluida: new Date(ordem.completed_at).getTime()
    }))
    .filter(reparo => reparo.concluida >= inicio && reparo.concluida < fim && reparo.concluida >= reparo.aberta);
  const mttrHoras = reparos.length
    ? reparos.reduce((total, reparo) => total + (reparo.concluida - reparo.aberta), 0) / reparos.length / MS_POR_HORA
    : null;
  const horasParado = intervalosBloqueio(eventos, inicio, fim)
    .reduce((total, intervalo) => total + sobreposicao(intervalo.inicio, intervalo.fim, inicio, fim), 0) / MS_POR_HORA;
  const horasDisponiveis = Math.max(0, horasPeriodo - horasParado);
  return {
    falhas,
    reparosConcluidos: reparos.length,
    mttrHoras,
    mtbfHoras: falhas ? horasDisponiveis / falhas : null,
    horasParado,
    disponibilidade: horasPeriodo ? horasDisponiveis / horasPeriodo : null
  };
}

/**
 * Resumo das OS para o painel. Datas de prazo/conclusão comparadas no calendário local
 * (prazo 'AAAA-MM-DD'; conclusão já convertida para a data local em completed_date).
 */
export function resumoOrdens(ordens, inicio, fim, hoje) {
  const noPeriodo = data => {
    const quando = new Date(data).getTime();
    return quando >= inicio && quando < fim;
  };
  const abertas = ordens.filter(ordem => noPeriodo(ordem.opened_at));
  const concluidas = ordens.filter(ordem => ordem.status === 'CONCLUIDA' && ordem.completed_at && noPeriodo(ordem.completed_at));
  const concluidasComPrazo = concluidas.filter(ordem => ordem.correction_deadline);
  const noPrazo = concluidasComPrazo.filter(ordem => String(ordem.completed_date) <= String(ordem.correction_deadline));
  const emAberto = ordens.filter(ordem => ordem.status !== 'CONCLUIDA');
  const atrasadas = emAberto.filter(ordem => ordem.correction_deadline && String(ordem.correction_deadline) < hoje);
  const porCriticidade = {};
  for (const criticidade of [...CRITICIDADES, 'SEM']) porCriticidade[criticidade] = 0;
  for (const ordem of emAberto) porCriticidade[ordem.criticality || 'SEM']++;
  const preventivasPrevistas = ordens.filter(ordem => ordem.origin === 'PREVENTIVA' && ordem.correction_deadline &&
    String(ordem.correction_deadline) >= dataDoInstante(inicio) && String(ordem.correction_deadline) < dataDoInstante(fim) &&
    String(ordem.correction_deadline) <= hoje);
  const preventivasEmDia = preventivasPrevistas.filter(ordem => ordem.status === 'CONCLUIDA' &&
    String(ordem.completed_date) <= String(ordem.correction_deadline));
  return {
    abertas: abertas.length,
    abertasCorretivas: abertas.filter(ordem => ordem.origin !== 'PREVENTIVA').length,
    abertasPreventivas: abertas.filter(ordem => ordem.origin === 'PREVENTIVA').length,
    concluidas: concluidas.length,
    percentualNoPrazo: concluidasComPrazo.length ? noPrazo.length / concluidasComPrazo.length * 100 : null,
    emAberto: emAberto.length,
    atrasadas: atrasadas.length,
    porCriticidade,
    preventivasPrevistas: preventivasPrevistas.length,
    preventivasEmDia: preventivasEmDia.length,
    cumprimentoPreventivas: preventivasPrevistas.length ? preventivasEmDia.length / preventivasPrevistas.length * 100 : null
  };
}

function dataDoInstante(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}
