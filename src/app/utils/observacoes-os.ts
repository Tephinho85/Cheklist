/** Linha com a data/hora em ISO que o acompanhamento da OS grava antes de cada observação. */
const LINHA_DATA_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?Z$/;

function doisDigitos(valor: number): string {
  return String(valor).padStart(2, '0');
}

function formatarDataCurta(data: Date): string {
  return `${doisDigitos(data.getDate())}/${doisDigitos(data.getMonth() + 1)}/${data.getFullYear()} ` +
    `${doisDigitos(data.getHours())}:${doisDigitos(data.getMinutes())}`;
}

/**
 * As observações das OS ficam gravadas como "2026-12-16T18:09:10.525Z\nNOME: TEXTO".
 * Para exibir e imprimir, troca a linha da data pela data local legível na mesma linha do texto:
 * "16/12/2026 15:09 · NOME: TEXTO". Textos sem esse formato (ex.: registros antigos) não mudam.
 */
export function formatarObservacoesOs(texto: string | null | undefined): string {
  const linhas = String(texto ?? '').split('\n');
  const resultado: string[] = [];
  for (let i = 0; i < linhas.length; i++) {
    const linha = linhas[i].trim();
    const data = LINHA_DATA_ISO.test(linha) ? new Date(linha) : null;
    if (data && !Number.isNaN(data.getTime())) {
      const proxima = linhas[i + 1];
      resultado.push(proxima !== undefined ? `${formatarDataCurta(data)} · ${proxima}` : formatarDataCurta(data));
      if (proxima !== undefined) i++;
    } else {
      resultado.push(linhas[i]);
    }
  }
  return resultado.join('\n');
}
