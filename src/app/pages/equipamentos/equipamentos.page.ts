import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  AlertController, IonBadge, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonInput, IonItem,
  IonLabel, IonList, IonMenuButton, IonModal, IonNote, IonSearchbar, IonSegment, IonSegmentButton,
  IonSelect, IonSelectOption, IonTitle, IonToggle, IonToolbar, ToastController
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  addOutline, constructOutline, createOutline, lockClosedOutline, lockOpenOutline, printOutline,
  qrCodeOutline, trashOutline
} from 'ionicons/icons';
import { Checklist } from '../../models/checklist.model';
import { Equipamento, EventoEquipamento } from '../../models/equipamento.model';
import { EquipamentoService } from '../../services/equipamento.service';
import { ChecklistStorageService } from '../../services/checklist-storage.service';
import { SetorService } from '../../services/setor.service';
import { AuthService } from '../../services/auth.service';
import { PdfService } from '../../services/pdf.service';
import { LeitorQrComponent } from '../../components/leitor-qr/leitor-qr.component';
import { UppercaseInputDirective } from '../../directives/uppercase-input.directive';
import { normalizarTextoMaiusculo } from '../../utils/text-normalization';

type FiltroSituacao = 'TODOS' | 'BLOQUEADOS';

@Component({
  selector: 'app-equipamentos',
  templateUrl: './equipamentos.page.html',
  styleUrls: ['./equipamentos.page.scss'],
  standalone: true,
  imports: [
    CommonModule, DatePipe, ReactiveFormsModule, UppercaseInputDirective, LeitorQrComponent,
    IonBadge, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonInput, IonItem, IonLabel, IonList,
    IonMenuButton, IonModal, IonNote, IonSearchbar, IonSegment, IonSegmentButton, IonSelect, IonSelectOption,
    IonTitle, IonToggle, IonToolbar
  ]
})
export class EquipamentosPage implements OnInit {
  equipamentos: Equipamento[] = [];
  checklists: Checklist[] = [];
  carregando = true;
  erroCarregamento = '';
  termoPesquisa = '';
  filtro: FiltroSituacao = 'TODOS';

  formularioAberto = false;
  equipamentoEmEdicao: Equipamento | null = null;
  setoresDisponiveis: string[] = [];

  detalheAberto = false;
  equipamentoDetalhe: Equipamento | null = null;
  eventos: EventoEquipamento[] = [];

  leitorAberto = false;

  private readonly fb = inject(FormBuilder);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly equipamentoService = inject(EquipamentoService);
  private readonly checklistStorage = inject(ChecklistStorageService);
  private readonly setorService = inject(SetorService);
  private readonly authService = inject(AuthService);
  private readonly pdfService = inject(PdfService);
  private readonly toastController = inject(ToastController);
  private readonly alertController = inject(AlertController);
  private primeiraEntrada = true;

  form = this.fb.group({
    tag: ['', [Validators.required, Validators.maxLength(40), Validators.pattern(/^[A-Za-z0-9][A-Za-z0-9 ._/-]*$/)]],
    descricao: ['', Validators.required],
    setor: ['', Validators.required],
    local: [''],
    modelo: [''],
    numeroSerie: [''],
    checklistCodigo: [''],
    ativo: [true]
  });

  constructor() {
    addIcons({
      addOutline, constructOutline, createOutline, lockClosedOutline, lockOpenOutline, printOutline,
      qrCodeOutline, trashOutline
    });
  }

  get podeCadastrar(): boolean { return this.authService.temPermissao('EQUIPAMENTOS'); }
  get podeEditar(): boolean { return this.authService.temPermissao('EDITAR_EQUIPAMENTO'); }
  get podeExcluir(): boolean { return this.authService.temPermissao('EXCLUIR_EQUIPAMENTO'); }
  get podeLiberar(): boolean { return this.authService.temPermissao('LIBERAR_EQUIPAMENTO'); }
  get podeBloquear(): boolean { return this.podeCadastrar || this.podeEditar || this.podeLiberar; }

  get equipamentosFiltrados(): Equipamento[] {
    const termo = this.termoPesquisa.trim().toLocaleUpperCase('pt-BR');
    return this.equipamentos.filter(equipamento =>
      (this.filtro === 'TODOS' || equipamento.situacao === 'BLOQUEADO') &&
      (!termo || [equipamento.tag, equipamento.descricao, equipamento.setor, equipamento.local, equipamento.modelo]
        .some(valor => valor.toLocaleUpperCase('pt-BR').includes(termo)))
    );
  }

  get quantidadeBloqueados(): number {
    return this.equipamentos.filter(equipamento => equipamento.situacao === 'BLOQUEADO').length;
  }

  /** Checklists do setor escolhido no formulário (pré-uso primeiro). */
  get checklistsDoSetor(): Checklist[] {
    const setor = this.form.get('setor')?.value || '';
    return this.checklists
      .filter(checklist => (checklist.setor || '') === setor)
      .sort((a, b) => Number(b.tipo === 'PRE_USO') - Number(a.tipo === 'PRE_USO') || a.codigo.localeCompare(b.codigo));
  }

  ngOnInit(): void {
    void this.carregar();
  }

  ionViewWillEnter(): void {
    if (this.primeiraEntrada) {
      this.primeiraEntrada = false;
      return;
    }
    void this.carregar();
  }

  async carregar(): Promise<void> {
    this.carregando = true;
    try {
      this.equipamentos = await this.equipamentoService.listar();
      this.erroCarregamento = '';
    } catch (error: any) {
      console.error('Erro ao carregar equipamentos:', error);
      this.equipamentos = [];
      this.erroCarregamento = error.error?.error || 'Não foi possível carregar os equipamentos.';
    } finally {
      this.carregando = false;
      this.changeDetector.markForCheck();
    }
    // Checklists e setores só servem ao formulário; sem permissão, a lista fica vazia.
    this.checklistStorage.carregarChecklistsDaApi()
      .catch(() => [])
      .then(checklists => {
        this.checklists = checklists;
        this.changeDetector.markForCheck();
      });
    this.setorService.listar().catch(error => console.error('Erro ao carregar setores:', error));
  }

  filtrar(event: CustomEvent<{ value?: string | null }>): void {
    this.termoPesquisa = event.detail.value || '';
  }

  mudarFiltro(event: CustomEvent<{ value?: unknown }>): void {
    this.filtro = event.detail.value === 'BLOQUEADOS' ? 'BLOQUEADOS' : 'TODOS';
  }

  descricaoChecklist(codigo: string | null): string {
    if (!codigo) return 'Nenhum';
    const checklist = this.checklists.find(item => item.codigo === codigo);
    return checklist ? `[${checklist.codigo}] ${checklist.descricao}` : codigo;
  }

  // ---------- cadastro ----------

  abrirNovo(): void {
    if (!this.podeCadastrar) return;
    this.equipamentoEmEdicao = null;
    this.atualizarSetores('');
    this.form.reset({
      tag: '', descricao: '', setor: this.setoresDisponiveis.length === 1 ? this.setoresDisponiveis[0] : '',
      local: '', modelo: '', numeroSerie: '', checklistCodigo: '', ativo: true
    });
    this.formularioAberto = true;
  }

  abrirEdicao(equipamento: Equipamento): void {
    if (!this.podeEditar) return;
    this.equipamentoEmEdicao = equipamento;
    this.atualizarSetores(equipamento.setor);
    this.form.reset({
      tag: equipamento.tag,
      descricao: equipamento.descricao,
      setor: equipamento.setor,
      local: equipamento.local,
      modelo: equipamento.modelo,
      numeroSerie: equipamento.numeroSerie,
      checklistCodigo: equipamento.checklistCodigo || '',
      ativo: equipamento.ativo
    });
    this.formularioAberto = true;
  }

  fecharFormulario(): void {
    this.formularioAberto = false;
  }

  /** Ao trocar o setor, limpa o checklist se ele for de outro setor. */
  aoMudarSetor(): void {
    const codigo = this.form.get('checklistCodigo')?.value;
    if (codigo && !this.checklistsDoSetor.some(checklist => checklist.codigo === codigo)) {
      this.form.patchValue({ checklistCodigo: '' });
    }
  }

  private atualizarSetores(setorAtual: string): void {
    this.setoresDisponiveis = this.authService.veTodosSetores()
      ? this.setorService.opcoesParaSelecao(setorAtual)
      : [...new Set([...this.authService.setoresDoUsuario(), setorAtual].filter(Boolean))];
  }

  async salvar(): Promise<void> {
    if (this.equipamentoEmEdicao ? !this.podeEditar : !this.podeCadastrar) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      await this.mostrarToast('Preencha TAG, descrição e setor. A TAG aceita letras, números, espaço, ponto, hífen e barra.', 'warning');
      return;
    }
    const dados = this.form.getRawValue();
    const equipamento: Equipamento = {
      id: this.equipamentoEmEdicao?.id || '',
      tag: normalizarTextoMaiusculo(dados.tag),
      descricao: normalizarTextoMaiusculo(dados.descricao),
      setor: dados.setor || '',
      local: normalizarTextoMaiusculo(dados.local),
      modelo: normalizarTextoMaiusculo(dados.modelo),
      numeroSerie: normalizarTextoMaiusculo(dados.numeroSerie),
      checklistCodigo: dados.checklistCodigo || null,
      situacao: this.equipamentoEmEdicao?.situacao || 'LIBERADO',
      motivoBloqueio: null,
      bloqueadoEm: null,
      bloqueadoPor: null,
      ativo: dados.ativo ?? true
    };
    try {
      if (this.equipamentoEmEdicao) await this.equipamentoService.atualizar(equipamento);
      else await this.equipamentoService.criar(equipamento);
    } catch (error: any) {
      console.error('Erro ao salvar equipamento:', error);
      await this.mostrarToast(error.error?.error || 'Não foi possível salvar o equipamento.', 'danger');
      return;
    }
    const eraEdicao = !!this.equipamentoEmEdicao;
    this.fecharFormulario();
    await this.carregar();
    await this.mostrarToast(eraEdicao ? 'Equipamento atualizado.' : 'Equipamento cadastrado.', 'success');
  }

  async excluir(equipamento: Equipamento): Promise<void> {
    if (!this.podeExcluir) return;
    const confirmou = await this.confirmar(
      'Excluir equipamento',
      `Deseja excluir ${equipamento.tag}? O histórico de bloqueios dele também será apagado. ` +
      'As inspeções já feitas continuam gravadas.'
    );
    if (!confirmou) return;
    try {
      await this.equipamentoService.excluir(equipamento.id);
      if (this.equipamentoDetalhe?.id === equipamento.id) this.fecharDetalhe();
      await this.carregar();
      await this.mostrarToast('Equipamento excluído.', 'success');
    } catch (error: any) {
      await this.mostrarToast(error.error?.error || 'Não foi possível excluir o equipamento.', 'danger');
    }
  }

  // ---------- detalhe, bloqueio e liberação ----------

  async abrirDetalhe(equipamento: Equipamento): Promise<void> {
    this.equipamentoDetalhe = equipamento;
    this.eventos = [];
    this.detalheAberto = true;
    try {
      this.eventos = await this.equipamentoService.eventos(equipamento.id);
    } catch (error) {
      console.error('Erro ao carregar histórico do equipamento:', error);
    }
    this.changeDetector.markForCheck();
  }

  fecharDetalhe(): void {
    this.detalheAberto = false;
    this.equipamentoDetalhe = null;
  }

  async bloquear(equipamento: Equipamento): Promise<void> {
    const motivo = await this.pedirMotivo('Bloquear equipamento',
      `Por que ${equipamento.tag} deve ficar bloqueado? Ninguém deve usá-lo até a liberação.`, 'Bloquear');
    if (!motivo) return;
    await this.alterarSituacao(() => this.equipamentoService.bloquear(equipamento.id, motivo),
      `${equipamento.tag} bloqueado.`);
  }

  async liberar(equipamento: Equipamento): Promise<void> {
    const motivo = await this.pedirMotivo('Liberar equipamento',
      `Descreva o que foi corrigido em ${equipamento.tag} (ex.: "PNEU TROCADO, OS-2026-00012").`, 'Liberar');
    if (!motivo) return;
    await this.alterarSituacao(() => this.equipamentoService.liberar(equipamento.id, motivo),
      `${equipamento.tag} liberado para uso.`);
  }

  private async alterarSituacao(acao: () => Promise<Equipamento>, mensagem: string): Promise<void> {
    try {
      const atualizado = await acao();
      await this.carregar();
      if (this.equipamentoDetalhe?.id === atualizado.id) await this.abrirDetalhe(atualizado);
      await this.mostrarToast(mensagem, 'success');
    } catch (error: any) {
      await this.mostrarToast(error.error?.error || 'Não foi possível alterar a situação do equipamento.', 'danger');
    }
  }

  // ---------- QR ----------

  imprimirEtiquetas(lista: Equipamento[]): void {
    if (!lista.length) {
      void this.mostrarToast('Nenhum equipamento para imprimir.', 'warning');
      return;
    }
    this.pdfService.gerarEtiquetasQr(lista);
  }

  abrirLeitor(): void {
    this.leitorAberto = true;
  }

  fecharLeitor(): void {
    this.leitorAberto = false;
  }

  async aoLerQr(texto: string): Promise<void> {
    this.fecharLeitor();
    const equipamento = EquipamentoService.porTag(this.equipamentos, texto);
    if (!equipamento) {
      await this.mostrarToast(`Nenhum equipamento com a TAG "${texto}" nos seus setores.`, 'warning');
      return;
    }
    await this.abrirDetalhe(equipamento);
  }

  // ---------- utilitários ----------

  rotuloEvento(evento: EventoEquipamento): string {
    return { CADASTRO: 'Cadastro', INSPECAO: 'Inspeção', BLOQUEIO: 'Bloqueio', LIBERACAO: 'Liberação' }[evento.tipo];
  }

  corEvento(evento: EventoEquipamento): string {
    return { CADASTRO: 'medium', INSPECAO: 'primary', BLOQUEIO: 'danger', LIBERACAO: 'success' }[evento.tipo];
  }

  private async pedirMotivo(header: string, message: string, textoConfirmar: string): Promise<string | null> {
    const alert = await this.alertController.create({
      header,
      message,
      inputs: [{ name: 'motivo', type: 'textarea', placeholder: 'Motivo (mínimo 5 caracteres)' }],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: textoConfirmar, role: 'confirm' }
      ]
    });
    await alert.present();
    const { role, data } = await alert.onDidDismiss();
    if (role !== 'confirm') return null;
    const motivo = normalizarTextoMaiusculo(data?.values?.motivo);
    if (motivo.length < 5) {
      await this.mostrarToast('Informe um motivo com pelo menos 5 caracteres.', 'warning');
      return null;
    }
    return motivo;
  }

  private async confirmar(header: string, message: string): Promise<boolean> {
    const alert = await this.alertController.create({
      header,
      message,
      buttons: [{ text: 'Cancelar', role: 'cancel' }, { text: 'Excluir', role: 'destructive' }]
    });
    await alert.present();
    return (await alert.onDidDismiss()).role === 'destructive';
  }

  private async mostrarToast(message: string, color: string): Promise<void> {
    const toast = await this.toastController.create({ message, color, duration: 3000, position: 'top' });
    await toast.present();
  }
}
