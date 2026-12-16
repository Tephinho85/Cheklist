import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { IndicadoresManutencao, PlanoPreventivo } from '../models/manutencao.model';

@Injectable({ providedIn: 'root' })
export class ManutencaoService {
  private readonly apiUrl = environment.apiBaseUrl;
  private readonly http = inject(HttpClient);

  private getHeaders(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('token') || ''}` });
  }

  async listarPlanos(): Promise<PlanoPreventivo[]> {
    const rows = await firstValueFrom(
      this.http.get<any[]>(`${this.apiUrl}/maintenance-plans`, { headers: this.getHeaders() })
    );
    return (rows || []).map(row => ManutencaoService.planoFromApi(row));
  }

  async salvarPlano(plano: Partial<PlanoPreventivo>): Promise<void> {
    const payload = {
      asset_id: plano.equipamentoId,
      title: plano.titulo,
      tasks: plano.tarefas || '',
      interval_days: Number(plano.intervaloDias),
      lead_days: Number(plano.antecedenciaDias ?? 7),
      next_due: plano.proximaData,
      manager_id: plano.gestorId || null,
      criticality: plano.criticidade || null,
      active: plano.ativo !== false
    };
    if (plano.id) {
      await firstValueFrom(this.http.put(`${this.apiUrl}/maintenance-plans/${encodeURIComponent(plano.id)}`,
        payload, { headers: this.getHeaders() }));
    } else {
      await firstValueFrom(this.http.post(`${this.apiUrl}/maintenance-plans`, payload, { headers: this.getHeaders() }));
    }
  }

  async excluirPlano(id: string): Promise<void> {
    await firstValueFrom(this.http.delete(`${this.apiUrl}/maintenance-plans/${encodeURIComponent(id)}`,
      { headers: this.getHeaders() }));
  }

  /** Abre agora as OS dos planos que já entraram na antecedência. */
  async gerarOs(): Promise<{ geradas: { plano: string; numero: string }[]; falhas: { plano: string; erro: string }[] }> {
    return firstValueFrom(this.http.post<any>(`${this.apiUrl}/maintenance-plans/generate`, {},
      { headers: this.getHeaders() }));
  }

  async indicadores(periodo: string, meses: number, setor?: string): Promise<IndicadoresManutencao> {
    const parametros = new URLSearchParams({ period: periodo, months: String(meses) });
    if (setor) parametros.set('area', setor);
    const dados = await firstValueFrom(this.http.get<any>(
      `${this.apiUrl}/maintenance-indicators?${parametros.toString()}`, { headers: this.getHeaders() }));
    return {
      ...dados,
      preventivas: {
        total: dados.preventivas?.total || 0,
        vencidas: (dados.preventivas?.vencidas || []).map((row: any) => ManutencaoService.planoFromApi(row)),
        proximas: (dados.preventivas?.proximas || []).map((row: any) => ManutencaoService.planoFromApi(row))
      }
    };
  }

  static planoFromApi(row: any): PlanoPreventivo {
    return {
      id: row.id,
      equipamentoId: row.asset_id,
      equipamentoTag: row.asset_tag || '',
      equipamentoDescricao: row.asset_description || '',
      setor: row.area || '',
      titulo: row.title || '',
      tarefas: row.tasks || '',
      intervaloDias: Number(row.interval_days) || 0,
      antecedenciaDias: Number(row.lead_days) || 0,
      proximaData: String(row.next_due || '').slice(0, 10),
      ultimaExecucao: row.last_done_at ? String(row.last_done_at).slice(0, 10) : null,
      gestorId: row.manager_id || null,
      gestorNome: row.manager_name || '',
      criticidade: row.criticality || null,
      ativo: row.active !== false,
      erroGeracao: row.generation_error || '',
      situacao: row.situacao || 'EM_DIA',
      dias: Number(row.dias) || 0,
      osAberta: row.open_order
        ? { id: row.open_order.id, numero: row.open_order.number, status: row.open_order.status, prazo: row.open_order.deadline || null }
        : null
    };
  }
}
