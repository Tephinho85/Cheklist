import { Injectable, NgZone, inject, signal } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { aparelhoOnline, comTempoLimite, ehFalhaDeConexao } from '../utils/offline';

export type TipoPendencia = 'OS' | 'FOTO_OS' | 'INSPECAO';

export interface PendenciaOffline {
  id: string;
  /** Ordem de envio: a OS vai antes da foto dela e das inspeções gravadas depois. */
  ordem: number;
  userId: string;
  tipo: TipoPendencia;
  descricao: string;
  criadoEm: string;
  payload: any;
  /** Foto da OS (já comprimida). */
  foto?: Blob;
  tentativas: number;
  situacao: 'PENDENTE' | 'ERRO';
  erro?: string;
}

export interface ResultadoSincronizacao {
  enviadas: number;
  comErro: number;
  restantes: number;
  mensagem?: string;
}

const NOME_BANCO = 'app-checklist-fila';
const NOME_TABELA = 'pendencias';
const INTERVALO_SINCRONIZACAO_MS = 60000;

/**
 * Gravações feitas sem internet (inspeções, OS e fotos), guardadas no IndexedDB do aparelho
 * e enviadas em ordem quando a conexão volta. A API aceita o reenvio (mesmo id) sem duplicar.
 */
@Injectable({ providedIn: 'root' })
export class FilaOfflineService {
  private readonly http = inject(HttpClient);
  private readonly zone = inject(NgZone);
  private readonly apiUrl = environment.apiBaseUrl;

  readonly online = signal(aparelhoOnline());
  readonly pendentes = signal(0);
  readonly comErro = signal(0);
  readonly sincronizando = signal(false);
  readonly ultimaMensagem = signal('');

  private sincronizacaoAtual: Promise<ResultadoSincronizacao> | null = null;
  private iniciado = false;

  /** Liga os gatilhos de sincronização (volta da internet, intervalo e abertura do app). */
  iniciar(): void {
    if (this.iniciado || typeof window === 'undefined') return;
    this.iniciado = true;
    window.addEventListener('online', () => this.zone.run(() => {
      this.online.set(true);
      void this.sincronizar();
    }));
    window.addEventListener('offline', () => this.zone.run(() => this.online.set(false)));
    this.zone.runOutsideAngular(() => setInterval(() => {
      if (this.pendentes() > 0 && aparelhoOnline()) this.zone.run(() => void this.sincronizar());
    }, INTERVALO_SINCRONIZACAO_MS));
    void this.atualizarContagem().then(() => this.sincronizar());
  }

  async adicionar(tipo: TipoPendencia, descricao: string, payload: any, foto?: Blob): Promise<void> {
    const pendencia: PendenciaOffline = {
      id: `${tipo}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      ordem: Date.now() + Math.random(),
      userId: this.usuarioId(),
      tipo,
      descricao,
      criadoEm: new Date().toISOString(),
      payload,
      foto,
      tentativas: 0,
      situacao: 'PENDENTE'
    };
    await this.executar('readwrite', tabela => tabela.put(pendencia));
    await this.atualizarContagem();
  }

  /** Pendências do usuário logado, na ordem de envio. */
  async listar(): Promise<PendenciaOffline[]> {
    const todas = await this.executar<PendenciaOffline[]>('readonly', tabela => tabela.getAll());
    const usuario = this.usuarioId();
    return (todas || []).filter(item => item.userId === usuario).sort((a, b) => a.ordem - b.ordem);
  }

  async descartar(id: string): Promise<void> {
    await this.executar('readwrite', tabela => tabela.delete(id));
    await this.atualizarContagem();
  }

  /** Volta uma pendência com erro para a fila (ex.: depois de corrigir o gestor ou o setor). */
  async tentarNovamente(id: string): Promise<ResultadoSincronizacao> {
    const item = (await this.listar()).find(pendencia => pendencia.id === id);
    if (item) {
      await this.executar('readwrite', tabela => tabela.put({ ...item, situacao: 'PENDENTE', erro: undefined }));
      await this.atualizarContagem();
    }
    return this.sincronizar();
  }

  sincronizar(): Promise<ResultadoSincronizacao> {
    if (!this.sincronizacaoAtual) {
      this.sincronizacaoAtual = this.enviarPendencias().finally(() => {
        this.sincronizacaoAtual = null;
        this.sincronizando.set(false);
      });
    }
    return this.sincronizacaoAtual;
  }

  private async enviarPendencias(): Promise<ResultadoSincronizacao> {
    const resultado: ResultadoSincronizacao = { enviadas: 0, comErro: 0, restantes: 0 };
    if (!localStorage.getItem('token')) return resultado;
    let fila: PendenciaOffline[];
    try {
      fila = (await this.listar()).filter(item => item.situacao === 'PENDENTE');
    } catch (error) {
      console.error('Não foi possível ler as pendências do aparelho:', error);
      return resultado;
    }
    if (!fila.length) {
      await this.atualizarContagem();
      return resultado;
    }
    this.sincronizando.set(true);
    const osComErro = new Set<string>();

    for (const item of fila) {
      if (item.tipo === 'FOTO_OS' && osComErro.has(item.payload.osId)) continue;
      try {
        await this.enviar(item);
        await this.executar('readwrite', tabela => tabela.delete(item.id));
        resultado.enviadas++;
      } catch (error: any) {
        if (ehFalhaDeConexao(error)) {
          this.online.set(aparelhoOnline());
          resultado.mensagem = 'Sem conexão com o servidor. As pendências continuam guardadas no aparelho.';
          break;
        }
        if (error?.status === 401) {
          resultado.mensagem = 'Sessão expirada: entre de novo no app para enviar as pendências.';
          break;
        }
        if (error?.status >= 500) {
          resultado.mensagem = 'O servidor está com problema. Nova tentativa em instantes.';
          break;
        }
        // Recusada pela API (dados inválidos, sem permissão...): fica separada para o usuário decidir.
        if (item.tipo === 'OS') osComErro.add(item.payload.id);
        resultado.comErro++;
        await this.executar('readwrite', tabela => tabela.put({
          ...item,
          tentativas: item.tentativas + 1,
          situacao: 'ERRO',
          erro: error?.error?.error || error?.message || 'Recusada pelo servidor.'
        }));
      }
    }
    await this.atualizarContagem();
    resultado.restantes = this.pendentes();
    this.ultimaMensagem.set(resultado.mensagem || (resultado.enviadas
      ? `${resultado.enviadas} pendência(s) enviada(s) ao servidor.`
      : ''));
    return resultado;
  }

  private async enviar(item: PendenciaOffline): Promise<void> {
    const headers = (tipoConteudo?: string) => {
      const valores: Record<string, string> = { Authorization: `Bearer ${localStorage.getItem('token') || ''}` };
      if (tipoConteudo) valores['Content-Type'] = tipoConteudo;
      return new HttpHeaders(valores);
    };
    if (item.tipo === 'INSPECAO') {
      await firstValueFrom(this.http.post(`${this.apiUrl}/inspections`, item.payload, { headers: headers() })
        .pipe(comTempoLimite()));
    } else if (item.tipo === 'OS') {
      await firstValueFrom(this.http.post(`${this.apiUrl}/service-orders`, item.payload, { headers: headers() })
        .pipe(comTempoLimite()));
    } else {
      if (!item.foto) return;
      const url = `${this.apiUrl}/service-orders/${encodeURIComponent(item.payload.osId)}/photos/${item.payload.tipo}`;
      await firstValueFrom(this.http.put(url, item.foto, { headers: headers(item.foto.type || 'image/jpeg') })
        .pipe(comTempoLimite(60000)));
    }
  }

  private async atualizarContagem(): Promise<void> {
    try {
      const itens = await this.listar();
      this.pendentes.set(itens.filter(item => item.situacao === 'PENDENTE').length);
      this.comErro.set(itens.filter(item => item.situacao === 'ERRO').length);
    } catch {
      this.pendentes.set(0);
      this.comErro.set(0);
    }
  }

  private usuarioId(): string {
    try {
      return JSON.parse(localStorage.getItem('user_profile') || 'null')?.id || 'anonimo';
    } catch {
      return 'anonimo';
    }
  }

  private async executar<T = unknown>(
    modo: IDBTransactionMode,
    operacao: (tabela: IDBObjectStore) => IDBRequest
  ): Promise<T> {
    if (typeof indexedDB === 'undefined') throw new Error('Este aparelho não permite guardar dados offline.');
    const banco = await new Promise<IDBDatabase>((resolve, reject) => {
      const requisicao = indexedDB.open(NOME_BANCO, 1);
      requisicao.onupgradeneeded = () => requisicao.result.createObjectStore(NOME_TABELA, { keyPath: 'id' });
      requisicao.onsuccess = () => resolve(requisicao.result);
      requisicao.onerror = () => reject(requisicao.error);
    });
    try {
      return await new Promise<T>((resolve, reject) => {
        const transacao = banco.transaction(NOME_TABELA, modo);
        const requisicao = operacao(transacao.objectStore(NOME_TABELA));
        transacao.oncomplete = () => resolve(requisicao.result as T);
        transacao.onerror = () => reject(transacao.error);
        transacao.onabort = () => reject(transacao.error);
      });
    } finally {
      banco.close();
    }
  }
}
