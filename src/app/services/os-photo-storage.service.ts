import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { FilaOfflineService } from './fila-offline.service';
import { comTempoLimite, exigirConexao } from '../utils/offline';

export type TipoFotoOs = 'antes' | 'depois';

/**
 * Fotos da OS guardadas no servidor (antes = evidência da não conformidade,
 * depois = correção). Fotos antigas, gravadas só no aparelho (IndexedDB),
 * continuam sendo lidas como alternativa.
 */
@Injectable({ providedIn: 'root' })
export class OsPhotoStorageService {
  private readonly apiUrl = environment.apiBaseUrl;
  private readonly http = inject(HttpClient);
  private readonly fila = inject(FilaOfflineService);
  private readonly databaseName = 'app-checklist-os';
  private readonly storeName = 'fotos';

  private getHeaders(contentType?: string): HttpHeaders {
    const token = localStorage.getItem('token') || '';
    const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
    if (contentType) headers['Content-Type'] = contentType;
    return new HttpHeaders(headers);
  }

  private url(osId: string, tipo: TipoFotoOs): string {
    return `${this.apiUrl}/service-orders/${encodeURIComponent(osId)}/photos/${tipo}`;
  }

  /** Reduz a foto (máx. 1600 px, JPEG) e envia ao servidor. */
  async enviar(osId: string, tipo: TipoFotoOs, arquivo: Blob): Promise<void> {
    exigirConexao();
    const imagem = await this.comprimir(arquivo);
    await firstValueFrom(
      this.http.put(this.url(osId, tipo), imagem, { headers: this.getHeaders(imagem.type || 'image/jpeg') })
        .pipe(comTempoLimite(60000))
    );
  }

  /** Guarda a foto (já reduzida) no aparelho para enviar depois da OS, quando a internet voltar. */
  async enfileirar(osId: string, tipo: TipoFotoOs, arquivo: Blob, descricao: string): Promise<void> {
    const imagem = await this.comprimir(arquivo);
    await this.fila.adicionar('FOTO_OS', descricao, { osId, tipo }, imagem);
  }

  /** Busca a foto no servidor; se não houver, tenta a cópia antiga do aparelho. */
  async obter(osId: string, tipo: TipoFotoOs): Promise<Blob | null> {
    try {
      return await firstValueFrom(
        this.http.get(this.url(osId, tipo), { headers: this.getHeaders(), responseType: 'blob' })
      );
    } catch (error: any) {
      if (error?.status !== 404) throw error;
    }
    return this.obterLocal(`${osId}-${tipo}`).catch(() => null);
  }

  /** Remove a cópia antiga do aparelho (no servidor, a foto é apagada junto com a OS). */
  async removerLocal(id: string): Promise<void> {
    const database = await this.abrirBanco();
    try {
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction(this.storeName, 'readwrite');
        transaction.objectStore(this.storeName).delete(id);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
      });
    } finally {
      database.close();
    }
  }

  private async obterLocal(id: string): Promise<Blob | null> {
    if (typeof indexedDB === 'undefined') return null;
    const database = await this.abrirBanco();
    try {
      return await new Promise<Blob | null>((resolve, reject) => {
        const request = database.transaction(this.storeName, 'readonly').objectStore(this.storeName).get(id);
        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => reject(request.error);
      });
    } finally {
      database.close();
    }
  }

  private abrirBanco(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.databaseName, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(this.storeName);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  private async comprimir(arquivo: Blob): Promise<Blob> {
    if (!arquivo.type.startsWith('image/')) {
      throw new Error('Selecione um arquivo de imagem.');
    }

    try {
      const imagem = await createImageBitmap(arquivo);
      const escala = Math.min(1, 1600 / Math.max(imagem.width, imagem.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(imagem.width * escala);
      canvas.height = Math.round(imagem.height * escala);
      const contexto = canvas.getContext('2d');
      if (!contexto) return arquivo;
      contexto.drawImage(imagem, 0, 0, canvas.width, canvas.height);
      imagem.close();
      return await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Não foi possível processar a imagem.')), 'image/jpeg', 0.78);
      });
    } catch {
      return arquivo;
    }
  }
}
