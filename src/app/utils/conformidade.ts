import { ItemChecklist } from '../models/checklist.model';
import { normalizarTextoMaiusculo } from './text-normalization';

export type Classificacao = 'CONFORME' | 'NAO_CONFORME' | 'NAO_SE_APLICA';

const TEXTOS_NAO_CONFORME = new Set(['NÃO CONFORME', 'NAO CONFORME', 'NC']);
const TEXTOS_NAO_SE_APLICA = new Set(['N/A', 'NA', 'NÃO SE APLICA', 'NAO SE APLICA', 'N.A.']);

function chave(valor: unknown): string {
  return normalizarTextoMaiusculo(valor === null || valor === undefined ? '' : String(valor));
}

/**
 * Opções que indicam não conformidade quando o item ainda não tem essa marcação
 * (checklists antigos): "Não Conforme" e "NC", como o app sempre considerou.
 */
export function opcoesNaoConformesPadrao(opcoes: string[] | null | undefined): string[] {
  return (opcoes || []).filter(opcao => TEXTOS_NAO_CONFORME.has(chave(opcao)));
}

export function opcaoNaoSeAplica(opcao: unknown): boolean {
  return TEXTOS_NAO_SE_APLICA.has(chave(opcao));
}

/** Converte "12,5" ou 12.5 em número; vazio ou texto inválido viram null. */
export function paraNumero(valor: unknown): number | null {
  if (valor === null || valor === undefined || String(valor).trim() === '') return null;
  const numero = Number(String(valor).trim().replace(',', '.'));
  return Number.isFinite(numero) ? numero : null;
}

/** Item numérico com mínimo e/ou máximo definidos. */
export function possuiLimites(item: ItemChecklist | null | undefined): boolean {
  return !!item && item.tipoResposta === 'Numero' &&
    (paraNumero(item.limiteMinimo) !== null || paraNumero(item.limiteMaximo) !== null);
}

/** Texto da faixa aceitável (ex.: "28 a 35 PSI", "mínimo 10 %"). */
export function descreverFaixa(item: ItemChecklist): string {
  const minimo = paraNumero(item.limiteMinimo);
  const maximo = paraNumero(item.limiteMaximo);
  const unidade = item.unidade ? ` ${item.unidade}` : '';
  if (minimo !== null && maximo !== null) return `${minimo} a ${maximo}${unidade}`;
  if (minimo !== null) return `mínimo ${minimo}${unidade}`;
  if (maximo !== null) return `máximo ${maximo}${unidade}`;
  return '';
}

function foraDaFaixa(item: ItemChecklist, valor: unknown): boolean {
  const numero = paraNumero(valor);
  if (numero === null) return false;
  const minimo = paraNumero(item.limiteMinimo);
  const maximo = paraNumero(item.limiteMaximo);
  return (minimo !== null && numero < minimo) || (maximo !== null && numero > maximo);
}

/**
 * Diz se a resposta dada ao item deve gerar OS (não conformidade).
 * A mesma regra existe no servidor (server/src/regras.js), que decide o bloqueio de equipamentos.
 */
export function respostaNaoConforme(item: ItemChecklist | null | undefined, valor: unknown): boolean {
  if (!item) return false;
  if (item.tipoResposta === 'Numero') return foraDaFaixa(item, valor);
  const resposta = chave(valor);
  if (!resposta) return false;
  if (item.tipoResposta !== 'Selecao' && item.tipoResposta !== 'Radio') return false;

  // Checklists antigos (sem a marcação por opção) seguem a regra de sempre.
  if (!Array.isArray(item.opcoesNaoConformes)) return TEXTOS_NAO_CONFORME.has(resposta);
  return item.opcoesNaoConformes.some(opcao => chave(opcao) === resposta);
}

/**
 * Classifica a resposta para as colunas C / NC / NA do relatório.
 * Números com faixa definida são OK ou NC; números sem faixa e textos livres não têm classificação.
 */
export function classificarResposta(item: ItemChecklist, valor: unknown): Classificacao | null {
  if (!chave(valor)) return null;
  if (possuiLimites(item)) {
    if (paraNumero(valor) === null) return null;
    return foraDaFaixa(item, valor) ? 'NAO_CONFORME' : 'CONFORME';
  }
  if (item.tipoResposta !== 'Selecao' && item.tipoResposta !== 'Radio') return null;
  if (respostaNaoConforme(item, valor)) return 'NAO_CONFORME';
  if (opcaoNaoSeAplica(valor)) return 'NAO_SE_APLICA';
  return 'CONFORME';
}
