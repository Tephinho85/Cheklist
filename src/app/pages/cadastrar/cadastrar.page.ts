import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AbstractControl, FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  AlertController, IonButton, IonButtons, IonCheckbox, IonContent, IonFooter, IonHeader,
  IonIcon, IonInput, IonItem, IonLabel, IonList, IonMenuButton, IonModal, IonNote,
  IonSearchbar, IonSelect, IonSelectOption, IonTitle, IonToolbar, ToastController
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addOutline, addCircleOutline, closeOutline, createOutline, printOutline, saveOutline, searchOutline, trashOutline } from 'ionicons/icons';
import { CRITICIDADES, Checklist, ItemChecklist } from '../../models/checklist.model';
import { ChecklistStorageService } from '../../services/checklist-storage.service';
import { AuthService } from '../../services/auth.service';
import { PdfService } from '../../services/pdf.service';
import { SetorService } from '../../services/setor.service';
import { opcoesNaoConformesPadrao, paraNumero } from '../../utils/conformidade';
import { UppercaseInputDirective } from '../../directives/uppercase-input.directive';
import { normalizarTextoMaiusculo } from '../../utils/text-normalization';

@Component({
  selector: 'app-cadastrar',
  templateUrl: './cadastrar.page.html',
  styleUrls: ['./cadastrar.page.scss'],
  standalone: true,
  imports: [
    ReactiveFormsModule,
    UppercaseInputDirective,
    IonButton,
    IonButtons,
    IonCheckbox,
    IonContent,
    IonFooter,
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
    IonSelect,
    IonSelectOption,
    IonTitle,
    IonToolbar
  ]
})
export class CadastrarPage implements OnInit {
  novoChecklistForm!: FormGroup;
  modoEdicao = false;
  codigoChecklistEdicao = '';
  checklistsCadastrados: Checklist[] = [];
  exibirModalPesquisa = false;
  termoPesquisa = '';

  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly storageService = inject(ChecklistStorageService);
  private readonly pdfService = inject(PdfService);
  private readonly toastController = inject(ToastController);
  private readonly alertController = inject(AlertController);
  private readonly authService = inject(AuthService);
  private readonly setorService = inject(SetorService);
  // O app não usa zone.js: o que muda depois de um await só aparece na tela com markForCheck().
  private readonly changeDetector = inject(ChangeDetectorRef);
  setoresDisponiveis: string[] = [];
  readonly criticidades = CRITICIDADES;

  get podeCriarChecklist(): boolean {
    return this.authService.temPermissao('CADASTRAR_CHECKLIST');
  }

  get podeEditarChecklist(): boolean {
    return this.authService.temPermissao('EDITAR_CHECKLIST');
  }

  get podeExcluirChecklist(): boolean {
    return this.authService.temPermissao('EXCLUIR_CHECKLIST');
  }

  constructor() {
    addIcons({ addOutline, addCircleOutline, closeOutline, createOutline, printOutline, saveOutline, searchOutline, trashOutline });
  }

  async ngOnInit(): Promise<void> {
    this.inicializarFormulario();
    void this.carregarSetores();
    this.checklistsCadastrados = await this.storageService.carregarChecklistsDaApi();
    this.changeDetector.markForCheck();

    this.route.queryParams.subscribe(params => {
      const codigo = params['codigo'];
      if (codigo) {
        const encontrado = this.checklistsCadastrados.find(c => c.codigo === codigo);
        if (encontrado) {
          this.carregarChecklistNoFormulario(encontrado);
          this.changeDetector.markForCheck();
        }
      }
    });
  }

  async ionViewWillEnter(): Promise<void> {
    void this.carregarSetores();
    this.checklistsCadastrados = await this.storageService.carregarChecklistsDaApi();
    this.changeDetector.markForCheck();
  }

  async carregarSetores(): Promise<void> {
    try {
      await this.setorService.listar();
    } catch (error: any) {
      console.error('Erro ao carregar setores:', error);
      await this.mostrarToast(error.error?.error || 'Não foi possível carregar a lista de setores.', 'warning');
    }
    this.atualizarSetoresDisponiveis();
    this.changeDetector.markForCheck();
  }

  /** O ADMIN escolhe qualquer setor ativo; os demais, os setores em que atuam. */
  private atualizarSetoresDisponiveis(): void {
    const setorAtual = normalizarTextoMaiusculo(this.novoChecklistForm?.get('setor')?.value);
    if (this.authService.veTodosSetores()) {
      this.setoresDisponiveis = this.setorService.opcoesParaSelecao(setorAtual);
      return;
    }
    this.setoresDisponiveis = [...new Set([...this.authService.setoresDoUsuario(), setorAtual].filter(Boolean))];
  }

  /** Opções digitadas no item (separadas por vírgula), já em maiúsculas e sem repetição. */
  opcoesDoItem(itemForm: AbstractControl): string[] {
    const tipo = itemForm.get('tipoResposta')?.value;
    if (tipo !== 'Selecao' && tipo !== 'Radio') return [];
    return this.separarOpcoes(itemForm.get('opcoesTexto')?.value);
  }

  opcaoMarcadaComoNc(itemForm: AbstractControl, opcao: string): boolean {
    const marcadas: string[] = itemForm.get('opcoesNaoConformes')?.value || [];
    return marcadas.includes(opcao);
  }

  alternarOpcaoNc(itemForm: AbstractControl, opcao: string, event: CustomEvent<{ checked: boolean }>): void {
    const marcadas: string[] = itemForm.get('opcoesNaoConformes')?.value || [];
    const atualizadas = event.detail.checked
      ? [...new Set([...marcadas, opcao])]
      : marcadas.filter(valor => valor !== opcao);
    itemForm.get('opcoesNaoConformes')?.setValue(atualizadas);
  }

  private separarOpcoes(texto: unknown): string[] {
    return [...new Set(
      String(texto || '')
        .split(',')
        .map(opcao => normalizarTextoMaiusculo(opcao))
        .filter(Boolean)
    )];
  }

  get itensArray(): FormArray {
    return this.novoChecklistForm.get('itens') as FormArray;
  }

  get checklistsFiltrados(): Checklist[] {
    const termo = this.termoPesquisa.trim().toLowerCase();
    if (!termo) return this.checklistsCadastrados;
    return this.checklistsCadastrados.filter(c =>
      c.codigo.toLowerCase().includes(termo) ||
      c.descricao.toLowerCase().includes(termo) ||
      (c.setor || '').toLowerCase().includes(termo)
    );
  }

  inicializarFormulario(): void {
    this.novoChecklistForm = this.fb.group({
      codigo: ['', Validators.required],
      descricao: ['', Validators.required],
      revisao: [new Date().toLocaleDateString('pt-BR').replace(/\//g, '-'), Validators.required],
      setor: ['', Validators.required],
      tipo: ['INSPECAO'],
      exigeAssinatura: [false],
      metaInspecoesMensais: [0, [Validators.required, Validators.min(0)]],
      itens: this.fb.array([])
    });
    this.adicionarItemAoCadastro();
  }

  criarGrupoItem(item?: ItemChecklist): FormGroup {
    return this.fb.group({
      item: [item?.item || '', Validators.required],
      descricao: [item?.descricao || '', Validators.required],
      tipoResposta: [item?.tipoResposta || 'Selecao'],
      opcoesTexto: [item?.opcoes ? item.opcoes.join(',') : 'Conforme,Não Conforme,N/A'],
      opcoesNaoConformes: [
        (Array.isArray(item?.opcoesNaoConformes)
          ? item!.opcoesNaoConformes
          : opcoesNaoConformesPadrao(item?.opcoes ?? ['Não Conforme'])
        ).map(opcao => normalizarTextoMaiusculo(opcao))
      ],
      // Itens novos começam com criticidade média; itens antigos sem criticidade ficam sem prazo automático.
      criticidade: [item ? item.criticidade || '' : 'MEDIA'],
      limiteMinimo: [item?.limiteMinimo ?? ''],
      limiteMaximo: [item?.limiteMaximo ?? ''],
      unidade: [item?.unidade || ''],
      bloqueiaEquipamento: [item?.bloqueiaEquipamento ?? false],
      obrigatorio: [item?.obrigatorio ?? true]
    });
  }

  adicionarItemAoCadastro(): void {
    this.itensArray.push(this.criarGrupoItem());
  }

  removerItemDoCadastro(index: number): void {
    if (this.itensArray.length > 1) {
      this.itensArray.removeAt(index);
    }
  }

  abrirModalPesquisa(): void {
    this.termoPesquisa = '';
    this.exibirModalPesquisa = true;
  }

  fecharModalPesquisa(): void {
    this.exibirModalPesquisa = false;
  }

  filtrarChecklists(event: any): void {
    this.termoPesquisa = event.detail.value || '';
  }

  selecionarChecklistParaEdicao(checklist: Checklist): void {
    if (!this.podeEditarChecklist) return;
    this.carregarChecklistNoFormulario(checklist);
    this.fecharModalPesquisa();
  }

  carregarChecklistNoFormulario(checklist: Checklist): void {
    this.modoEdicao = true;
    this.codigoChecklistEdicao = checklist.codigo;

    this.novoChecklistForm.patchValue({
      codigo: checklist.codigo,
      descricao: checklist.descricao,
      revisao: checklist.revisao,
      setor: checklist.setor || '',
      tipo: checklist.tipo || 'INSPECAO',
      exigeAssinatura: checklist.exigeAssinatura === true,
      metaInspecoesMensais: checklist.metaInspecoesMensais ?? 0
    });

    this.itensArray.clear();
    (checklist.itens || []).forEach(item => {
      this.itensArray.push(this.criarGrupoItem(item));
    });
    this.atualizarSetoresDisponiveis();
  }

  limparParaNovoCadastro(): void {
    this.modoEdicao = false;
    this.codigoChecklistEdicao = '';
    this.inicializarFormulario();
    this.atualizarSetoresDisponiveis();
  }

  private montarObjetoChecklist(): Checklist {
    const raw = this.novoChecklistForm.getRawValue();
    const itens: ItemChecklist[] = (raw.itens || []).map((i: any) => {
      const possuiResposta = !!i.tipoResposta;
      const possuiOpcoes = i.tipoResposta === 'Selecao' || i.tipoResposta === 'Radio';
      const opcoes = possuiOpcoes ? this.separarOpcoes(i.opcoesTexto) : undefined;
      const opcoesNaoConformes = possuiOpcoes
        ? (i.opcoesNaoConformes || []).filter((opcao: string) => opcoes!.includes(opcao))
        : undefined;

      const numerico = i.tipoResposta === 'Numero';
      return {
        item: normalizarTextoMaiusculo(i.item),
        descricao: normalizarTextoMaiusculo(i.descricao),
        tipoResposta: possuiResposta ? i.tipoResposta : undefined,
        opcoes,
        opcoesNaoConformes,
        criticidade: possuiResposta && i.criticidade ? i.criticidade : undefined,
        limiteMinimo: numerico ? paraNumero(i.limiteMinimo) : undefined,
        limiteMaximo: numerico ? paraNumero(i.limiteMaximo) : undefined,
        unidade: numerico ? normalizarTextoMaiusculo(i.unidade) || undefined : undefined,
        bloqueiaEquipamento: possuiResposta && raw.tipo === 'PRE_USO' ? Boolean(i.bloqueiaEquipamento) : undefined,
        obrigatorio: possuiResposta ? Boolean(i.obrigatorio) : false,
        observacaoTipo: possuiResposta ? 'Texto Livre' : undefined
      };
    });

    return {
      codigo: normalizarTextoMaiusculo(raw.codigo),
      descricao: normalizarTextoMaiusculo(raw.descricao),
      revisao: normalizarTextoMaiusculo(raw.revisao),
      setor: normalizarTextoMaiusculo(raw.setor),
      tipo: raw.tipo === 'PRE_USO' ? 'PRE_USO' : 'INSPECAO',
      exigeAssinatura: raw.exigeAssinatura === true,
      metaInspecoesMensais: Number(raw.metaInspecoesMensais || 0),
      itens
    };
  }

  async salvarNovoChecklist(): Promise<void> {
    if (this.modoEdicao ? !this.podeEditarChecklist : !this.podeCriarChecklist) {
      await this.mostrarToast('Você não tem permissão para salvar este checklist.', 'danger');
      return;
    }
    if (this.novoChecklistForm.invalid) {
      this.novoChecklistForm.markAllAsTouched();
      await this.mostrarToast('Preencha todos os campos obrigatórios do formulário.', 'warning');
      return;
    }

    const checklist = this.montarObjetoChecklist();
    const faixaInvalida = checklist.itens.find(item =>
      item.limiteMinimo !== null && item.limiteMinimo !== undefined &&
      item.limiteMaximo !== null && item.limiteMaximo !== undefined &&
      item.limiteMinimo > item.limiteMaximo
    );
    if (faixaInvalida) {
      await this.mostrarToast(`Item ${faixaInvalida.item}: o mínimo não pode ser maior que o máximo.`, 'warning');
      return;
    }
    if (checklist.tipo === 'PRE_USO' && !checklist.itens.some(item => item.bloqueiaEquipamento)) {
      await this.mostrarToast('Checklist de pré-uso sem item crítico: nenhuma resposta vai bloquear o equipamento.', 'warning');
    }

    try {
      await this.storageService.salvarChecklistNaApi(checklist, this.modoEdicao);
      this.checklistsCadastrados = this.storageService.getChecklists();
      this.modoEdicao = true;
      this.codigoChecklistEdicao = checklist.codigo;
      this.changeDetector.markForCheck();
      await this.mostrarToast('Checklist salvo no banco de dados com sucesso!', 'success');
    } catch (error: any) {
      console.error('Erro ao salvar checklist:', error);
      await this.mostrarToast(error.error?.error || 'Erro ao salvar checklist no banco.', 'danger');
    }
  }

  async excluirChecklist(checklist: Checklist): Promise<void> {
    if (!this.podeExcluirChecklist) return;
    const alert = await this.alertController.create({
      header: 'Excluir checklist',
      message: `Deseja excluir o checklist [${checklist.codigo}] ${checklist.descricao}?`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Excluir',
          role: 'destructive',
          handler: async () => {
            try {
              await this.storageService.excluirChecklistNaApi(checklist.codigo);
              this.checklistsCadastrados = this.storageService.getChecklists();
              if (this.codigoChecklistEdicao === checklist.codigo) this.limparParaNovoCadastro();
              this.changeDetector.markForCheck();
              await this.mostrarToast('Checklist excluído.', 'success');
            } catch (error: any) {
              console.error('Erro ao excluir checklist:', error);
              await this.mostrarToast(error.error?.error || 'Erro ao excluir checklist.', 'danger');
            }
          }
        }
      ]
    });
    await alert.present();
  }

  imprimirChecklist(): void {
    const checklist = this.montarObjetoChecklist();
    if (!checklist.codigo || !checklist.descricao) {
      void this.mostrarToast('Carregue ou preencha um checklist antes de imprimir.', 'warning');
      return;
    }

    const setor = this.setorService.configuracao(checklist.setor);
    this.pdfService.gerarChecklistPdf(checklist, {
      setor: setor.nome,
      tituloRelatorio: setor.tituloRelatorio,
      rotuloResponsavel: setor.rotuloResponsavel
    });
  }

  private async mostrarToast(message: string, color: string): Promise<void> {
    const toast = await this.toastController.create({ message, color, duration: 2800, position: 'top' });
    await toast.present();
  }
}