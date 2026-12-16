import { AfterViewInit, Component, ElementRef, EventEmitter, Input, OnDestroy, Output, ViewChild } from '@angular/core';
import { IonButton } from '@ionic/angular';

/** Largura máxima da imagem guardada: mantém a assinatura bem abaixo do limite de 200 KB da API. */
const LARGURA_EXPORTADA = 600;

/** Quadro para assinar com o dedo, caneta ou mouse. Emite a assinatura em PNG (data URL) ou null. */
@Component({
  selector: 'app-assinatura',
  standalone: true,
  imports: [IonButton],
  template: `
    <div class="quadro" [class.obrigatoria]="obrigatoria && vazia">
      <canvas #canvas
        (pointerdown)="iniciar($event)"
        (pointermove)="desenhar($event)"
        (pointerup)="terminar($event)"
        (pointercancel)="terminar($event)"
        (pointerleave)="terminar($event)"></canvas>
      @if (vazia) {
        <span class="dica">Assine aqui</span>
      }
      <div class="linha"></div>
    </div>
    <div class="acoes">
      <span class="nome">{{ nome }}</span>
      <ion-button type="button" fill="clear" size="small" color="medium" (click)="limpar()" [disabled]="vazia">
        Limpar assinatura
      </ion-button>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .quadro {
      position: relative;
      height: 170px;
      border: 1px dashed #9aa0a6;
      border-radius: 8px;
      background: #fff;
      overflow: hidden;
    }
    .quadro.obrigatoria { border-color: var(--ion-color-danger, #eb445a); }
    canvas { width: 100%; height: 100%; touch-action: none; display: block; cursor: crosshair; }
    .dica {
      position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
      color: #b0b4ba; font-size: 1rem; pointer-events: none;
    }
    .linha {
      position: absolute; left: 16px; right: 16px; bottom: 34px;
      border-bottom: 1px solid #d0d3d8; pointer-events: none;
    }
    .acoes { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .nome { font-size: 0.8rem; color: var(--ion-color-medium, #92949c); }
  `]
})
export class AssinaturaComponent implements AfterViewInit, OnDestroy {
  @ViewChild('canvas', { static: true }) private canvasRef!: ElementRef<HTMLCanvasElement>;
  @Input() nome = '';
  @Input() obrigatoria = false;
  /** PNG em data URL quando há traço; null quando o quadro é limpo. */
  @Output() alterada = new EventEmitter<string | null>();

  vazia = true;
  private desenhando = false;
  private ultimoPonto: { x: number; y: number } | null = null;
  private observador?: ResizeObserver;

  ngAfterViewInit(): void {
    this.ajustarTamanho();
    if (typeof ResizeObserver !== 'undefined') {
      this.observador = new ResizeObserver(() => this.ajustarTamanho());
      this.observador.observe(this.canvasRef.nativeElement);
    }
  }

  ngOnDestroy(): void {
    this.observador?.disconnect();
  }

  limpar(): void {
    const canvas = this.canvasRef.nativeElement;
    canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    const estavaPreenchida = !this.vazia;
    this.vazia = true;
    if (estavaPreenchida) this.alterada.emit(null);
  }

  iniciar(evento: PointerEvent): void {
    evento.preventDefault();
    this.canvasRef.nativeElement.setPointerCapture?.(evento.pointerId);
    this.desenhando = true;
    this.ultimoPonto = this.ponto(evento);
    this.tracar(this.ultimoPonto, { x: this.ultimoPonto.x + 0.1, y: this.ultimoPonto.y + 0.1 });
  }

  desenhar(evento: PointerEvent): void {
    if (!this.desenhando || !this.ultimoPonto) return;
    evento.preventDefault();
    const atual = this.ponto(evento);
    this.tracar(this.ultimoPonto, atual);
    this.ultimoPonto = atual;
  }

  terminar(evento: PointerEvent): void {
    if (!this.desenhando) return;
    this.desenhando = false;
    this.ultimoPonto = null;
    this.canvasRef.nativeElement.releasePointerCapture?.(evento.pointerId);
    this.vazia = false;
    this.alterada.emit(this.exportar());
  }

  private tracar(de: { x: number; y: number }, ate: { x: number; y: number }): void {
    const contexto = this.canvasRef.nativeElement.getContext('2d');
    if (!contexto) return;
    const escala = window.devicePixelRatio || 1;
    contexto.strokeStyle = '#10213a';
    contexto.lineWidth = 2.2 * escala;
    contexto.lineCap = 'round';
    contexto.lineJoin = 'round';
    contexto.beginPath();
    contexto.moveTo(de.x * escala, de.y * escala);
    contexto.lineTo(ate.x * escala, ate.y * escala);
    contexto.stroke();
  }

  private ponto(evento: PointerEvent): { x: number; y: number } {
    const area = this.canvasRef.nativeElement.getBoundingClientRect();
    return { x: evento.clientX - area.left, y: evento.clientY - area.top };
  }

  /** Redimensionar apaga o canvas; por isso só ajusta enquanto ainda não há assinatura. */
  private ajustarTamanho(): void {
    const canvas = this.canvasRef.nativeElement;
    const area = canvas.getBoundingClientRect();
    if (!area.width || !area.height || !this.vazia) return;
    const escala = window.devicePixelRatio || 1;
    canvas.width = Math.round(area.width * escala);
    canvas.height = Math.round(area.height * escala);
  }

  private exportar(): string {
    const origem = this.canvasRef.nativeElement;
    const proporcao = Math.min(1, LARGURA_EXPORTADA / origem.width);
    const destino = document.createElement('canvas');
    destino.width = Math.max(1, Math.round(origem.width * proporcao));
    destino.height = Math.max(1, Math.round(origem.height * proporcao));
    destino.getContext('2d')?.drawImage(origem, 0, 0, destino.width, destino.height);
    return destino.toDataURL('image/png');
  }
}
