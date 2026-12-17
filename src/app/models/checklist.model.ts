import { SectorType } from './user.model';

/** Gravidade da não conformidade; define o prazo automático da OS (dias configurados por setor). */
export type Criticidade = 'BAIXA' | 'MEDIA' | 'ALTA' | 'CRITICA';

export const CRITICIDADES: { valor: Criticidade; rotulo: string }[] = [
  { valor: 'BAIXA', rotulo: 'Baixa' },
  { valor: 'MEDIA', rotulo: 'Média' },
  { valor: 'ALTA', rotulo: 'Alta' },
  { valor: 'CRITICA', rotulo: 'Crítica' }
];

export function rotuloCriticidade(valor?: Criticidade | null): string {
  return CRITICIDADES.find(item => item.valor === valor)?.rotulo || 'Não definida';
}

export type TipoResposta = 'Selecao' | 'Radio' | 'Numero' | 'TextoLivre' | '' | null;

export interface ItemChecklist {
  item: string;
  descricao: string;
  tipoResposta: TipoResposta;
  opcoes: string[];
  /**
   * Opções que indicam não conformidade e abrem OS (ex.: "RUIM", "REPROVADO").
   * Ausente em checklists antigos: vale "Não Conforme"/"NC".
   */
  opcoesNaoConformes?: string[];
  /** Criticidade sugerida para a OS quando este item for não conforme. */
  criticidade?: Criticidade | null;
  /** Faixa aceitável de respostas numéricas; fora dela a resposta é não conforme. */
  limiteMinimo?: number | null;
  limiteMaximo?: number | null;
  /** Unidade exibida junto do número (ex.: PSI, °C, %). */
  unidade?: string;
  /** Checklist de pré-uso: se não conforme, o equipamento fica bloqueado. */
  bloqueiaEquipamento?: boolean;
  obrigatorio: boolean;
  observacaoTipo: string | null;
}

/** INSPECAO = ronda/inspeção comum; PRE_USO = feito antes de usar um equipamento. */
export type TipoChecklist = 'INSPECAO' | 'PRE_USO';

export interface Checklist {
  codigo: string;
  tipo?: TipoChecklist;
  revisao: string;
  descricao: string;
  setor?: SectorType;
  metaInspecoesMensais?: number;
  /** Só finaliza com a assinatura desenhada do responsável. */
  exigeAssinatura?: boolean;
  itens: ItemChecklist[];
}

export interface RespostaInspecao {
  item: string;
  pergunta: string;
  resposta: any;
  observacao: string | null;
  observacoesRonda?: string;
  ordensServico?: string;
}

export interface HistoricoInspecao {
  id?: string;
  codigoChecklist: string;
  descricao: string;
  revisao?: string;
  dataExecucao: string;
  responsavel?: string;
  /** Login/matrícula de quem executou (vem da API; não é enviado ao gravar). */
  responsavelMatricula?: string;
  area?: string;
  /** Equipamento inspecionado (checklist de pré-uso). */
  equipamentoId?: string | null;
  equipamentoTag?: string;
  equipamentoDescricao?: string;
  /** Assinatura desenhada (PNG em data URL); o histórico da API traz só possuiAssinatura. */
  assinatura?: string | null;
  assinadaEm?: string | null;
  possuiAssinatura?: boolean;
  /** Feita sem internet e enviada depois pela fila do aparelho. */
  registradaOffline?: boolean;
  recebidaEm?: string | null;
  observacoesRonda?: string;
  ordensServico?: string;
  respostas: RespostaInspecao[];
}

export interface GestorArea {
  id: string;
  nome: string;
  area: SectorType;
  email: string;
  whatsapp: string;
  ativo: boolean;
}

export type StatusSolicitacaoOs = 'PENDENTE' | 'EM_ANDAMENTO' | 'CONCLUIDA';
export type CategoriaPrazoOs = 'AGUARDANDO_PRAZO' | 'DENTRO_DO_PRAZO' | 'PROXIMA_DO_VENCIMENTO' | 'VENCIDA' | 'CONCLUIDA';

export interface AcompanhamentoOs {
  id: string;
  data: string;
  autor: string;
  tipo: 'ABERTURA' | 'PRAZO' | 'STATUS' | 'OBSERVACAO' | 'FOTO';
  descricao: string;
}

/** CHECKLIST = aberta por item não conforme; AVULSA = corretiva aberta direto na tela de OS. */
/** CHECKLIST e AVULSA são corretivas; PREVENTIVA é aberta pelo plano de manutenção. */
export type OrigemOs = 'CHECKLIST' | 'AVULSA' | 'PREVENTIVA';

export interface SolicitacaoOs {
  id: string;
  numero: string;
  origem?: OrigemOs;
  criticidade?: Criticidade | null;
  /** Local ou equipamento (OS avulsa e preventiva). */
  local?: string;
  /** Equipamento cadastrado (alimenta MTBF/MTTR). */
  equipamentoId?: string | null;
  equipamentoTag?: string;
  /** Plano preventivo que abriu a OS. */
  planoId?: string | null;
  inspecaoId: string;
  codigoChecklist: string;
  descricaoChecklist: string;
  revisaoChecklist: string;
  item: string;
  pergunta: string;
  resposta: string;
  irregularidade: string;
  correcaoSolicitada: string;
  area: SectorType;
  gestorId: string;
  gestorNome: string;
  gestorEmail: string;
  gestorWhatsapp: string;
  solicitante: string;
  abertaEm: string;
  criadaEm: string;
  prazoCorrecao?: string | null;
  informadoPor?: string | null;
  dataConclusao?: string | null;
  status: StatusSolicitacaoOs;
  notificacaoStatus: 'PENDENTE' | 'ENVIADA' | 'FALHOU';
  /** Motivo da última falha de envio do e-mail, quando houver. */
  notificacaoErro?: string | null;
  historico?: AcompanhamentoOs[];
  observacoes?: string;
  fotoAntesId?: string | null;
  fotoDepoisId?: string | null;
}