import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';

export interface UsuarioCadastro {
  id: string;
  login: string;
  nome: string;
  setor: string;
  perfil: 'TITULAR' | 'AUXILIAR';
  nivelAcesso: 'OPERADOR' | 'SUPERVISOR';
  podeAssinar: boolean;
  permissoes: string[];
  ativo: boolean;
}

export interface DadosUsuarioCadastro extends Omit<UsuarioCadastro, 'id'> {
  senha?: string;
}

@Injectable({ providedIn: 'root' })
export class UserAdminService {
  private readonly apiUrl = `${environment.apiBaseUrl}/users`;
  private readonly http = inject(HttpClient);

  private getHeaders(): HttpHeaders {
    const token = localStorage.getItem('token') || '';
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }

  async listar(): Promise<UsuarioCadastro[]> {
    const rows = await firstValueFrom(
      this.http.get<any[]>(this.apiUrl, { headers: this.getHeaders() })
    );
    return rows.map(row => ({
      id: row.id,
      login: row.login,
      nome: row.name,
      setor: row.area,
      perfil: row.signature_profile,
      nivelAcesso: row.access_level,
      podeAssinar: row.can_sign,
      permissoes: Array.isArray(row.screen_permissions) ? row.screen_permissions : [],
      ativo: row.active
    }));
  }

  async criar(usuario: DadosUsuarioCadastro): Promise<UsuarioCadastro> {
    const row = await firstValueFrom(
      this.http.post<any>(this.apiUrl, this.paraApi(usuario), { headers: this.getHeaders() })
    );
    return this.fromApi(row);
  }

  async atualizar(id: string, usuario: DadosUsuarioCadastro): Promise<UsuarioCadastro> {
    const row = await firstValueFrom(
      this.http.put<any>(
        `${this.apiUrl}/${encodeURIComponent(id)}`,
        this.paraApi(usuario),
        { headers: this.getHeaders() }
      )
    );
    return this.fromApi(row);
  }

  async excluir(id: string): Promise<void> {
    await firstValueFrom(
      this.http.delete<void>(`${this.apiUrl}/${encodeURIComponent(id)}`, { headers: this.getHeaders() })
    );
  }

  private paraApi(usuario: DadosUsuarioCadastro): Record<string, unknown> {
    return {
      login: usuario.login,
      name: usuario.nome,
      area: usuario.setor,
      signature_profile: usuario.perfil,
      access_level: usuario.nivelAcesso,
      can_sign: usuario.podeAssinar,
      screen_permissions: usuario.permissoes,
      active: usuario.ativo,
      ...(usuario.senha ? { password: usuario.senha } : {})
    };
  }

  private fromApi(row: any): UsuarioCadastro {
    return {
      id: row.id,
      login: row.login,
      nome: row.name,
      setor: row.area,
      perfil: row.signature_profile,
      nivelAcesso: row.access_level,
      podeAssinar: row.can_sign,
      permissoes: Array.isArray(row.screen_permissions) ? row.screen_permissions : [],
      ativo: row.active
    };
  }
}
