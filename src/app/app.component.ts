import { Component, ViewChild, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import {
  IonApp,
  IonRouterOutlet,
  IonMenu,
  IonHeader,
  IonContent,
  IonList,
  IonItem,
  IonLabel,
  IonMenuToggle,
  Platform,
  ToastController
} from '@ionic/angular';
import { FilaOfflineService } from './services/fila-offline.service';

/** Tempo para o segundo toque no botão voltar fechar o app (e duração do aviso). */
const INTERVALO_SAIR_MS = 2000;

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  standalone: true,
  imports: [
    RouterLink,
    IonApp,
    IonRouterOutlet,
    IonMenu,
    IonHeader,
    IonContent,
    IonList,
    IonItem,
    IonLabel,
    IonMenuToggle
  ],
})
export class AppComponent {
  /** Fila de gravações feitas sem internet; começa a sincronizar assim que o app abre. */
  readonly fila = inject(FilaOfflineService);
  private readonly platform = inject(Platform);
  private readonly toastController = inject(ToastController);

  @ViewChild(IonRouterOutlet) private routerOutlet?: IonRouterOutlet;
  private ultimoToqueVoltar = 0;

  constructor() {
    this.fila.iniciar();
    this.configurarBotaoVoltar();
  }

  /**
   * Botão voltar do Android: o Ionic fecha modais e o menu e volta para a página anterior;
   * quando não há para onde voltar, o primeiro toque avisa e o segundo (em até 2 s) fecha o app.
   */
  private configurarBotaoVoltar(): void {
    if (!Capacitor.isNativePlatform()) return;
    // Com um listener registrado, o Capacitor repassa o voltar ao Ionic em vez de só
    // voltar o histórico do WebView (que nunca fecha o app).
    void App.addListener('backButton', () => undefined);
    // Prioridade -1: roda depois de modais (100), menu (99) e navegação (0).
    this.platform.backButton.subscribeWithPriority(-1, () => {
      if (this.routerOutlet?.canGoBack()) return;
      void this.voltarSemPaginaAnterior();
    });
  }

  private async voltarSemPaginaAnterior(): Promise<void> {
    const agora = Date.now();
    if (agora - this.ultimoToqueVoltar < INTERVALO_SAIR_MS) {
      await App.exitApp();
      return;
    }
    this.ultimoToqueVoltar = agora;
    const toast = await this.toastController.create({
      message: 'Toque em voltar novamente para sair do aplicativo.',
      duration: INTERVALO_SAIR_MS,
      position: 'bottom'
    });
    await toast.present();
  }
}
