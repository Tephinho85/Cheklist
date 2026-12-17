import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom, retry, throwError, timeout, timer } from 'rxjs';
import { UserProfile, SectorType } from '../models/user.model';
import { environment } from '../../environments/environment';
import { aparelhoOnline } from '../utils/offline';

/**
 * No plano gratuito do Render a API dorme após ~15 min sem uso e leva até ~1 min para acordar.
 * O login espera esse tempo todo e repete a tentativa enquanto o Render responde "acordando".
 */
const TEMPO_LIMITE_LOGIN_MS = 90_000;
const INTERVALO_NOVA_TENTATIVA_MS = 3_000;
const MAXIMO_NOVAS_TENTATIVAS = 10;

/** Respostas que o Render dá enquanto a API ainda está iniciando (ou falha momentânea de rede). */
function servidorAindaIniciando(error: any): boolean {
  const status = error?.status;
  return status === 502 || status === 503 || status === 504 || (status === 0 && aparelhoOnline());
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private http = inject(HttpClient);

  private apiUrl = `${environment.apiBaseUrl}/auth`;
  private usuarioLogado: UserProfile | null = null;

  /**
   * Acorda a API em segundo plano (ao abrir a tela de login), para que ela já esteja
   * pronta quando o usuário terminar de digitar. A resposta e os erros são ignorados.
   */
  aquecerServidor(): void {
    this.http.get(`${environment.apiBaseUrl}/health`).pipe(timeout(TEMPO_LIMITE_LOGIN_MS))
      .subscribe({ error: () => undefined });
  }

  async login(loginInput: string, senha: string): Promise<{ success: boolean; message: string; semConexao?: boolean }> {
    const upperLogin = loginInput.trim().toUpperCase();

    try {
      const payload = { login: upperLogin, password: senha }; 
      
      const response = await firstValueFrom(this.http.post<any>(`${this.apiUrl}/login`, payload).pipe(
        retry({
          count: MAXIMO_NOVAS_TENTATIVAS,
          delay: error => servidorAindaIniciando(error) ? timer(INTERVALO_NOVA_TENTATIVA_MS) : throwError(() => error)
        }),
        timeout(TEMPO_LIMITE_LOGIN_MS)
      ));

      if (response && response.token) {
        this.usuarioLogado = response.user;
        localStorage.setItem('token', response.token);
        localStorage.setItem('screen_permissions', JSON.stringify(response.user?.permissions || []));
        localStorage.setItem('user_profile', JSON.stringify(response.user));
        
        return { success: true, message: 'Login realizado com sucesso!' };
      } else {
        return { success: false, message: response.message || 'Credenciais inválidas.' };
      }
    } catch (error: any) {
      console.error('Erro na API:', error);
      const semConexao = !error?.status || error.status === 0 || error.status >= 502;
      const message = error?.name === 'TimeoutError'
        ? 'O servidor não respondeu a tempo. Verifique a internet e tente novamente.'
        : error.error?.error || 'Erro de conexão com o servidor.';
      return { success: false, message, semConexao };
    }
  }

  getUsuarioLogado(): UserProfile | null {
    if (!this.usuarioLogado) {
      try {
        const saved = JSON.parse(localStorage.getItem('user_profile') || 'null');
        if (saved && typeof saved.id === 'string') this.usuarioLogado = saved;
      } catch {
        localStorage.removeItem('user_profile');
      }
    }
    return this.usuarioLogado;
  }

  ehSupervisor(): boolean {
    return this.getUsuarioLogado()?.accessLevel === 'SUPERVISOR';
  }

  /** Só o ADMIN vê todos os setores; os demais (supervisores inclusive) ficam nos setores do cadastro. */
  veTodosSetores(): boolean {
    return this.getUsuarioLogado()?.login === 'ADMIN';
  }

  /** Setor principal e setores adicionais do usuário logado (nomes em maiúsculas, sem repetição). */
  setoresDoUsuario(): string[] {
    const usuario = this.getUsuarioLogado();
    const setores = [usuario?.setor, ...(usuario?.setoresAdicionais || [])]
      .map(setor => (setor || '').trim().toLocaleUpperCase('pt-BR'))
      .filter(Boolean);
    return [...new Set(setores)];
  }

  /**
   * Sessão guardada neste aparelho (último login). Permite abrir o app sem internet;
   * os envios ao servidor voltam a funcionar com um novo login, se o token tiver expirado.
   */
  sessaoSalva(): UserProfile | null {
    return localStorage.getItem('token') ? this.getUsuarioLogado() : null;
  }

  temPermissao(permission: string): boolean {
    const user = this.getUsuarioLogado();
    if (user?.login?.trim().toUpperCase() === 'ADMIN') return true;
    const permissions = user?.permissions;
    if (permissions) return permissions.includes(permission);
    try {
      const saved = JSON.parse(localStorage.getItem('screen_permissions') || '[]');
      return Array.isArray(saved) && saved.includes(permission);
    } catch {
      return false;
    }
  }

  atualizarPermissoesDoUsuario(userId: string, permissions: string[]): void {
    const user = this.getUsuarioLogado();
    if (!user || user.id !== userId) return;
    this.usuarioLogado = { ...user, permissions };
    localStorage.setItem('screen_permissions', JSON.stringify(permissions));
    localStorage.setItem('user_profile', JSON.stringify(this.usuarioLogado));
  }

  // Deixei o mock provisório na assinatura apenas para não quebrar a tela de checklists
  validarAssinaturaResponsavel(loginResponsavel: string, senha: string, setorRequerido: SectorType) {
    return { success: false, message: 'Validação em manutenção (migrando para API).' };
  }

  logout() {
    this.usuarioLogado = null;
    localStorage.removeItem('token');
    localStorage.removeItem('screen_permissions');
    localStorage.removeItem('user_profile');
  }
}