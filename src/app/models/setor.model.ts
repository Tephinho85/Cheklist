export interface Setor {
  nome: string;
  /** Título do PDF dos checklists deste setor (ex.: "CHECKLIST DE MANUTENÇÃO"). */
  tituloRelatorio: string;
  /** Rótulo de quem preenche no PDF (ex.: "TÉCNICO RESPONSÁVEL"). */
  rotuloResponsavel: string;
  ativo: boolean;
}

export const TITULO_RELATORIO_PADRAO = 'CHECKLIST DE INSPEÇÃO';
export const ROTULO_RESPONSAVEL_PADRAO = 'RESPONSÁVEL PELA INSPEÇÃO';
