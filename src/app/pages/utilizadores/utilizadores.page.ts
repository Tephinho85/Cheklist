import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  AlertController, IonBadge, IonButton, IonButtons, IonCheckbox, IonContent, IonHeader, IonIcon,
  IonInput, IonItem, IonLabel, IonList, IonMenuButton, IonModal, IonNote, IonSelect, IonSelectOption,
  IonTitle, IonToggle, IonToolbar, ToastController
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addOutline, createOutline, powerOutline, personOutline, trashOutline } from 'ionicons/icons';
import { UppercaseInputDirective } from '../../directives/uppercase-input.directive';
import { normalizarTextoMaiusculo } from '../../utils/text-normalization';
import { AuthService } from '../../services/auth.service';
import { SetorService } from '../../services/setor.service';
import { DadosUsuarioCadastro, UserAdminService, UsuarioCadastro } from '../../services/user-admin.service';

interface PermissaoCadastro {
  grupo: string;
  editar: string;
  excluir: string;
}

@Component({
  selector: 'app-utilizadores',
  templateUrl: './utilizadores.page.html',
  styleUrls: ['./utilizadores.page.scss'],
  standalone: true,
  imports: [
    ReactiveFormsModule,
    UppercaseInputDirective,
    IonBadge,
    IonButton,
    IonButtons,
    IonCheckbox,
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonItem,
    IonLabel,
    IonList,
    IonMenuButton,
    IonModal,
    IonNote,
    IonSelect,
    IonSelectOption,
    IonTitle,
    IonToggle,
    IonToolbar
  ]
})
export class UtilizadoresPage implements OnInit {
  utilizadores: UsuarioCadastro[] = [];
  isModalOpen = false;
  userForm!: FormGroup;
  isEditing = false;
  currentUserId: string | null = null;
  erroCarregamento = '';

  readonly permissoesCadastro: PermissaoCadastro[] = [
    { grupo: 'Checklist', editar: 'EDITAR_CHECKLIST', excluir: 'EXCLUIR_CHECKLIST' },
    { grupo: 'Gestores por área', editar: 'EDITAR_GESTOR', excluir: 'EXCLUIR_GESTOR' },
    { grupo: 'Usuários', editar: 'EDITAR_USUARIO', excluir: 'EXCLUIR_USUARIO' },
    { grupo: 'Ordens de Serviço', editar: 'EDITAR_OS', excluir: 'EXCLUIR_OS' },
    { grupo: 'Equipamentos', editar: 'EDITAR_EQUIPAMENTO', excluir: 'EXCLUIR_EQUIPAMENTO' },
    { grupo: 'Planos preventivos', editar: 'EDITAR_PREVENTIVA', excluir: 'EXCLUIR_PREVENTIVA' }
  ];

  readonly acessosTelas = [
    { chave: 'RESPONDER_CHECKLIST', rotulo: 'Responder checklist' },
    { chave: 'CADASTRAR_CHECKLIST', rotulo: 'Cadastrar checklist' },
    { chave: 'GESTORES_AREA', rotulo: 'Gestores por área' },
    { chave: 'ORDENS_SERVICO', rotulo: 'Ordens de Serviço' },
    { chave: 'GERENCIAR_USUARIOS', rotulo: 'Gerenciar usuários' },
    { chave: 'EQUIPAMENTOS', rotulo: 'Equipamentos (cadastrar e bloquear)' },
    { chave: 'LIBERAR_EQUIPAMENTO', rotulo: 'Liberar equipamento bloqueado' },
    { chave: 'PREVENTIVA', rotulo: 'Manutenção preventiva (cadastrar planos)' },
    { chave: 'INDICADORES_MANUTENCAO', rotulo: 'Indicadores de manutenção (MTBF/MTTR)' },
    { chave: 'DASHBOARD_METAS', rotulo: 'Visualizar Dashboard (sem ações de edição/exclusão)' }
  ];

  private readonly fb = inject(FormBuilder);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly toastController = inject(ToastController);
  private readonly alertController = inject(AlertController);
  private readonly authService = inject(AuthService);
  private readonly userService = inject(UserAdminService);
  private readonly setorService = inject(SetorService);
  setoresDisponiveis: string[] = [];
  /** Opções para "outros setores" (o principal é retirado na tela). */
  setoresAdicionaisDisponiveis: string[] = [];

  constructor() {
    addIcons({ addOutline, createOutline, powerOutline, personOutline, trashOutline });
  }

  get podeCriarUsuario(): boolean {
    return this.ehSupervisor && this.authService.temPermissao('GERENCIAR_USUARIOS');
  }

  get podeEditarUsuario(): boolean {
    return this.ehSupervisor && this.authService.temPermissao('EDITAR_USUARIO');
  }

  get podeExcluirUsuario(): boolean {
    return this.ehSupervisor && this.authService.temPermissao('EXCLUIR_USUARIO');
  }

  private get ehSupervisor(): boolean {
    return this.authService.getUsuarioLogado()?.accessLevel === 'SUPERVISOR';
  }

  get usuarioLogadoId(): string | null {
    return this.authService.getUsuarioLogado()?.id || null;
  }

  async ngOnInit(): Promise<void> {
    this.initForm();
    void this.carregarSetores();
    await this.carregarUtilizadores();
  }

  initForm(): void {
    this.userForm = this.fb.group({
      login: ['', Validators.required],
      nome: ['', Validators.required],
      setor: ['', Validators.required],
      setoresAdicionais: [[] as string[]],
      perfil: ['TITULAR', Validators.required],
      nivelAcesso: ['OPERADOR', Validators.required],
      senha: ['', Validators.minLength(12)],
      podeAssinar: [true],
      ativo: [true],
      permissoes: [[] as string[]]
    });
  }

  async carregarSetores(): Promise<void> {
    try {
      await this.setorService.listar();
    } catch (error: any) {
      console.error('Erro ao carregar setores:', error);
      await this.mostrarToast(error.error?.error || 'Não foi possível carregar a lista de setores.', 'warning');
    }
  }

  async carregarUtilizadores(): Promise<void> {
    try {
      this.utilizadores = await this.userService.listar();
      this.erroCarregamento = '';
    } catch (error: any) {
      console.error('Erro ao carregar usuários:', error);
      this.utilizadores = [];
      this.erroCarregamento = error.error?.error || 'Não foi possível carregar os usuários.';
      await this.mostrarToast(this.erroCarregamento, 'danger');
    } finally {
      this.changeDetector.markForCheck();
    }
  }

  abrirModalAdicionar(): void {
    if (!this.podeCriarUsuario) return;
    this.isEditing = false;
    this.currentUserId = null;
    this.userForm.reset({
      login: '',
      nome: '',
      setor: '',
      setoresAdicionais: [],
      perfil: 'TITULAR',
      nivelAcesso: 'OPERADOR',
      senha: '',
      podeAssinar: true,
      ativo: true,
      permissoes: []
    });
    this.setoresDisponiveis = this.setoresPermitidos(this.setorService.opcoesParaSelecao());
    this.setoresAdicionaisDisponiveis = [...this.setoresDisponiveis];
    this.isModalOpen = true;
  }

  abrirModalEditar(user: UsuarioCadastro): void {
    if (!this.podeEditarUsuario) return;
    this.isEditing = true;
    this.currentUserId = user.id;
    this.userForm.reset({
      login: user.login,
      nome: user.nome,
      setor: user.setor,
      setoresAdicionais: [...user.setoresAdicionais],
      perfil: user.perfil,
      nivelAcesso: user.nivelAcesso,
      senha: '',
      podeAssinar: user.podeAssinar,
      ativo: user.ativo,
      permissoes: [...user.permissoes]
    });
    this.setoresDisponiveis = this.setoresPermitidos(this.setorService.opcoesParaSelecao(user.setor));
    this.setoresAdicionaisDisponiveis = this.setoresPermitidos([...new Set([
      ...this.setorService.opcoesParaSelecao(),
      ...user.setoresAdicionais
    ])].sort((a, b) => a.localeCompare(b, 'pt-BR')));
    this.isModalOpen = true;
  }

  /** O ADMIN atribui qualquer setor; os demais supervisores, só os setores em que atuam. */
  private setoresPermitidos(setores: string[]): string[] {
    if (this.authService.veTodosSetores()) return setores;
    const meus = this.authService.setoresDoUsuario();
    return setores.filter(setor => meus.includes(setor));
  }

  get opcoesSetoresAdicionais(): string[] {
    const principal = this.userForm?.get('setor')?.value;
    return this.setoresAdicionaisDisponiveis.filter(setor => setor !== principal);
  }

  fecharModal(): void {
    this.isModalOpen = false;
  }

  permissaoSelecionada(permission: string): boolean {
    const permissions = this.userForm?.get('permissoes')?.value;
    return Array.isArray(permissions) && permissions.includes(permission);
  }

  alterarPermissao(permission: string, event: CustomEvent<{ checked: boolean }>): void {
    const current: string[] = this.userForm.get('permissoes')?.value || [];
    const updated = event.detail.checked
      ? [...new Set([...current, permission])]
      : current.filter(value => value !== permission);
    this.userForm.patchValue({ permissoes: updated });
  }

  async salvarUtilizador(): Promise<void> {
    if (this.isEditing ? !this.podeEditarUsuario : !this.podeCriarUsuario) return;
    const password = String(this.userForm.get('senha')?.value || '');
    if (!this.isEditing && password.length < 12) {
      await this.mostrarToast('Informe uma senha inicial com pelo menos 12 caracteres.', 'warning');
      return;
    }
    if (this.userForm.invalid) {
      this.userForm.markAllAsTouched();
      return;
    }

    const dados = this.userForm.getRawValue();
    const usuario: DadosUsuarioCadastro = {
      login: normalizarTextoMaiusculo(dados.login),
      nome: normalizarTextoMaiusculo(dados.nome),
      setor: normalizarTextoMaiusculo(dados.setor),
      setoresAdicionais: (dados.setoresAdicionais || []).filter((setor: string) => setor !== dados.setor),
      perfil: dados.perfil,
      nivelAcesso: dados.nivelAcesso,
      podeAssinar: Boolean(dados.podeAssinar),
      permissoes: dados.permissoes || [],
      ativo: Boolean(dados.ativo),
      ...(password ? { senha: password } : {})
    };

    try {
      if (this.isEditing && this.currentUserId) {
        await this.userService.atualizar(this.currentUserId, usuario);
        this.authService.atualizarPermissoesDoUsuario(this.currentUserId, usuario.permissoes);
      } else {
        await this.userService.criar(usuario);
      }
      await this.carregarUtilizadores();
      this.fecharModal();
      await this.mostrarToast(this.isEditing ? 'Usuário atualizado.' : 'Usuário cadastrado.', 'success');
    } catch (error: any) {
      console.error('Erro ao salvar usuário:', error);
      await this.mostrarToast(error.error?.error || 'Erro ao salvar usuário.', 'danger');
    }
  }

  async alternarStatus(user: UsuarioCadastro): Promise<void> {
    if (!this.podeEditarUsuario) return;
    const updated: DadosUsuarioCadastro = {
      login: user.login,
      nome: user.nome,
      setor: user.setor,
      setoresAdicionais: user.setoresAdicionais,
      perfil: user.perfil,
      nivelAcesso: user.nivelAcesso,
      podeAssinar: user.podeAssinar,
      permissoes: user.permissoes,
      ativo: !user.ativo
    };
    try {
      await this.userService.atualizar(user.id, updated);
      await this.carregarUtilizadores();
      await this.mostrarToast(`Usuário ${updated.ativo ? 'ativado' : 'inativado'}.`, 'success');
    } catch (error: any) {
      console.error('Erro ao alterar status do usuário:', error);
      await this.mostrarToast(error.error?.error || 'Erro ao alterar status do usuário.', 'danger');
    }
  }

  async excluirUsuario(user: UsuarioCadastro): Promise<void> {
    if (!this.podeExcluirUsuario || user.id === this.usuarioLogadoId) return;
    const alert = await this.alertController.create({
      header: 'Excluir usuário',
      message: `Deseja excluir o cadastro de ${user.nome}?`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Excluir',
          role: 'destructive',
          handler: async () => {
            try {
              await this.userService.excluir(user.id);
              await this.carregarUtilizadores();
              await this.mostrarToast('Usuário excluído.', 'success');
            } catch (error: any) {
              console.error('Erro ao excluir usuário:', error);
              await this.mostrarToast(error.error?.error || 'Erro ao excluir usuário.', 'danger');
            }
          }
        }
      ]
    });
    await alert.present();
  }

  async mostrarToast(msg: string, color: string): Promise<void> {
    const toast = await this.toastController.create({
      message: msg,
      duration: 2500,
      color,
      position: 'top'
    });
    await toast.present();
  }
}
