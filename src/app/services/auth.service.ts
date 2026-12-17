import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { UserProfile, SectorType } from '../models/user.model';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private apiUrl = `${environment.apiBaseUrl}/auth`;
  private usuarioLogado: UserProfile | null = null;

  constructor(private http: HttpClient) {}

  async login(loginInput: string, senha: string): Promise<{ success: boolean; message: string; semConexao?: boolean }> {
    const upperLogin = loginInput.trim().toUpperCase();

    try {
      const payload = { login: upperLogin, password: senha }; 
      
      const response = await firstValueFrom(this.http.post<any>(`${this.apiUrl}/login`, payload));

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
      return { success: false, message: error.error?.error || 'Erro de conexão com o servidor.', semConexao };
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