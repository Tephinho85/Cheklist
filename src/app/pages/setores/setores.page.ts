import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  AlertController, IonBadge, IonButton, IonButtons, IonContent, IonHeader, IonIcon,
  IonInput, IonItem, IonLabel, IonList, IonMenuButton, IonModal, IonNote,
  IonTitle, IonToggle, IonToolbar, ToastController
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addOutline, businessOutline, createOutline, trashOutline } from 'ionicons/icons';
import { PRAZOS_DIAS_PADRAO, ROTULO_RESPONSAVEL_PADRAO, Setor, TITULO_RELATORIO_PADRAO } from '../../models/setor.model';
import { CRITICIDADES } from '../../models/checklist.model';
import { SetorService } from '../../services/setor.service';
import { AuthService } from '../../services/auth.service';
import { UppercaseInputDirective } from '../../directives/uppercase-input.directive';
import { normalizarTextoMaiusculo } from '../../utils/text-normalization';

@Component({
  selector: 'app-setores',
  templateUrl: './setores.page.html',
  styleUrls: ['./setores.page.scss'],
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule, UppercaseInputDirective, IonBadge, IonButton, IonButtons,
    IonContent, IonHeader, IonIcon, IonInput, IonItem, IonLabel, IonList, IonMenuButton,
    IonModal, IonNote, IonTitle, IonToggle, IonToolbar
  ]
})
export class SetoresPage implements OnInit {
  setores: Setor[] = [];
  carregando = true;
  erroCarregamento = '';
  isModalOpen = false;
  /** Nome do setor em edição (null = novo setor). */
  setorEmEdicao: string | null = null;

  readonly tituloPadrao = TITULO_RELATORIO_PADRAO;
  readonly rotuloPadrao = ROTULO_RESPONSAVEL_PADRAO;
  readonly criticidades = CRITICIDADES;

  private readonly fb = inject(FormBuilder);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly setorService = inject(SetorService);
  private readonly authService = inject(AuthService);
  private readonly toastController = inject(ToastController);
  private readonly alertController = inject(AlertController);
  private primeiraEntrada = true;

  setorForm = this.fb.group({
    nome: ['', [Validators.required, Validators.maxLength(60)]],
    tituloRelatorio: [TITULO_RELATORIO_PADRAO],
    rotuloResponsavel: [ROTULO_RESPONSAVEL_PADRAO],
    ativo: [true],
    prazosDias: this.fb.group({
      BAIXA: [PRAZOS_DIAS_PADRAO.BAIXA, this.validadoresPrazo()],
      MEDIA: [PRAZOS_DIAS_PADRAO.MEDIA, this.validadoresPrazo()],
      ALTA: [PRAZOS_DIAS_PADRAO.ALTA, this.validadoresPrazo()],
      CRITICA: [PRAZOS_DIAS_PADRAO.CRITICA, this.validadoresPrazo()]
    })
  });

  private validadoresPrazo() {
    return [Validators.required, Validators.min(0), Validators.max(365), Validators.pattern(/^\d+$/)];
  }

  constructor() {
    addIcons({ addOutline, businessOutline, createOutline, trashOutline });
  }

  /** O servidor só aceita alterações de supervisores. */
  get podeGerenciar(): boolean {
    return this.authService.getUsuarioLogado()?.accessLevel === 'SUPERVISOR';
  }

  ngOnInit(): void {
    void this.carregarSetores();
  }

  ionViewWillEnter(): void {
    if (this.primeiraEntrada) {
      this.primeiraEntrada = false;
      return;
    }
    void this.carregarSetores();
  }

  async carregarSetores(): Promise<boolean> {
    this.carregando = true;
    try {
      this.setores = await this.setorService.listar();
      this.erroCarregamento = '';
      return true;
    } catch (error: any) {
      console.error('Erro ao carregar setores:', error);
      this.setores = [];
      this.erroCarregamento = error.error?.error || 'Não foi possível carregar os setores.';
      await this.mostrarToast(this.erroCarregamento, 'danger');
      return false;
    } finally {
      this.carregando = false;
      this.changeDetector.markForCheck();
    }
  }

  abrirNovoSetor(): void {
    if (!this.podeGerenciar) return;
    this.setorEmEdicao = null;
    this.setorForm.reset({
      nome: '',
      tituloRelatorio: TITULO_RELATORIO_PADRAO,
      rotuloResponsavel: ROTULO_RESPONSAVEL_PADRAO,
      ativo: true,
      prazosDias: { ...PRAZOS_DIAS_PADRAO }
    });
    this.isModalOpen = true;
  }

  abrirEdicao(setor: Setor): void {
    if (!this.podeGerenciar) return;
    this.setorEmEdicao = setor.nome;
    this.setorForm.reset({ ...setor });
    this.isModalOpen = true;
  }

  fecharModal(): void {
    this.isModalOpen = false;
  }

  async salvarSetor(): Promise<void> {
    if (!this.podeGerenciar) return;
    if (this.setorForm.invalid) {
      this.setorForm.markAllAsTouched();
      return;
    }

    const dados = this.setorForm.getRawValue();
    const setor: Setor = {
      nome: normalizarTextoMaiusculo(dados.nome),
      tituloRelatorio: normalizarTextoMaiusculo(dados.tituloRelatorio) || TITULO_RELATORIO_PADRAO,
      rotuloResponsavel: normalizarTextoMaiusculo(dados.rotuloResponsavel) || ROTULO_RESPONSAVEL_PADRAO,
      ativo: dados.ativo ?? true,
      prazosDias: {
        BAIXA: Number(dados.prazosDias?.BAIXA),
        MEDIA: Number(dados.prazosDias?.MEDIA),
        ALTA: Number(dados.prazosDias?.ALTA),
        CRITICA: Number(dados.prazosDias?.CRITICA)
      }
    };

    try {
      if (this.setorEmEdicao) {
        await this.atualizarComConfirmacao(this.setorEmEdicao, setor);
      } else {
        await this.setorService.criar(setor);
      }
    } catch (error: any) {
      if (error?.message === 'cancelado') return;
      console.error('Erro ao salvar setor:', error);
      await this.mostrarToast(error.error?.error || 'Erro ao salvar o setor.', 'danger');
      return;
    }

    const eraEdicao = !!this.setorEmEdicao;
    this.fecharModal();
    await this.carregarSetores();
    await this.mostrarToast(eraEdicao ? 'Setor atualizado.' : 'Setor cadastrado.', 'success');
  }

  /**
   * Renomear para um setor que já existe junta os dois (checklists, usuários, gestores,
   * inspeções e OS passam para o setor de destino). Pede confirmação antes.
   */
  private async atualizarComConfirmacao(nomeAtual: string, setor: Setor): Promise<void> {
    try {
      await this.setorService.atualizar(nomeAtual, setor);
    } catch (error: any) {
      if (error?.status !== 409 || error.error?.code !== 'AREA_EXISTS') throw error;
      const confirmou = await this.confirmar(
        'Juntar setores',
        `Já existe o setor ${setor.nome}. Deseja mover tudo de ${nomeAtual} para ${setor.nome} ` +
        `(checklists, usuários, gestores, inspeções e OS) e remover ${nomeAtual}?`,
        'Juntar'
      );
      if (!confirmou) throw new Error('cancelado');
      await this.setorService.atualizar(nomeAtual, setor, true);
    }
  }

  async excluirSetor(setor: Setor): Promise<void> {
    if (!this.podeGerenciar) return;
    const confirmou = await this.confirmar(
      'Excluir setor',
      `Deseja excluir o setor ${setor.nome}? Só é possível excluir setores sem checklists, usuários ou gestores.`,
      'Excluir'
    );
    if (!confirmou) return;
    try {
      await this.setorService.excluir(setor.nome);
      await this.carregarSetores();
      await this.mostrarToast('Setor excluído.', 'success');
    } catch (error: any) {
      console.error('Erro ao excluir setor:', error);
      await this.mostrarToast(error.error?.error || 'Erro ao excluir o setor.', 'danger');
    }
  }

  private async confirmar(header: string, message: string, textoConfirmar: string): Promise<boolean> {
    const alert = await this.alertController.create({
      header,
      message,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: textoConfirmar, role: 'destructive' }
      ]
    });
    await alert.present();
    const { role } = await alert.onDidDismiss();
    return role === 'destructive';
  }

  private async mostrarToast(message: string, color: string): Promise<void> {
    const toast = await this.toastController.create({ message, color, duration: 3000, position: 'top' });
    await toast.present();
  }
}
