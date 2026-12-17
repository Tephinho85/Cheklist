import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  AlertController, IonBadge, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonInput, IonItem,
  IonLabel, IonList, IonMenuButton, IonModal, IonNote, IonSearchbar, IonSegment, IonSegmentButton,
  IonSelect, IonSelectOption, IonTextarea, IonTitle, IonToggle, IonToolbar, ToastController
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addOutline, buildOutline, createOutline, trashOutline } from 'ionicons/icons';
import { CRITICIDADES, Criticidade, GestorArea, rotuloCriticidade } from '../../models/checklist.model';
import { Equipamento } from '../../models/equipamento.model';
import { PlanoPreventivo, SituacaoPlano } from '../../models/manutencao.model';
import { ManutencaoService } from '../../services/manutencao.service';
import { EquipamentoService } from '../../services/equipamento.service';
import { GestorOsStorageService } from '../../services/gestor-os-storage.service';
import { AuthService } from '../../services/auth.service';
import { UppercaseInputDirective } from '../../directives/uppercase-input.directive';
import { normalizarTextoMaiusculo } from '../../utils/text-normalization';

type FiltroPlano = 'TODOS' | 'ATENCAO' | 'INATIVOS';

/** Planos de manutenção preventiva: o servidor abre a OS quando o vencimento se aproxima. */
@Component({
  selector: 'app-preventivas',
  templateUrl: './preventivas.page.html',
  styleUrls: ['./preventivas.page.scss'],
  standalone: true,
  imports: [
    ReactiveFormsModule,
    UppercaseInputDirective,
    IonBadge,
    IonButton,
    IonButtons,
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
    IonSearchbar,
    IonSegment,
    IonSegmentButton,
    IonSelect,
    IonSelectOption,
    IonTextarea,
    IonTitle,
    IonToggle,
    IonToolbar
  ]
})
export class PreventivasPage implements OnInit {
  planos: PlanoPreventivo[] = [];
  equipamentos: Equipamento[] = [];
  gestores: GestorArea[] = [];
  carregando = true;
  erroCarregamento = '';
  termoPesquisa = '';
  filtro: FiltroPlano = 'TODOS';
  gerando = false;

  formularioAberto = false;
  planoEmEdicao: PlanoPreventivo | null = null;
  readonly criticidades = CRITICIDADES;
  readonly rotuloCriticidade = rotuloCriticidade;

  private readonly fb = inject(FormBuilder);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly manutencao = inject(ManutencaoService);
  private readonly equipamentoService = inject(EquipamentoService);
  private readonly gestorService = inject(GestorOsStorageService);
  private readonly authService = inject(AuthService);
  private readonly alertController = inject(AlertController);
  private readonly toastController = inject(ToastController);

  readonly formulario = this.fb.group({
    equipamentoId: ['', Validators.required],
    titulo: ['', [Validators.required, Validators.maxLength(120)]],
    tarefas: [''],
    intervaloDias: [30, [Validators.required, Validators.min(1), Validators.max(3650)]],
    antecedenciaDias: [7, [Validators.required, Validators.min(0), Validators.max(365)]],
    proximaData: ['', Validators.required],
    gestorId: [''],
    criticidade: ['MEDIA'],
    ativo: [true]
  });

  constructor() {
    addIcons({ addOutline, buildOutline, createOutline, trashOutline });
  }

  get podeCadastrar(): boolean { return this.authService.temPermissao('PREVENTIVA'); }
  get podeEditar(): boolean { return this.authService.temPermissao('EDITAR_PREVENTIVA'); }
  get podeExcluir(): boolean { return this.authService.temPermissao('EXCLUIR_PREVENTIVA'); }

  async ngOnInit(): Promise<void> {
    await this.carregar();
  }

  async carregar(): Promise<void> {
    this.carregando = true;
    this.erroCarregamento = '';
    try {
      const [planos, equipamentos] = await Promise.all([
        this.manutencao.listarPlanos(),
        this.equipamentoService.listar()
      ]);
      this.planos = planos;
      this.equipamentos = equipamentos.filter(equipamento => equipamento.ativo);
      this.gestores = await this.gestorService.getGestores().catch(() => []);
    } catch (error: any) {
      console.error('Erro ao carregar planos preventivos:', error);
      this.erroCarregamento = error?.error?.error || 'Não foi possível carregar os planos preventivos.';
    } finally {
      this.carregando = false;
      this.changeDetector.markForCheck();
    }
  }

  get planosFiltrados(): PlanoPreventivo[] {
    const termo = normalizarTextoMaiusculo(this.termoPesquisa);
    return this.planos.filter(plano => {
      if (this.filtro === 'ATENCAO' && (!plano.ativo || plano.situacao === 'EM_DIA')) return false;
      if (this.filtro === 'INATIVOS' && plano.ativo) return false;
      if (this.filtro === 'TODOS' && !plano.ativo) return false;
      if (!termo) return true;
      return [plano.titulo, plano.equipamentoTag, plano.equipamentoDescricao, plano.setor]
        .some(texto => normalizarTextoMaiusculo(texto).includes(termo));
    });
  }

  quantidade(situacao: SituacaoPlano): number {
    return this.planos.filter(plano => plano.ativo && plano.situacao === situacao).length;
  }

  pesquisar(event: CustomEvent): void {
    this.termoPesquisa = String(event.detail?.value || '');
  }

  mudarFiltro(event: CustomEvent): void {
    this.filtro = (event.detail?.value || 'TODOS') as FiltroPlano;
  }

  /** Texto da situação, sempre com ícone + palavra (a cor nunca é a única pista). */
  rotuloSituacao(plano: PlanoPreventivo): string {
    if (!plano.ativo) return '⏸ Inativo';
    if (plano.situacao === 'VENCIDO') return `⛔ Vencido há ${Math.abs(plano.dias)} dia(s)`;
    if (plano.situacao === 'PROXIMO') return plano.dias === 0 ? '⚠️ Vence hoje' : `⚠️ Vence em ${plano.dias} dia(s)`;
    return `✅ Em dia · faltam ${plano.dias} dia(s)`;
  }

  corSituacao(plano: PlanoPreventivo): string {
    if (!plano.ativo) return 'medium';
    return plano.situacao === 'VENCIDO' ? 'danger' : plano.situacao === 'PROXIMO' ? 'warning' : 'success';
  }

  formatarData(data: string | null): string {
    if (!data) return '—';
    const [ano, mes, dia] = data.split('-');
    return `${dia}/${mes}/${ano}`;
  }

  get gestoresDoEquipamento(): GestorArea[] {
    const equipamento = this.equipamentos.find(item => item.id === this.formulario.get('equipamentoId')?.value);
    if (!equipamento) return [];
    const setor = equipamento.setor.trim().toLocaleUpperCase('pt-BR');
    return this.gestores.filter(gestor => gestor.ativo && gestor.area.trim().toLocaleUpperCase('pt-BR') === setor);
  }

  abrirFormulario(plano?: PlanoPreventivo): void {
    if (plano ? !this.podeEditar : !this.podeCadastrar) return;
    this.planoEmEdicao = plano || null;
    const hoje = new Date();
    const sugestao = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 30);
    this.formulario.reset({
      equipamentoId: plano?.equipamentoId || '',
      titulo: plano?.titulo || '',
      tarefas: plano?.tarefas || '',
      intervaloDias: plano?.intervaloDias || 30,
      antecedenciaDias: plano?.antecedenciaDias ?? 7,
      proximaData: plano?.proximaData || this.dataIso(sugestao),
      gestorId: plano?.gestorId || '',
      criticidade: plano ? plano.criticidade || '' : 'MEDIA',
      ativo: plano?.ativo ?? true
    });
    this.formularioAberto = true;
  }

  fecharFormulario(): void {
    this.formularioAberto = false;
    this.planoEmEdicao = null;
  }

  aoTrocarEquipamento(): void {
    const gestor = this.formulario.get('gestorId')?.value;
    if (gestor && !this.gestoresDoEquipamento.some(item => item.id === gestor)) {
      this.formulario.patchValue({ gestorId: '' });
    }
  }

  async salvar(): Promise<void> {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      await this.avisar('Preencha equipamento, título, intervalo, antecedência e próxima data.', 'warning');
      return;
    }
    const dados = this.formulario.getRawValue();
    if (Number(dados.antecedenciaDias) >= Number(dados.intervaloDias)) {
      await this.avisar('A antecedência precisa ser menor que o intervalo.', 'warning');
      return;
    }
    try {
      await this.manutencao.salvarPlano({
        id: this.planoEmEdicao?.id,
        equipamentoId: dados.equipamentoId || '',
        titulo: normalizarTextoMaiusculo(dados.titulo),
        tarefas: normalizarTextoMaiusculo(dados.tarefas),
        intervaloDias: Number(dados.intervaloDias),
        antecedenciaDias: Number(dados.antecedenciaDias),
        proximaData: dados.proximaData || '',
        gestorId: dados.gestorId || null,
        criticidade: (dados.criticidade as Criticidade) || null,
        ativo: dados.ativo !== false
      });
      this.fecharFormulario();
      await this.carregar();
      await this.avisar('Plano salvo. Se já estiver na antecedência, a OS foi aberta.', 'success');
    } catch (error: any) {
      console.error('Erro ao salvar plano:', error);
      await this.avisar(error?.error?.error || 'Não foi possível salvar o plano.', 'danger');
    }
  }

  async confirmarExclusao(plano: PlanoPreventivo): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Excluir plano?',
      message: `${plano.titulo} (${plano.equipamentoTag}). As OS já abertas continuam existindo.`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Excluir',
          role: 'destructive',
          handler: () => {
            void this.manutencao.excluirPlano(plano.id)
              .then(() => this.carregar())
              .catch(error => this.avisar(error?.error?.error || 'Não foi possível excluir o plano.', 'danger'));
          }
        }
      ]
    });
    await alert.present();
  }

  async gerarAgora(): Promise<void> {
    this.gerando = true;
    try {
      const resultado = await this.manutencao.gerarOs();
      await this.carregar();
      const numeros = resultado.geradas.map(item => item.numero).join(', ');
      await this.avisar(
        resultado.geradas.length
          ? `OS preventiva(s) aberta(s): ${numeros}.`
          : 'Nenhum plano na antecedência sem OS aberta.',
        resultado.falhas.length ? 'warning' : 'success'
      );
    } catch (error: any) {
      await this.avisar(error?.error?.error || 'Não foi possível gerar as OS.', 'danger');
    } finally {
      this.gerando = false;
      this.changeDetector.markForCheck();
    }
  }

  private dataIso(data: Date): string {
    return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
  }

  private async avisar(message: string, color: string): Promise<void> {
    const toast = await this.toastController.create({ message, color, duration: 3500, position: 'top' });
    await toast.present();
  }
}
