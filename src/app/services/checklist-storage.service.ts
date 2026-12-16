import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Checklist, HistoricoInspecao } from '../models/checklist.model';
import { environment } from '../../environments/environment';
import { ResultadoEquipamentoInspecao } from '../models/equipamento.model';
import { EquipamentoService } from './equipamento.service';
import { FilaOfflineService } from './fila-offline.service';
import { comCacheOffline, comTempoLimite, exigirConexao } from '../utils/offline';

const INSPECTION_METADATA_ITEM = '__CHECKLIST_METADATA__';

@Injectable({ providedIn: 'root' })
export class ChecklistStorageService {
  private apiUrl = environment.apiBaseUrl;
  private http = inject(HttpClient);
  private fila = inject(FilaOfflineService);

  private checklistsCache: Checklist[] = [];
  private historicoCache: HistoricoInspecao[] = [];

  private getHeaders(): HttpHeaders {
    const token = localStorage.getItem('token') || '';
    return new HttpHeaders({ 'Authorization': `Bearer ${token}` });
  }

  async carregarChecklistsDaApi(): Promise<Checklist[]> {
    try {
      // Sem internet, usa a última lista baixada neste aparelho.
      const rows: any[] = await comCacheOffline('checklists', () => firstValueFrom(
        this.http.get<any[]>(`${this.apiUrl}/checklists`, { headers: this.getHeaders() })
      ));

      // Mapeia os dados do PostgreSQL para o modelo do Ionic com segurança
      this.checklistsCache = (rows || []).map(item => ({
        codigo: item.code || item.codigo,
        descricao: item.description || item.descricao,
        revisao: item.revision || item.revisao,
        setor: item.sector || item.setor || '',
        metaInspecoesMensais: item.monthly_inspection_goal ?? item.metaInspecoesMensais ?? 0,
        tipo: (item.kind || item.tipo) === 'PRE_USO' ? 'PRE_USO' : 'INSPECAO',
        exigeAssinatura: (item.require_signature ?? item.exigeAssinatura) === true,
        itens: Array.isArray(item.items || item.itens) ? (item.items || item.itens) : []
      }));

      return this.checklistsCache;
    } catch (error) {
      console.error('Erro ao buscar checklists da API:', error);
      throw error;
    }
  }

  getChecklists(): Checklist[] {
    return this.checklistsCache;
  }

  async salvarChecklistNaApi(checklist: Checklist, editar = false): Promise<any> {
    const payload = {
      code: checklist.codigo,
      codigo: checklist.codigo,
      description: checklist.descricao,
      descricao: checklist.descricao,
      revision: checklist.revisao,
      revisao: checklist.revisao,
      sector: checklist.setor,
      setor: checklist.setor,
      monthly_inspection_goal: checklist.metaInspecoesMensais,
      metaInspecoesMensais: checklist.metaInspecoesMensais,
      items: checklist.itens,
      itens: checklist.itens,
      kind: checklist.tipo || 'INSPECAO',
      require_signature: checklist.exigeAssinatura === true
    };

    const salvo = editar
      ? await firstValueFrom(this.http.put(
          `${this.apiUrl}/checklists/${encodeURIComponent(checklist.codigo)}`,
          payload,
          { headers: this.getHeaders() }
        ))
      : await firstValueFrom(this.http.post(
          `${this.apiUrl}/checklists`,
          payload,
          { headers: this.getHeaders() }
        ));
    await this.carregarChecklistsDaApi();
    return salvo;
  }

  async excluirChecklistNaApi(codigo: string): Promise<void> {
    await firstValueFrom(
      this.http.delete<void>(`${this.apiUrl}/checklists/${encodeURIComponent(codigo)}`, { headers: this.getHeaders() })
    );
    await this.carregarChecklistsDaApi();
  }

  saveChecklists(checklists: Checklist[]): void {
    this.checklistsCache = checklists;
  }

  async carregarHistoricoDaApi(): Promise<HistoricoInspecao[]> {
    try {
      const rows: any[] = await firstValueFrom(
        this.http.get<any[]>(`${this.apiUrl}/inspections`, { headers: this.getHeaders() })
      );
      this.historicoCache = (rows || []).map(item => {
        const respostas = Array.isArray(item.answers || item.respostas) ? (item.answers || item.respostas) : [];
        const metadados = respostas.find((resposta: any) => resposta.item === INSPECTION_METADATA_ITEM);
        return {
          id: item.id,
          codigoChecklist: item.checklist_code || item.codigoChecklist,
          descricao: item.description || item.descricao,
          revisao: item.revision || item.revisao,
          dataExecucao: item.executed_at || item.dataExecucao,
          responsavel: item.inspector || item.responsavel,
          responsavelMatricula: item.inspector_login || item.responsavelMatricula || '',
          area: item.area || '',
          equipamentoId: item.asset_id || null,
          equipamentoTag: item.asset_tag || '',
          equipamentoDescricao: item.asset_description || '',
          possuiAssinatura: item.has_signature === true,
          assinadaEm: item.signed_at || null,
          registradaOffline: item.recorded_offline === true,
          recebidaEm: item.received_at || null,
          observacoesRonda: metadados?.observacoesRonda || '',
          ordensServico: metadados?.ordensServico || '',
          respostas: respostas.filter((resposta: any) => resposta.item !== INSPECTION_METADATA_ITEM)
        };
      });
      return this.historicoCache;
    } catch (error) {
      console.error('Erro ao buscar histórico de inspeções da API:', error);
      throw error;
    }
  }

  getHistorico(): HistoricoInspecao[] {
    return this.historicoCache;
  }

  /** Grava na API. Em falha de conexão lança o erro: quem chama decide se guarda na fila (enfileirarInspecao). */
  async saveInspecao(inspecao: HistoricoInspecao): Promise<any> {
    exigirConexao();
    const salva: any = await firstValueFrom(
      this.http.post(`${this.apiUrl}/inspections`, this.montarPayloadInspecao(inspecao), { headers: this.getHeaders() })
        .pipe(comTempoLimite())
    );
    // O histórico é atualizado em segundo plano: a inspeção já foi gravada.
    void this.carregarHistoricoDaApi().catch(error => console.error('Erro ao atualizar histórico:', error));
    return salva;
  }

  /** Guarda a inspeção no aparelho para enviar quando a internet voltar. */
  async enfileirarInspecao(inspecao: HistoricoInspecao): Promise<void> {
    await this.fila.adicionar(
      'INSPECAO',
      `Inspeção ${inspecao.codigoChecklist} · ${inspecao.descricao}${inspecao.equipamentoTag ? ` · ${inspecao.equipamentoTag}` : ''}`,
      { ...this.montarPayloadInspecao(inspecao), offline: true }
    );
  }

  /** Assinatura de uma inspeção do histórico (null se não houver ou sem conexão). */
  async obterAssinatura(id: string): Promise<string | null> {
    try {
      exigirConexao();
      const resposta: any = await firstValueFrom(
        this.http.get(`${this.apiUrl}/inspections/${encodeURIComponent(id)}/signature`, { headers: this.getHeaders() })
          .pipe(comTempoLimite())
      );
      return resposta?.signature || null;
    } catch (error) {
      console.error('Não foi possível carregar a assinatura da inspeção:', error);
      return null;
    }
  }

  private montarPayloadInspecao(inspecao: HistoricoInspecao): any {
    const respostas = [...inspecao.respostas];
    if (inspecao.observacoesRonda || inspecao.ordensServico) {
      respostas.push({
        item: INSPECTION_METADATA_ITEM,
        pergunta: '',
        resposta: '',
        observacao: null,
        observacoesRonda: inspecao.observacoesRonda || '',
        ordensServico: inspecao.ordensServico || ''
      });
    }

    const payload = {
      id: inspecao.id,
      checklist_code: inspecao.codigoChecklist,
      description: inspecao.descricao,
      revision: inspecao.revisao,
      executed_at: inspecao.dataExecucao,
      inspector: inspecao.responsavel,
      answers: respostas,
      asset_id: inspecao.equipamentoId || null,
      signature: inspecao.assinatura || null,
      signed_at: inspecao.assinatura ? inspecao.assinadaEm || null : null
    };
    return payload;
  }

  /** Situação do equipamento devolvida pelo servidor ao gravar um pré-uso (null se não houver). */
  static resultadoEquipamento(salva: any): ResultadoEquipamentoInspecao | null {
    if (!salva?.asset) return null;
    return {
      equipamento: EquipamentoService.fromApi(salva.asset),
      bloqueouAgora: salva.asset.blocked_now === true,
      itensReprovados: Array.isArray(salva.asset.failed_items) ? salva.asset.failed_items : []
    };
  }

  async obterDashboardDaApi(periodo: string): Promise<any> {
    return await firstValueFrom(
      this.http.get<any>(`${this.apiUrl}/dashboard?period=${encodeURIComponent(periodo)}`, { headers: this.getHeaders() })
    );
  }
}