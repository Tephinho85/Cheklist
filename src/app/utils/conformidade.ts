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

/** Diz se a resposta dada ao item deve gerar OS (não conformidade). */
export function respostaNaoConforme(item: ItemChecklist | null | undefined, valor: unknown): boolean {
  const resposta = chave(valor);
  if (!resposta || !item) return false;
  if (item.tipoResposta !== 'Selecao' && item.tipoResposta !== 'Radio') return false;

  // Checklists antigos (sem a marcação por opção) seguem a regra de sempre.
  if (!Array.isArray(item.opcoesNaoConformes)) return TEXTOS_NAO_CONFORME.has(resposta);
  return item.opcoesNaoConformes.some(opcao => chave(opcao) === resposta);
}

/**
 * Classifica a resposta para as colunas C / NC / NA do relatório.
 * Números e textos livres não têm classificação (retorna null).
 */
export function classificarResposta(item: ItemChecklist, valor: unknown): Classificacao | null {
  if (!chave(valor)) return null;
  if (item.tipoResposta !== 'Selecao' && item.tipoResposta !== 'Radio') return null;
  if (respostaNaoConforme(item, valor)) return 'NAO_CONFORME';
  if (opcaoNaoSeAplica(valor)) return 'NAO_SE_APLICA';
  return 'CONFORME';
}
