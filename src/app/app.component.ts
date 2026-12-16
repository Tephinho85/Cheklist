import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { 
  IonApp, 
  IonRouterOutlet, 
  IonMenu, 
  IonHeader, 
  IonContent, 
  IonList, 
  IonItem, 
  IonLabel, 
  IonMenuToggle 
} from '@ionic/angular';
import { FilaOfflineService } from './services/fila-offline.service';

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

  constructor() {
    this.fila.iniciar();
  }
}