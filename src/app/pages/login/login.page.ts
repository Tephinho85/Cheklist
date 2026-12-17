import { Component, OnDestroy, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';

// Componentes Ionic Standalone
import { IonContent, IonInput, IonIcon, IonButton, IonSpinner, NavController, ToastController } from '@ionic/angular';

// Ícones
import { addIcons } from 'ionicons';
import { shieldCheckmarkOutline, personOutline, lockClosedOutline, logInOutline, eyeOutline, eyeOffOutline } from 'ionicons/icons';
import { UppercaseInputDirective } from '../../directives/uppercase-input.directive';

// Serviço de Autenticação
import { AuthService } from '../../services/auth.service';
import { FilaOfflineService } from '../../services/fila-offline.service';
import { aparelhoOnline } from '../../utils/offline';

/** Depois desse tempo esperando o login, avisa que o servidor pode estar iniciando. */
const AVISO_SERVIDOR_LENTO_MS = 5_000;

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    UppercaseInputDirective,
    IonContent,
    IonInput,
    IonIcon,
    IonButton,
    IonSpinner
  ]
})
export class LoginPage implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  private navController = inject(NavController);
  private toastController = inject(ToastController);
  private authService = inject(AuthService);
  private fila = inject(FilaOfflineService);

  loginForm!: FormGroup;
  mostrarSenha = false;
  /** Nome do usuário da sessão guardada, quando é possível entrar sem internet. */
  nomeSessaoOffline = '';
  /** Login em andamento: trava o botão e mostra o carregamento. */
  readonly entrando = signal(false);
  /** O login passou de alguns segundos: provavelmente a API está acordando no Render. */
  readonly servidorDemorando = signal(false);
  private temporizadorAviso?: ReturnType<typeof setTimeout>;

  constructor() {
    addIcons({ shieldCheckmarkOutline, personOutline, lockClosedOutline, logInOutline, eyeOutline, eyeOffOutline });
  }

  ngOnInit() {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required]], 
      senha: ['', [Validators.required, Validators.minLength(4)]]
    });
    if (aparelhoOnline()) this.authService.aquecerServidor();
    else this.oferecerSessaoOffline();
  }

  ngOnDestroy(): void {
    clearTimeout(this.temporizadorAviso);
  }

  /** Sem conexão com o servidor: oferece continuar com o último usuário que entrou neste aparelho. */
  private oferecerSessaoOffline(): void {
    this.nomeSessaoOffline = this.authService.sessaoSalva()?.nome || '';
  }

  // Entrar abre a tela como raiz: o botão voltar do Android não retorna ao login.
  continuarSemInternet(): void {
    void this.navController.navigateRoot('/responder');
  }

  // Mantém a regra de conversão automática para maiúsculo
  converterParaMaiusculo(event: any) {
    const valor = event.target.value;
    if (valor) {
      this.loginForm.patchValue(
        { email: valor.toUpperCase() }, 
        { emitEvent: false }
      );
    }
  }

  alternarVisibilidadeSenha(): void {
    this.mostrarSenha = !this.mostrarSenha;
  }

  async avisarContatoTi(): Promise<void> {
    const toast = await this.toastController.create({
      message: 'Para redefinir sua senha, contate o setor de TI.',
      duration: 3000,
      color: 'medium',
      position: 'top'
    });
    await toast.present();
  }

  async fazerLogin() {
    if (this.loginForm.valid && !this.entrando()) {
      const loginInput = this.loginForm.value.email;
      const senha = this.loginForm.value.senha;

      this.entrando.set(true);
      this.temporizadorAviso = setTimeout(() => this.servidorDemorando.set(true), AVISO_SERVIDOR_LENTO_MS);
      let resultado: Awaited<ReturnType<AuthService['login']>>;
      try {
        resultado = await this.authService.login(loginInput, senha);
      } finally {
        clearTimeout(this.temporizadorAviso);
        this.entrando.set(false);
        this.servidorDemorando.set(false);
      }

      if (resultado.success) {
        void this.navController.navigateRoot('/cadastrar');
        void this.fila.sincronizar();

        const toast = await this.toastController.create({
          message: resultado.message,
          duration: 2000,
          color: 'success',
          position: 'top'
        });
        await toast.present();
      } else {
        if (resultado.semConexao) this.oferecerSessaoOffline();
        const toast = await this.toastController.create({
          message: resultado.message,
          duration: 3000,
          color: 'danger',
          position: 'top'
        });
        await toast.present();
      }
    }
  }
}
