export type SituacaoEquipamento = 'LIBERADO' | 'BLOQUEADO';

export interface Equipamento {
  id: string;
  /** Identificação única; é o conteúdo do QR da etiqueta. */
  tag: string;
  descricao: string;
  setor: string;
  local: string;
  modelo: string;
  numeroSerie: string;
  /** Checklist (normalmente de pré-uso) aberto ao ler o QR do equipamento. */
  checklistCodigo: string | null;
  situacao: SituacaoEquipamento;
  motivoBloqueio: string | null;
  bloqueadoEm: string | null;
  bloqueadoPor: string | null;
  ativo: boolean;
}

export type TipoEventoEquipamento = 'CADASTRO' | 'INSPECAO' | 'BLOQUEIO' | 'LIBERACAO';

export interface EventoEquipamento {
  id: string;
  tipo: TipoEventoEquipamento;
  descricao: string;
  usuario: string;
  inspecaoId: string | null;
  data: string;
}

/** Resultado do equipamento devolvido ao gravar uma inspeção de pré-uso. */
export interface ResultadoEquipamentoInspecao {
  equipamento: Equipamento;
  bloqueouAgora: boolean;
  itensReprovados: { item: string; descricao: string }[];
}
