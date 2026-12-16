import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class OsNotificationService {
  private readonly http = inject(HttpClient);

  async reenviarNotificacao(solicitacaoId: string): Promise<void> {
    const token = localStorage.getItem('token') || '';
    const headers = new HttpHeaders({ 'Authorization': `Bearer ${token}` });
    await firstValueFrom(
      this.http.post(
        `${environment.apiBaseUrl}/service-orders/${encodeURIComponent(solicitacaoId)}/notifications/retry`,
        {},
        { headers }
      )
    );
  }
}
