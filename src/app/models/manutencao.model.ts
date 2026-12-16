import { Criticidade } from './checklist.model';

export type SituacaoPlano = 'VENCIDO' | 'PROXIMO' | 'EM_DIA';

export interface PlanoPreventivo {
  id: string;
  equipamentoId: string;
  equipamentoTag: string;
  equipamentoDescricao: string;
  setor: string;
  titulo: string;
  tarefas: string;
  intervaloDias: number;
  antecedenciaDias: number;
  /** Data da próxima execução (AAAA-MM-DD). */
  proximaData: string;
  ultimaExecucao: string | null;
  gestorId: string | null;
  gestorNome: string;
  criticidade: Criticidade | null;
  ativo: boolean;
  erroGeracao: string;
  situacao: SituacaoPlano;
  /** Dias até o vencimento (negativo = vencido). */
  dias: number;
  osAberta: { id: string; numero: string; status: string; prazo: string | null } | null;
}

export interface IndicadorEquipamento {
  id: string;
  tag: string;
  descricao: string;
  area: string;
  situacao: 'LIBERADO' | 'BLOQUEADO';
  falhas: number;
  reparosConcluidos: number;
  mttrHoras: number | null;
  mtbfHoras: number | null;
  horasParado: number;
  disponibilidade: number | null;
}

export interface ResumoOrdens {
  abertas: number;
  abertasCorretivas: number;
  abertasPreventivas: number;
  concluidas: number;
  percentualNoPrazo: number | null;
  emAberto: number;
  atrasadas: number;
  porCriticidade: Record<string, number>;
  preventivasPrevistas: number;
  preventivasEmDia: number;
  cumprimentoPreventivas: number | null;
}

export interface IndicadoresManutencao {
  periodo: string;
  meses: number;
  setor: string | null;
  hoje: string;
  resumo: ResumoOrdens & {
    equipamentos: number;
    equipamentosBloqueados: number;
    falhas: number;
    mttrHoras: number | null;
    mtbfHoras: number | null;
    disponibilidade: number | null;
  };
  porSetor: (ResumoOrdens & { area: string })[];
  porMes: { periodo: string; rotulo: string; abertas: number; concluidas: number; mttrHoras: number | null }[];
  porEquipamento: IndicadorEquipamento[];
  preventivas: { vencidas: PlanoPreventivo[]; proximas: PlanoPreventivo[]; total: number };
}
