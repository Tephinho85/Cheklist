import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';

// Componentes Ionic Standalone
import { IonContent, IonInput, IonIcon, IonButton, ToastController } from '@ionic/angular';

// Ícones
import { addIcons } from 'ionicons';
import { shieldCheckmarkOutline, personOutline, lockClosedOutline, logInOutline, eyeOutline, eyeOffOutline } from 'ionicons/icons';
import { UppercaseInputDirective } from '../../directives/uppercase-input.directive';

// Serviço de Autenticação
import { AuthService } from '../../services/auth.service';
import { FilaOfflineService } from '../../services/fila-offline.service';
import { aparelhoOnline } from '../../utils/offline';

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
    IonButton
  ]
})
export class LoginPage implements OnInit {
  loginForm!: FormGroup;
  mostrarSenha = false;
  /** Nome do usuário da sessão guardada, quando é possível entrar sem internet. */
  nomeSessaoOffline = '';

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private toastController: ToastController,
    private authService: AuthService,
    private fila: FilaOfflineService
  ) {
    addIcons({ shieldCheckmarkOutline, personOutline, lockClosedOutline, logInOutline, eyeOutline, eyeOffOutline });
  }

  ngOnInit() {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required]], 
      senha: ['', [Validators.required, Validators.minLength(4)]]
    });
    if (!aparelhoOnline()) this.oferecerSessaoOffline();
  }

  /** Sem conexão com o servidor: oferece continuar com o último usuário que entrou neste aparelho. */
  private oferecerSessaoOffline(): void {
    this.nomeSessaoOffline = this.authService.sessaoSalva()?.nome || '';
  }

  continuarSemInternet(): void {
    void this.router.navigate(['/responder']);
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
    if (this.loginForm.valid) {
      const loginInput = this.loginForm.value.email;
      const senha = this.loginForm.value.senha;

      // Adicionamos o 'await' porque o serviço agora faz um pedido real à API
      const resultado = await this.authService.login(loginInput, senha);

      if (resultado.success) {
        this.router.navigate(['/cadastrar']);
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
