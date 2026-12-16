import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { comCacheOffline } from '../utils/offline';
import { PRAZOS_DIAS_PADRAO, ROTULO_RESPONSAVEL_PADRAO, Setor, TITULO_RELATORIO_PADRAO } from '../models/setor.model';

@Injectable({ providedIn: 'root' })
export class SetorService {
  private readonly apiUrl = `${environment.apiBaseUrl}/areas`;
  private readonly http = inject(HttpClient);
  private cache: Setor[] = [];

  private getHeaders(): HttpHeaders {
    const token = localStorage.getItem('token') || '';
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }

  async listar(): Promise<Setor[]> {
    const rows = await comCacheOffline('setores', () =>
      firstValueFrom(this.http.get<any[]>(this.apiUrl, { headers: this.getHeaders() })));
    this.cache = (rows || []).map(row => this.fromApi(row));
    return this.cache;
  }

  /** Setores ativos e, se informado, o setor atual mesmo inativo (para não sumir da edição). */
  opcoesParaSelecao(setorAtual?: string | null): string[] {
    const nomes = this.cache.filter(setor => setor.ativo).map(setor => setor.nome);
    const atual = (setorAtual || '').trim();
    if (atual && !nomes.includes(atual)) nomes.push(atual);
    return nomes.sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }

  /** Configuração do setor para o PDF; usa os textos genéricos se ele não estiver cadastrado. */
  configuracao(nome?: string | null): Setor {
    const chave = (nome || '').trim().toLocaleUpperCase('pt-BR');
    return this.cache.find(setor => setor.nome === chave) || {
      nome: chave,
      tituloRelatorio: TITULO_RELATORIO_PADRAO,
      rotuloResponsavel: ROTULO_RESPONSAVEL_PADRAO,
      ativo: true,
      prazosDias: { ...PRAZOS_DIAS_PADRAO }
    };
  }

  async criar(setor: Setor): Promise<Setor> {
    const row = await firstValueFrom(
      this.http.post<any>(this.apiUrl, this.paraApi(setor), { headers: this.getHeaders() })
    );
    return this.fromApi(row);
  }

  async atualizar(nomeAtual: string, setor: Setor, juntar = false): Promise<Setor> {
    const row = await firstValueFrom(
      this.http.put<any>(
        `${this.apiUrl}/${encodeURIComponent(nomeAtual)}`,
        { ...this.paraApi(setor), merge: juntar },
        { headers: this.getHeaders() }
      )
    );
    return this.fromApi(row);
  }

  async excluir(nome: string): Promise<void> {
    await firstValueFrom(
      this.http.delete<void>(`${this.apiUrl}/${encodeURIComponent(nome)}`, { headers: this.getHeaders() })
    );
  }

  private paraApi(setor: Setor): Record<string, unknown> {
    return {
      name: setor.nome,
      report_title: setor.tituloRelatorio,
      inspector_label: setor.rotuloResponsavel,
      active: setor.ativo,
      deadline_days_low: setor.prazosDias.BAIXA,
      deadline_days_medium: setor.prazosDias.MEDIA,
      deadline_days_high: setor.prazosDias.ALTA,
      deadline_days_critical: setor.prazosDias.CRITICA
    };
  }

  private fromApi(row: any): Setor {
    return {
      nome: row.name,
      tituloRelatorio: row.report_title || TITULO_RELATORIO_PADRAO,
      rotuloResponsavel: row.inspector_label || ROTULO_RESPONSAVEL_PADRAO,
      ativo: row.active !== false,
      prazosDias: {
        BAIXA: row.deadline_days_low ?? PRAZOS_DIAS_PADRAO.BAIXA,
        MEDIA: row.deadline_days_medium ?? PRAZOS_DIAS_PADRAO.MEDIA,
        ALTA: row.deadline_days_high ?? PRAZOS_DIAS_PADRAO.ALTA,
        CRITICA: row.deadline_days_critical ?? PRAZOS_DIAS_PADRAO.CRITICA
      }
    };
  }
}
