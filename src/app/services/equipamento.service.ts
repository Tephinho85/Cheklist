import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { Equipamento, EventoEquipamento } from '../models/equipamento.model';
import { comCacheOffline } from '../utils/offline';

@Injectable({ providedIn: 'root' })
export class EquipamentoService {
  private readonly apiUrl = `${environment.apiBaseUrl}/assets`;
  private readonly http = inject(HttpClient);

  private getHeaders(): HttpHeaders {
    const token = localStorage.getItem('token') || '';
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }

  async listar(): Promise<Equipamento[]> {
    const rows = await comCacheOffline('equipamentos', () =>
      firstValueFrom(this.http.get<any[]>(this.apiUrl, { headers: this.getHeaders() })));
    return (rows || []).map(row => EquipamentoService.fromApi(row));
  }

  async eventos(id: string): Promise<EventoEquipamento[]> {
    const rows = await firstValueFrom(
      this.http.get<any[]>(`${this.apiUrl}/${encodeURIComponent(id)}/events`, { headers: this.getHeaders() })
    );
    return (rows || []).map(row => ({
      id: String(row.id),
      tipo: row.event_type,
      descricao: row.description,
      usuario: row.user_name,
      inspecaoId: row.inspection_id || null,
      data: row.created_at
    }));
  }

  async criar(equipamento: Equipamento): Promise<Equipamento> {
    const row = await firstValueFrom(
      this.http.post<any>(this.apiUrl, this.paraApi(equipamento), { headers: this.getHeaders() })
    );
    return EquipamentoService.fromApi(row);
  }

  async atualizar(equipamento: Equipamento): Promise<Equipamento> {
    const row = await firstValueFrom(
      this.http.put<any>(`${this.apiUrl}/${encodeURIComponent(equipamento.id)}`, this.paraApi(equipamento), {
        headers: this.getHeaders()
      })
    );
    return EquipamentoService.fromApi(row);
  }

  async excluir(id: string): Promise<void> {
    await firstValueFrom(
      this.http.delete<void>(`${this.apiUrl}/${encodeURIComponent(id)}`, { headers: this.getHeaders() })
    );
  }

  async bloquear(id: string, motivo: string): Promise<Equipamento> {
    const row = await firstValueFrom(
      this.http.post<any>(`${this.apiUrl}/${encodeURIComponent(id)}/block`, { reason: motivo }, { headers: this.getHeaders() })
    );
    return EquipamentoService.fromApi(row);
  }

  async liberar(id: string, motivo: string): Promise<Equipamento> {
    const row = await firstValueFrom(
      this.http.post<any>(`${this.apiUrl}/${encodeURIComponent(id)}/release`, { reason: motivo }, { headers: this.getHeaders() })
    );
    return EquipamentoService.fromApi(row);
  }

  /** Acha o equipamento pelo texto lido no QR (a TAG), sem diferenciar maiúsculas. */
  static porTag(equipamentos: Equipamento[], textoLido: string): Equipamento | undefined {
    const tag = (textoLido || '').trim().toLocaleUpperCase('pt-BR');
    return equipamentos.find(equipamento => equipamento.tag === tag);
  }

  static fromApi(row: any): Equipamento {
    return {
      id: row.id,
      tag: row.tag,
      descricao: row.description,
      setor: row.area,
      local: row.location || '',
      modelo: row.model || '',
      numeroSerie: row.serial_number || '',
      checklistCodigo: row.checklist_code || null,
      situacao: row.status === 'BLOQUEADO' ? 'BLOQUEADO' : 'LIBERADO',
      motivoBloqueio: row.blocked_reason || null,
      bloqueadoEm: row.blocked_at || null,
      bloqueadoPor: row.blocked_by || null,
      ativo: row.active !== false
    };
  }

  private paraApi(equipamento: Equipamento): Record<string, unknown> {
    return {
      tag: equipamento.tag,
      description: equipamento.descricao,
      area: equipamento.setor,
      location: equipamento.local,
      model: equipamento.modelo,
      serial_number: equipamento.numeroSerie,
      checklist_code: equipamento.checklistCodigo,
      active: equipamento.ativo
    };
  }
}
