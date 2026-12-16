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
