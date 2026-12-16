import { HttpErrorResponse } from '@angular/common/http';
import { MonoTypeOperatorFunction, timeout } from 'rxjs';

/** Tempo máximo de uma gravação antes de o app considerar que está sem conexão. */
export const TEMPO_LIMITE_GRAVACAO_MS = 20000;

/** Erro lançado sem nem tentar a requisição, quando o aparelho já sabe que está sem rede. */
export class ErroSemConexao extends Error {
  constructor() {
    super('Sem conexão com a internet.');
    this.name = 'ErroSemConexao';
  }
}

export function aparelhoOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

export function exigirConexao(): void {
  if (!aparelhoOnline()) throw new ErroSemConexao();
}

/**
 * Falha de rede (sem internet, servidor fora do ar ou tempo esgotado), em que vale guardar
 * a gravação no aparelho. Erros de validação da API (400, 403, 404...) não entram aqui.
 */
export function ehFalhaDeConexao(error: unknown): boolean {
  if (error instanceof ErroSemConexao) return true;
  const nome = (error as { name?: string } | null)?.name;
  if (nome === 'TimeoutError' || nome === 'ErroSemConexao') return true;
  if (error instanceof HttpErrorResponse || (error && typeof (error as any).status === 'number')) {
    const status = (error as HttpErrorResponse).status;
    return status === 0 || status === 502 || status === 503 || status === 504;
  }
  return false;
}

export function comTempoLimite<T>(ms = TEMPO_LIMITE_GRAVACAO_MS): MonoTypeOperatorFunction<T> {
  return timeout<T, T>({ first: ms });
}

function usuarioAtualId(): string {
  try {
    return JSON.parse(localStorage.getItem('user_profile') || 'null')?.id || 'anonimo';
  } catch {
    return 'anonimo';
  }
}

function chaveCache(chave: string): string {
  return `offline-cache:${usuarioAtualId()}:${chave}`;
}

export function lerCacheOffline<T>(chave: string): T | null {
  try {
    const salvo = localStorage.getItem(chaveCache(chave));
    return salvo ? (JSON.parse(salvo).dados as T) : null;
  } catch {
    return null;
  }
}

export function gravarCacheOffline(chave: string, dados: unknown): void {
  try {
    localStorage.setItem(chaveCache(chave), JSON.stringify({ salvoEm: new Date().toISOString(), dados }));
  } catch (error) {
    // Armazenamento cheio: o app continua funcionando, só não terá a cópia para uso sem internet.
    console.warn(`Não foi possível guardar "${chave}" para uso sem internet:`, error);
  }
}

/**
 * Busca na API e guarda uma cópia no aparelho. Sem conexão, devolve a última cópia guardada
 * (do mesmo usuário); se não houver cópia, repassa o erro.
 */
export async function comCacheOffline<T>(chave: string, buscar: () => Promise<T>): Promise<T> {
  try {
    exigirConexao();
    const dados = await buscar();
    gravarCacheOffline(chave, dados);
    return dados;
  } catch (error) {
    if (!ehFalhaDeConexao(error)) throw error;
    const copia = lerCacheOffline<T>(chave);
    if (copia === null) throw error;
    return copia;
  }
}
