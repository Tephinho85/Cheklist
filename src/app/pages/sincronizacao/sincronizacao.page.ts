import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import {
  AlertController, IonBadge, IonButton, IonButtons, IonContent, IonHeader, IonItem, IonLabel, IonList,
  IonMenuButton, IonNote, IonSpinner, IonTitle, IonToolbar, ToastController
} from '@ionic/angular';
import { FilaOfflineService, PendenciaOffline } from '../../services/fila-offline.service';

/** Pendências gravadas sem internet: envio manual, nova tentativa e descarte das recusadas. */
@Component({
  selector: 'app-sincronizacao',
  standalone: true,
  imports: [
    DatePipe, IonBadge, IonButton, IonButtons, IonContent, IonHeader, IonItem, IonLabel, IonList,
    IonMenuButton, IonNote, IonSpinner, IonTitle, IonToolbar
  ],
  templateUrl: './sincronizacao.page.html',
  styleUrls: ['./sincronizacao.page.scss']
})
export class SincronizacaoPage implements OnInit {
  readonly fila = inject(FilaOfflineService);
  private readonly alertController = inject(AlertController);
  private readonly toastController = inject(ToastController);
  // O app não usa zone.js: o que muda depois de um await só aparece na tela com markForCheck().
  private readonly changeDetector = inject(ChangeDetectorRef);

  pendencias: PendenciaOffline[] = [];
  carregando = true;

  readonly rotulos: Record<PendenciaOffline['tipo'], string> = {
    INSPECAO: 'Inspeção',
    OS: 'Ordem de serviço',
    FOTO_OS: 'Foto da OS'
  };

  async ngOnInit(): Promise<void> {
    await this.recarregar();
  }

  async ionViewWillEnter(): Promise<void> {
    await this.recarregar();
  }

  async recarregar(): Promise<void> {
    this.carregando = true;
    try {
      this.pendencias = await this.fila.listar();
    } catch (error) {
      console.error('Erro ao ler pendências:', error);
      this.pendencias = [];
    } finally {
      this.carregando = false;
      this.changeDetector.markForCheck();
    }
  }

  async sincronizarAgora(): Promise<void> {
    const resultado = await this.fila.sincronizar();
    await this.recarregar();
    await this.avisar(
      resultado.mensagem ||
      (resultado.enviadas ? `${resultado.enviadas} pendência(s) enviada(s).` : 'Nada para enviar.') +
      (resultado.comErro ? ` ${resultado.comErro} recusada(s) pelo servidor.` : ''),
      resultado.mensagem || resultado.comErro ? 'warning' : 'success'
    );
  }

  async tentarNovamente(pendencia: PendenciaOffline): Promise<void> {
    await this.fila.tentarNovamente(pendencia.id);
    await this.recarregar();
  }

  async confirmarDescarte(pendencia: PendenciaOffline): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Descartar pendência?',
      message: `${pendencia.descricao}. Ela será apagada do aparelho e não irá para o servidor.`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Descartar',
          role: 'destructive',
          handler: () => {
            void this.fila.descartar(pendencia.id).then(() => this.recarregar());
          }
        }
      ]
    });
    await alert.present();
  }

  private async avisar(message: string, color: string): Promise<void> {
    const toast = await this.toastController.create({ message, color, duration: 3500, position: 'top' });
    await toast.present();
  }
}
