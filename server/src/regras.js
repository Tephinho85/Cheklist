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
