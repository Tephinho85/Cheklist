import {
  AfterViewInit, ChangeDetectorRef, Component, ElementRef, EventEmitter, OnDestroy, Output, ViewChild, inject
} from '@angular/core';
import { IonButton, IonInput, IonItem, IonLabel, IonNote } from '@ionic/angular';

/** API de leitura de códigos do navegador (Chrome/WebView no Android). */
interface CodigoDetectado { rawValue: string }
interface DetectorDeCodigos { detect(fonte: HTMLVideoElement): Promise<CodigoDetectado[]> }
type ConstrutorDetector = new (opcoes: { formats: string[] }) => DetectorDeCodigos;

/**
 * Lê o QR da etiqueta do equipamento pela câmera. Onde o navegador não tem leitor
 * (ex.: app Windows) ou a câmera não abre, a TAG pode ser digitada.
 */
@Component({
  selector: 'app-leitor-qr',
  standalone: true,
  imports: [IonButton, IonInput, IonItem, IonLabel, IonNote],
  template: `
    @if (cameraDisponivel) {
      <div class="video-box">
        <video #video playsinline muted></video>
        <div class="mira" aria-hidden="true"></div>
      </div>
      <ion-note color="medium">Aponte a câmera para o QR da etiqueta do equipamento.</ion-note>
    } @else {
      <ion-note color="medium">{{ aviso }}</ion-note>
    }

    <ion-item class="manual">
      <ion-label position="stacked">Ou digite a TAG do equipamento</ion-label>
      <ion-input #campoTag placeholder="Ex.: EMP-03" autocapitalize="characters"
        (keyup.enter)="confirmarManual(campoTag.value)"></ion-input>
    </ion-item>
    <ion-button expand="block" (click)="confirmarManual(campoTag.value)">Confirmar TAG</ion-button>
  `,
  styles: [`
    .video-box { position: relative; width: 100%; max-height: 60vh; overflow: hidden; border-radius: 8px; background: #000; }
    video { display: block; width: 100%; max-height: 60vh; object-fit: cover; }
    .mira { position: absolute; inset: 20%; border: 3px solid rgba(255, 255, 255, 0.85); border-radius: 12px; }
    ion-note { display: block; margin: 10px 0; }
    .manual { margin-top: 12px; }
  `]
})
export class LeitorQrComponent implements AfterViewInit, OnDestroy {
  @Output() lido = new EventEmitter<string>();
  @ViewChild('video') private videoRef?: ElementRef<HTMLVideoElement>;

  cameraDisponivel = false;
  aviso = 'Este aparelho não lê QR pelo app. Digite a TAG que aparece na etiqueta.';

  private readonly changeDetector = inject(ChangeDetectorRef);
  private stream: MediaStream | null = null;
  private temporizador?: ReturnType<typeof setTimeout>;
  private encerrado = false;

  constructor() {
    const Detector = (globalThis as any).BarcodeDetector as ConstrutorDetector | undefined;
    this.cameraDisponivel = !!Detector && !!navigator.mediaDevices?.getUserMedia;
  }

  async ngAfterViewInit(): Promise<void> {
    if (!this.cameraDisponivel) return;
    const Detector = (globalThis as any).BarcodeDetector as ConstrutorDetector;
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      if (this.encerrado) return this.pararCamera();
      const video = this.videoRef!.nativeElement;
      video.srcObject = this.stream;
      await video.play();
      this.procurar(new Detector({ formats: ['qr_code'] }), video);
    } catch (error) {
      console.error('Não foi possível abrir a câmera para ler o QR:', error);
      this.pararCamera();
      this.cameraDisponivel = false;
      this.aviso = 'Não foi possível abrir a câmera (verifique a permissão do app). Digite a TAG da etiqueta.';
      this.changeDetector.markForCheck();
    }
  }

  ngOnDestroy(): void {
    this.encerrado = true;
    this.pararCamera();
  }

  confirmarManual(valor: string | number | null | undefined): void {
    const tag = String(valor ?? '').trim();
    if (tag) this.emitir(tag);
  }

  private procurar(detector: DetectorDeCodigos, video: HTMLVideoElement): void {
    this.temporizador = setTimeout(async () => {
      if (this.encerrado) return;
      try {
        const codigos = await detector.detect(video);
        const texto = codigos.find(codigo => codigo.rawValue?.trim())?.rawValue.trim();
        if (texto) return this.emitir(texto);
      } catch {
        // Quadro ainda não disponível; tenta de novo.
      }
      this.procurar(detector, video);
    }, 250);
  }

  private emitir(texto: string): void {
    this.encerrado = true;
    this.pararCamera();
    this.lido.emit(texto);
  }

  private pararCamera(): void {
    if (this.temporizador) clearTimeout(this.temporizador);
    this.stream?.getTracks().forEach(track => track.stop());
    this.stream = null;
  }
}
