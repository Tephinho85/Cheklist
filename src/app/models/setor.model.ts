import { Criticidade } from './checklist.model';

export interface Setor {
  nome: string;
  /** Título do PDF dos checklists deste setor (ex.: "CHECKLIST DE MANUTENÇÃO"). */
  tituloRelatorio: string;
  /** Rótulo de quem preenche no PDF (ex.: "TÉCNICO RESPONSÁVEL"). */
  rotuloResponsavel: string;
  ativo: boolean;
  /** Prazo de correção (dias corridos) de cada criticidade. */
  prazosDias: Record<Criticidade, number>;
}

export const PRAZOS_DIAS_PADRAO: Record<Criticidade, number> = { BAIXA: 15, MEDIA: 7, ALTA: 3, CRITICA: 1 };

export const TITULO_RELATORIO_PADRAO = 'CHECKLIST DE INSPEÇÃO';
export const ROTULO_RESPONSAVEL_PADRAO = 'RESPONSÁVEL PELA INSPEÇÃO';
