import { ChangeDetectorRef, Component, OnInit, ViewChild, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { 
  IonHeader, IonContent, IonFooter, IonSelect, IonSelectOption, 
  IonInput, IonRadio, IonRadioGroup, IonItem, IonToolbar, IonTitle, 
  IonButtons, IonMenuButton, IonProgressBar, IonButton, IonIcon, IonSpinner, IonNote, IonLabel,
  IonModal, IonList, IonTextarea, IonSearchbar,
  AlertController, ToastController 
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { cameraOutline, copyOutline, createOutline, trashOutline, saveOutline, chevronDownOutline, printOutline, timeOutline, searchOutline, closeOutline, qrCodeOutline, addOutline } from 'ionicons/icons';
import { DadosRelatorioChecklist, PdfService, RespostaRelatorio } from '../../services/pdf.service';
import { SetorService } from '../../services/setor.service';
import { descreverFaixa, possuiLimites, respostaNaoConforme } from '../../utils/conformidade';
import { Equipamento } from '../../models/equipamento.model';
import { EquipamentoService } from '../../services/equipamento.service';
import { LeitorQrComponent } from '../../components/leitor-qr/leitor-qr.component';
import { AssinaturaComponent } from '../../components/assinatura/assinatura.component';
import { FilaOfflineService } from '../../services/fila-offline.service';
import { ehFalhaDeConexao } from '../../utils/offline';
import { ChecklistStorageService } from '../../services/checklist-storage.service';
import { CRITICIDADES, Checklist, Criticidade, GestorArea, HistoricoInspecao, ItemChecklist, SolicitacaoOs } from '../../models/checklist.model';
import { OsPhotoStorageService } from '../../services/os-photo-storage.service';
import { GestorOsStorageService } from '../../services/gestor-os-storage.service';
import { AuthService } from '../../services/auth.service';
import { UppercaseInputDirective } from '../../directives/uppercase-input.directive';
import { normalizarTextoMaiusculo } from '../../utils/text-normalization';

@Component({
  selector: 'app-responder',
  templateUrl: './responder.page.html',
  styleUrls: ['./responder.page.scss'],
  standalone: true,
  imports: [
    DatePipe,
    CommonModule,
    ReactiveFormsModule,
    UppercaseInputDirective,
    LeitorQrComponent,
    AssinaturaComponent,
    IonHeader, IonContent, IonFooter, IonSelect, IonSelectOption, 
    IonInput, IonRadio, IonRadioGroup, IonItem, IonToolbar, IonTitle,
    IonButtons, IonMenuButton, IonProgressBar, IonButton, IonIcon, IonSpinner, IonNote, IonLabel,
    IonModal, IonList, IonTextarea, IonSearchbar
  ],
})
export class ResponderPage implements OnInit {
  checklistForm!: FormGroup;
  checklistSelecionado = '000001';
  carregando = true;
  exibirModalHistorico = false;
  carregandoHistorico = false;
  exibirModalSolicitacaoOs = false;
  exibirModalPesquisa = false;
  termoPesquisa = '';
  termoPesquisaHistorico = '';
  historicoInspecoes: HistoricoInspecao[] = [];
  /** Inspeção gravada trazida pelo "Carregar" do histórico: a ficha fica só para consulta. */
  inspecaoConsultada: HistoricoInspecao | null = null;
  checklistsCollection: Checklist[] = [];
  gestores: GestorArea[] = [];
  itemOsSelecionado: ItemChecklist | null = null;
  solicitacaoOsForm!: FormGroup;
  private readonly ordensCriadasPorItem = new Map<string, string>();
  private readonly inspecoesSemResumoOs = new Set<string>();
  private preparandoSolicitacaoOs = false;
  private readonly inspecoesEmAndamento = new Map<string, string>();
  private carregamentoDados: Promise<void> | null = null;

  private toastController = inject(ToastController);
  private changeDetector = inject(ChangeDetectorRef);
  private alertController = inject(AlertController);
  private fb = inject(FormBuilder);  
  private router = inject(Router);
  private pdfService = inject(PdfService);
  private storageService = inject(ChecklistStorageService);
  private gestorOsStorage = inject(GestorOsStorageService);
  readonly authService = inject(AuthService);

  // Clonar cria uma ficha nova (cadastro); editar e excluir mexem na ficha escolhida.
  get podeClonarChecklist(): boolean { return this.authService.temPermissao('CADASTRAR_CHECKLIST'); }
  get podeEditarChecklist(): boolean { return this.authService.temPermissao('EDITAR_CHECKLIST'); }
  get podeExcluirChecklist(): boolean { return this.authService.temPermissao('EXCLUIR_CHECKLIST'); }
  private setorService = inject(SetorService);
  private photoStorage = inject(OsPhotoStorageService);
  private equipamentoService = inject(EquipamentoService);
  readonly fila = inject(FilaOfflineService);
  @ViewChild(AssinaturaComponent) private quadroAssinatura?: AssinaturaComponent;
  /** Assinatura desenhada nesta inspeção (PNG em data URL). */
  assinaturaAtual: string | null = null;
  private assinadaEm: string | null = null;
  readonly descreverFaixa = descreverFaixa;
  readonly possuiLimites = possuiLimites;
  /** Equipamentos dos setores do usuário (para checklists de pré-uso). */
  equipamentos: Equipamento[] = [];
  equipamentoSelecionadoId: string | null = null;
  leitorQrAberto = false;
  readonly criticidades = CRITICIDADES;
  /** Foto da não conformidade escolhida no modal da OS (enviada depois que a OS é criada). */
  fotoNaoConformidade: File | null = null;
  urlPreviaFoto: string | null = null;
  
  constructor() {
    addIcons({ cameraOutline, copyOutline, createOutline, trashOutline, saveOutline, chevronDownOutline, printOutline, timeOutline, searchOutline, closeOutline, qrCodeOutline, addOutline });
  }

  async ionViewWillEnter() {
    await this.carregarDadosDoBanco();
  }

  ngOnInit() {
    this.inicializarFormularioSolicitacaoOs();
    void this.carregarDadosDoBanco();
  }

  inicializarFormularioSolicitacaoOs() {
    this.solicitacaoOsForm = this.fb.group({
      gestorId: ['', Validators.required],
      irregularidade: ['', Validators.required],
      correcaoSolicitada: ['', Validators.required],
      criticidade: ['']
    });
  }

  imprimirPDF() {
    const checklist = this.checklistAtual;
    if (!checklist) return;
    const formValues = this.checklistForm ? this.checklistForm.value : {};
    const respostas: Record<string, RespostaRelatorio> = {};

    checklist.itens.forEach((item) => {
      if (item.tipoResposta) {
        const valor = formValues[this.obterChaveSanitizada('resposta', checklist.codigo, item.item)];
        respostas[item.item] = {
          valor: typeof valor === 'string' ? normalizarTextoMaiusculo(valor) : valor ?? '',
          observacao: normalizarTextoMaiusculo(formValues[this.obterChaveSanitizada('observacao', checklist.codigo, item.item)])
        };
      }
    });

    const usuario = this.authService.getUsuarioLogado();
    this.pdfService.gerarChecklistPdf(checklist, {
      ...this.dadosDoSetorParaPdf(checklist.setor),
      equipamento: this.descricaoEquipamento(this.equipamentoSelecionado),
      assinatura: this.assinaturaAtual,
      assinadaEm: this.assinadaEm ? new Date(this.assinadaEm).toLocaleString('pt-BR') : '',
      responsavel: normalizarTextoMaiusculo(usuario?.nome),
      matricula: normalizarTextoMaiusculo(usuario?.login),
      data: new Date().toLocaleDateString('pt-BR'),
      observacoes: normalizarTextoMaiusculo(formValues.observacoesRonda),
      ordensServico: normalizarTextoMaiusculo(formValues.ordensServico),
      respostas
    });
  }

  private dadosDoSetorParaPdf(area?: string | null): DadosRelatorioChecklist {
    const setor = this.setorService.configuracao(area);
    return {
      setor: setor.nome,
      tituloRelatorio: setor.tituloRelatorio,
      rotuloResponsavel: setor.rotuloResponsavel
    };
  }

  async carregarDadosDoBanco(): Promise<void> {
    if (this.carregamentoDados) return this.carregamentoDados;

    this.carregando = true;
    this.carregamentoDados = this.buscarDadosDoBanco();
    try {
      await this.carregamentoDados;
    } finally {
      this.carregando = false;
      this.carregamentoDados = null;
      this.changeDetector.markForCheck();
    }
  }

  private async buscarDadosDoBanco(): Promise<void> {
    try {
      this.checklistsCollection = await this.storageService.carregarChecklistsDaApi();
      if (!this.checklistAtual && this.checklistsCollection.length > 0) {
        this.checklistSelecionado = this.checklistsCollection[0].codigo;
      }
      this.construirFormularioExecucao();
      this.changeDetector.markForCheck();
      // Setores só personalizam o PDF; se falharem, o relatório usa os textos genéricos.
      void this.setorService.listar().catch(error => console.error('Erro ao carregar setores:', error));
      void this.carregarEquipamentos();
      try {
        this.gestores = await this.gestorOsStorage.getGestores();
        this.changeDetector.markForCheck();
      } catch (error: any) {
        console.error('Erro ao carregar gestores para solicitações de OS:', error);
        this.gestores = [];
        this.changeDetector.markForCheck();
        await this.exibirToastAviso(error.error?.error || 'Não foi possível carregar os gestores da API.');
      }
    } catch (error: any) {
      console.error('Erro ao carregar checklists:', error);
      this.checklistsCollection = [];
      this.construirFormularioExecucao();
      this.changeDetector.markForCheck();
      await this.exibirToastAviso(error.error?.error || 'Não foi possível carregar os checklists da API.');
    }
  }

  async carregarEquipamentos(): Promise<void> {
    try {
      this.equipamentos = await this.equipamentoService.listar();
    } catch (error) {
      console.error('Erro ao carregar equipamentos:', error);
      this.equipamentos = [];
    }
    this.changeDetector.markForCheck();
  }

  get ehPreUso(): boolean {
    return this.checklistAtual?.tipo === 'PRE_USO';
  }

  /** Equipamentos ativos do setor do checklist; os ligados a este checklist aparecem primeiro. */
  get equipamentosDoChecklist(): Equipamento[] {
    const checklist = this.checklistAtual;
    if (!checklist) return [];
    return this.equipamentos
      .filter(equipamento => equipamento.ativo &&
        (equipamento.checklistCodigo === checklist.codigo || equipamento.setor === checklist.setor))
      .sort((a, b) =>
        Number(b.checklistCodigo === checklist.codigo) - Number(a.checklistCodigo === checklist.codigo) ||
        a.tag.localeCompare(b.tag));
  }

  get equipamentoSelecionado(): Equipamento | undefined {
    return this.equipamentos.find(equipamento => equipamento.id === this.equipamentoSelecionadoId);
  }

  selecionarEquipamento(event: CustomEvent<{ value?: string | null }>): void {
    this.equipamentoSelecionadoId = event.detail.value || null;
  }

  abrirLeitorQr(): void {
    this.leitorQrAberto = true;
  }

  fecharLeitorQr(): void {
    this.leitorQrAberto = false;
  }

  /** QR lido: escolhe o equipamento e abre o checklist ligado a ele. */
  async aoLerQr(texto: string): Promise<void> {
    this.fecharLeitorQr();
    if (!this.equipamentos.length) await this.carregarEquipamentos();
    const equipamento = EquipamentoService.porTag(this.equipamentos, texto);
    if (!equipamento) {
      await this.exibirToastAviso(`Nenhum equipamento com a TAG "${texto}" nos seus setores.`);
      return;
    }
    const checklist = this.checklistsCollection.find(item => item.codigo === equipamento.checklistCodigo);
    if (checklist && checklist.codigo !== this.checklistSelecionado) {
      this.checklistSelecionado = checklist.codigo;
      this.construirFormularioExecucao();
    } else if (!checklist) {
      await this.exibirToastAviso(`${equipamento.tag} não tem checklist ligado. Escolha o checklist manualmente.`);
    }
    this.equipamentoSelecionadoId = equipamento.id;
    this.changeDetector.markForCheck();
  }

  private descricaoEquipamento(equipamento?: Equipamento | null): string {
    return equipamento ? `${equipamento.tag} · ${equipamento.descricao}` : '';
  }

  get checklistAtual(): Checklist | undefined {
    return this.checklistsCollection.find(c => c.codigo === this.checklistSelecionado);
  }

  get gestoresDaArea(): GestorArea[] {
    const area = this.normalizarArea(this.checklistAtual?.setor || '');
    return this.gestores.filter(gestor => gestor.ativo && this.normalizarArea(gestor.area) === area);
  }

  get checklistsFiltrados(): Checklist[] {
    if (!this.termoPesquisa.trim()) {
      return this.checklistsCollection;
    }
    const termoLower = this.termoPesquisa.toLowerCase();
    return this.checklistsCollection.filter(c => 
      c.codigo.toLowerCase().includes(termoLower) || 
      c.descricao.toLowerCase().includes(termoLower)
    );
  }

  get historicoFiltrado(): HistoricoInspecao[] {
    const termo = this.termoPesquisaHistorico.trim().toLocaleLowerCase('pt-BR');
    if (!termo) return this.historicoInspecoes;

    return this.historicoInspecoes.filter(inspecao =>
      [
        inspecao.codigoChecklist,
        inspecao.descricao,
        inspecao.responsavel || '',
        new Date(inspecao.dataExecucao).toLocaleString('pt-BR')
      ].some(valor => valor.toLocaleLowerCase('pt-BR').includes(termo))
    );
  }

  filtrarHistorico(event: CustomEvent<{ value?: string | null }>): void {
    this.termoPesquisaHistorico = event.detail.value || '';
  }

  abrirPesquisa() {
    this.termoPesquisa = '';
    this.exibirModalPesquisa = true;
  }

  fecharPesquisa() {
    this.exibirModalPesquisa = false;
  }

  selecionarChecklistPelaPesquisa(codigo: string) {
    this.checklistSelecionado = codigo;
    this.equipamentoSelecionadoId = null;
    this.limparAssinatura();
    this.construirFormularioExecucao();
    this.fecharPesquisa();
  }

  filtrarChecklists(event: any) {
    this.termoPesquisa = event.detail.value || '';
  }

  obterChaveSanitizada(prefixo: string, codigoCl: string, itemNum: string): string {
    return `${prefixo}_${codigoCl}_${itemNum}`.replace(/\./g, '_');
  }

  construirFormularioExecucao() {
    this.sairDaConsulta();
    const group: any = {};
    group.observacoesRonda = [''];
    group.ordensServico = [this.obterResumoOrdensServico(this.checklistSelecionado)];
    this.checklistsCollection.forEach(checklist => {
      checklist.itens.forEach((item) => {
        if (item.tipoResposta) {
          const validadores = item.obrigatorio ? [Validators.required] : [];
          const chaveResposta = this.obterChaveSanitizada('resposta', checklist.codigo, item.item);
          const chaveObservacao = this.obterChaveSanitizada('observacao', checklist.codigo, item.item);
          group[chaveResposta] = ['', validadores];
          group[chaveObservacao] = [''];
        }
      });
    });
    this.checklistForm = this.fb.group(group);
  }

  obterProgresso(): number {
    if (!this.checklistAtual || !this.checklistForm) return 0;

    const itensObrigatorios = this.checklistAtual.itens.filter((i) => i.tipoResposta && i.obrigatorio);
    if (itensObrigatorios.length === 0) return 1;

    let respondidos = 0;
    itensObrigatorios.forEach((item) => {
      const chave = this.obterChaveSanitizada('resposta', this.checklistAtual!.codigo, item.item);
      const controle = this.checklistForm.get(chave);
      if (controle && controle.value !== null && controle.value !== undefined && controle.value.toString().trim() !== '') {
        respondidos++;
      }
    });

    return respondidos / itensObrigatorios.length;
  }

  aoAssinar(assinatura: string | null): void {
    this.assinaturaAtual = assinatura;
    this.assinadaEm = assinatura ? new Date().toISOString() : null;
  }

  private limparAssinatura(): void {
    this.assinaturaAtual = null;
    this.assinadaEm = null;
    this.quadroAssinatura?.limpar();
  }

  /** Há algo na ficha que o usuário perderia ao limpar: resposta, observação ou assinatura. */
  private fichaTemDados(): boolean {
    const checklist = this.checklistAtual;
    if (!checklist) return false;
    if (this.assinaturaAtual) return true;
    if (String(this.checklistForm.get('observacoesRonda')?.value ?? '').trim()) return true;
    return checklist.itens.some(item => item.tipoResposta && ['resposta', 'observacao'].some(campo => {
      const valor = this.checklistForm.get(this.obterChaveSanitizada(campo, checklist.codigo, item.item))?.value;
      return valor !== null && valor !== undefined && String(valor).trim() !== '';
    }));
  }

  /** Quantas OS já foram geradas na inspeção em andamento desta ficha (continuam abertas ao limpar). */
  private quantidadeOsGeradasNaFicha(): number {
    const inspecaoId = this.checklistAtual && this.inspecoesEmAndamento.get(this.checklistAtual.codigo);
    if (!inspecaoId) return 0;
    return [...this.ordensCriadasPorItem.keys()].filter(chave => chave.startsWith(`${inspecaoId}:`)).length;
  }

  async confirmarLimparFicha(): Promise<void> {
    if (!this.fichaTemDados()) {
      this.limparRespostas();
      return;
    }
    const quantidadeOs = this.quantidadeOsGeradasNaFicha();
    const avisoOs = quantidadeOs
      ? ` ${quantidadeOs === 1 ? 'A OS já gerada' : `As ${quantidadeOs} OS já geradas`} nesta ficha ` +
        `${quantidadeOs === 1 ? 'continua aberta' : 'continuam abertas'} em Solicitações de OS.`
      : '';
    const alert = await this.alertController.create({
      header: 'Limpar a ficha?',
      message: `Todas as respostas, observações e a assinatura ainda não gravadas serão apagadas.${avisoOs}`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Limpar',
          role: 'destructive',
          handler: () => {
            this.limparRespostas();
            this.changeDetector.markForCheck();
          }
        }
      ]
    });
    await alert.present();
  }

  limparRespostas() {
    this.limparAssinatura();
    if (!this.checklistAtual) return;

    this.checklistForm.get('observacoesRonda')?.reset('');
    this.checklistAtual.itens.forEach((item) => {
      if (item.tipoResposta) {
        const chaveResp = this.obterChaveSanitizada('resposta', this.checklistAtual!.codigo, item.item);
        const chaveObs = this.obterChaveSanitizada('observacao', this.checklistAtual!.codigo, item.item);
        
        const controleResp = this.checklistForm.get(chaveResp);
        const controleObs = this.checklistForm.get(chaveObs);

        if (controleResp) {
          controleResp.setValue('');
          controleResp.markAsUntouched();
        }
        if (controleObs) {
          controleObs.setValue('');
          controleObs.clearValidators();
          controleObs.updateValueAndValidity();
          controleObs.markAsUntouched();
        }
      }
    });
  }

  async confirmarExclusaoChecklist() {
    if (!this.checklistAtual || !this.podeExcluirChecklist) return;

    const alert = await this.alertController.create({
      header: 'Excluir Formulário',
      message: `Tem certeza que deseja apagar o checklist [${this.checklistAtual.codigo}] permanentemente?`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Excluir',
          role: 'destructive',
          handler: () => {
            void this.excluirChecklistAtual();
          }
        }
      ]
    });
    await alert.present();
  }

  async excluirChecklistAtual() {
    const codigoParaRemover = this.checklistSelecionado;
    try {
      await this.storageService.excluirChecklistNaApi(codigoParaRemover);
      this.checklistsCollection = this.storageService.getChecklists();
      this.checklistSelecionado = this.checklistsCollection[0]?.codigo || '';
      this.construirFormularioExecucao();
      this.changeDetector.markForCheck();

      const toast = await this.toastController.create({
        message: 'Formulário removido com sucesso!',
        duration: 2000,
        color: 'success',
        position: 'top'
      });
      await toast.present();
    } catch (error: any) {
      await this.exibirToastAviso(error.error?.error || 'Erro ao excluir checklist no banco.');
    }
  }

  verificarObrigatoriedadeObservacao(item: ItemChecklist, valorSelecionado: any) {
    if (!this.checklistAtual) return;
    const codigoCl = this.checklistAtual.codigo;
    const chaveObs = this.obterChaveSanitizada('observacao', codigoCl, item.item);
    const controleObs = this.checklistForm.get(chaveObs);
    
    if (controleObs) {
      if (respostaNaoConforme(item, valorSelecionado)) {
        controleObs.setValidators([Validators.required]);
      } else {
        controleObs.clearValidators();
      }
      controleObs.updateValueAndValidity();
    }
  }

  async aoAlterarResposta(item: ItemChecklist, valorSelecionado: any): Promise<void> {
    if (!this.checklistAtual || !this.checklistForm || this.inspecaoConsultada) return;
    const controle = this.checklistForm.get(
      this.obterChaveSanitizada('resposta', this.checklistAtual.codigo, item.item)
    );
    if (controle && controle.value !== valorSelecionado) {
      controle.setValue(valorSelecionado);
    }
    this.verificarObrigatoriedadeObservacao(item, valorSelecionado);
    if (respostaNaoConforme(item, valorSelecionado)) {
      await this.abrirSolicitacaoOs(item, valorSelecionado);
    }
  }

  isRespostaNaoConforme(itemNum: string): boolean {
    const checklist = this.checklistAtual;
    if (!checklist || !this.checklistForm) return false;
    const item = checklist.itens.find(candidato => candidato.item === itemNum);
    const chaveResposta = this.obterChaveSanitizada('resposta', checklist.codigo, itemNum);
    return respostaNaoConforme(item, this.checklistForm.get(chaveResposta)?.value);
  }

  osCriadaParaItem(itemNum: string): string | null {
    const checklist = this.checklistAtual;
    if (!checklist || !this.isRespostaNaoConforme(itemNum)) return null;
    return this.ordensCriadasPorItem.get(this.chaveItemOs(checklist.codigo, itemNum)) || null;
  }

  private chaveItemOs(codigoChecklist: string, itemNum: string): string {
    return `${this.obterInspecaoEmAndamentoId(codigoChecklist)}:${itemNum}`;
  }

  async abrirSolicitacaoOs(item: ItemChecklist, respostaSelecionada?: unknown): Promise<void> {
    if (this.inspecaoConsultada) return;
    const checklist = this.checklistAtual;
    if (!checklist || !respostaNaoConforme(
      item,
      respostaSelecionada ?? this.checklistForm.get(
        this.obterChaveSanitizada('resposta', checklist.codigo, item.item)
      )?.value
    )) return;

    const chaveItem = this.chaveItemOs(checklist.codigo, item.item);
    if (this.ordensCriadasPorItem.has(chaveItem) || this.preparandoSolicitacaoOs || this.exibirModalSolicitacaoOs) return;

    const area = checklist.setor?.trim() || '';
    if (!area) {
      await this.exibirToastAviso('Defina a área responsável no cadastro deste checklist antes de solicitar uma OS.');
      return;
    }

    this.preparandoSolicitacaoOs = true;
    try {
      this.gestores = await this.gestorOsStorage.getGestores();
    } catch (error: any) {
      console.error('Erro ao carregar gestores para abertura automática da OS:', error);
      await this.exibirToastAviso(error.error?.error || 'Não foi possível carregar os responsáveis da área.');
      return;
    } finally {
      this.preparandoSolicitacaoOs = false;
    }

    if (!this.isRespostaNaoConforme(item.item)) return;

    const gestoresDaArea = this.gestores.filter(gestor => gestor.ativo && this.normalizarArea(gestor.area) === this.normalizarArea(area));
    
    if (gestoresDaArea.length === 0) {
      await this.exibirToastAviso(`Cadastre um gestor ativo para a área ${area} antes de solicitar a OS.`);
      return;
    }

    const chaveObservacao = this.obterChaveSanitizada('observacao', checklist.codigo, item.item);
    this.itemOsSelecionado = item;
    this.solicitacaoOsForm.reset({
      gestorId: gestoresDaArea.length === 1 ? gestoresDaArea[0].id : '',
      irregularidade: this.checklistForm.get(chaveObservacao)?.value || '',
      correcaoSolicitada: '',
      criticidade: item.criticidade || ''
    });
    this.limparFotoNaoConformidade();
    this.changeDetector.markForCheck();
    this.exibirModalSolicitacaoOs = true;
  }

  fecharModalSolicitacaoOs(): void {
    this.exibirModalSolicitacaoOs = false;
    this.itemOsSelecionado = null;
    this.limparFotoNaoConformidade();
    this.changeDetector.markForCheck();
  }

  selecionarFotoNaoConformidade(event: Event): void {
    const input = event.target as HTMLInputElement;
    const arquivo = input.files?.[0] || null;
    this.limparFotoNaoConformidade();
    if (!arquivo) return;
    if (!arquivo.type.startsWith('image/')) {
      void this.exibirToastAviso('Selecione um arquivo de imagem.');
      input.value = '';
      return;
    }
    this.fotoNaoConformidade = arquivo;
    this.urlPreviaFoto = URL.createObjectURL(arquivo);
  }

  limparFotoNaoConformidade(): void {
    if (this.urlPreviaFoto) URL.revokeObjectURL(this.urlPreviaFoto);
    this.urlPreviaFoto = null;
    this.fotoNaoConformidade = null;
  }

  /** Texto do prazo que a OS vai receber pela criticidade escolhida (configuração do setor). */
  get prazoPrevistoOs(): string {
    const criticidade = this.solicitacaoOsForm?.get('criticidade')?.value as Criticidade | '';
    if (!criticidade) return 'Sem criticidade: o gestor informa o prazo.';
    const dias = this.setorService.configuracao(this.checklistAtual?.setor).prazosDias[criticidade];
    const prazo = new Date();
    prazo.setDate(prazo.getDate() + dias);
    return `Prazo automático: ${dias} dia(s), até ${prazo.toLocaleDateString('pt-BR')}.`;
  }

  async salvarSolicitacaoOs(): Promise<void> {
    const checklist = this.checklistAtual;
    const item = this.itemOsSelecionado;
    if (!checklist || !item || this.solicitacaoOsForm.invalid) {
      this.solicitacaoOsForm.markAllAsTouched();
      return;
    }

    const dados = this.solicitacaoOsForm.getRawValue();
    const gestor = this.gestores.find(candidato =>
      candidato.id === dados.gestorId && candidato.ativo &&
      this.normalizarArea(candidato.area) === this.normalizarArea(checklist.setor || '')
    );
    if (!gestor) {
      await this.exibirToastAviso('Selecione um gestor ativo da área responsável.');
      return;
    }

    const chaveResposta = this.obterChaveSanitizada('resposta', checklist.codigo, item.item);
    const abertaEm = new Date().toISOString();
    const solicitante = this.authService.getUsuarioLogado()?.nome || 'Usuário não identificado';
    const solicitacao: SolicitacaoOs = {
      id: this.criarId('os'),
      numero: this.gestorOsStorage.gerarProximoNumero(),
      origem: 'CHECKLIST',
      criticidade: (dados.criticidade as Criticidade) || null,
      // Equipamento do pré-uso (mesmo setor da OS): alimenta MTBF/MTTR.
      equipamentoId: this.equipamentoSelecionado &&
        this.normalizarArea(this.equipamentoSelecionado.setor) === this.normalizarArea(checklist.setor || '')
        ? this.equipamentoSelecionado.id
        : null,
      inspecaoId: this.obterInspecaoEmAndamentoId(checklist.codigo),
      codigoChecklist: checklist.codigo,
      descricaoChecklist: normalizarTextoMaiusculo(checklist.descricao),
      revisaoChecklist: normalizarTextoMaiusculo(checklist.revisao),
      item: item.item,
      pergunta: normalizarTextoMaiusculo(item.descricao),
      resposta: normalizarTextoMaiusculo(String(this.checklistForm.get(chaveResposta)?.value || '')),
      irregularidade: normalizarTextoMaiusculo(dados.irregularidade),
      correcaoSolicitada: normalizarTextoMaiusculo(dados.correcaoSolicitada),
      area: normalizarTextoMaiusculo(checklist.setor),
      gestorId: gestor.id,
      gestorNome: normalizarTextoMaiusculo(gestor.nome),
      gestorEmail: gestor.email,
      gestorWhatsapp: gestor.whatsapp,
      solicitante: normalizarTextoMaiusculo(solicitante),
      abertaEm,
      criadaEm: abertaEm,
      prazoCorrecao: null,
      informadoPor: null,
      dataConclusao: null,
      status: 'PENDENTE',
      notificacaoStatus: 'PENDENTE',
      historico: [{
        id: this.criarId('evento'),
        data: abertaEm,
        autor: normalizarTextoMaiusculo(solicitante),
        tipo: 'ABERTURA',
        descricao: `OS aberta a partir do checklist ${checklist.codigo}, item ${item.item}.`
      }],
      observacoes: '',
      fotoAntesId: null,
      fotoDepoisId: null
    };

    const descricaoFoto = `Foto da OS do checklist ${checklist.codigo}, item ${item.item}`;
    try {
      const resultado = await this.gestorOsStorage.saveSolicitacao(solicitacao);
      solicitacao.numero = resultado?.number || resultado?.numero || solicitacao.numero;
      this.ordensCriadasPorItem.set(this.chaveItemOs(checklist.codigo, item.item), solicitacao.numero);
      this.checklistForm.get('ordensServico')?.setValue(this.obterResumoOrdensServico(checklist.codigo));
    } catch (error: any) {
      if (ehFalhaDeConexao(error)) {
        await this.guardarOsSemInternet(solicitacao, checklist.codigo, item.item, descricaoFoto);
        return;
      }
      console.error('Erro ao criar OS automaticamente para item não conforme:', error);
      await this.exibirToastAviso(error.error?.error || 'Não foi possível criar a OS. Verifique a conexão e tente novamente.');
      return;
    }

    // A OS já existe; uma falha no envio da foto não deve desfazê-la.
    let falhaFoto = false;
    if (this.fotoNaoConformidade) {
      try {
        await this.photoStorage.enviar(solicitacao.id, 'antes', this.fotoNaoConformidade);
      } catch (error: any) {
        if (ehFalhaDeConexao(error)) {
          // A conexão caiu entre a OS e a foto: a foto vai pela fila do aparelho.
          falhaFoto = !(await this.photoStorage.enfileirar(solicitacao.id, 'antes', this.fotoNaoConformidade, descricaoFoto)
            .then(() => true).catch(() => false));
        } else {
          falhaFoto = true;
        }
        console.error('OS criada, mas a foto não foi enviada agora:', error);
      }
    }
    if (falhaFoto) {
      this.fecharModalSolicitacaoOs();
      await this.exibirToastAviso(
        `OS ${solicitacao.numero} registrada, mas a foto não foi enviada. Anexe-a pela tela Solicitações de OS.`
      );
      this.abrirProximaOsPendente();
      return;
    }
    this.fecharModalSolicitacaoOs();

    const toast = await this.toastController.create({
      message: 'OS registrada. O envio do e-mail está na fila do servidor.',
      duration: 3500,
      color: 'success',
      position: 'top'
    });
    await toast.present();
    this.abrirProximaOsPendente();
  }

  /** Sem internet: guarda a OS (e a foto) no aparelho; o número é gerado pelo servidor ao sincronizar. */
  private async guardarOsSemInternet(solicitacao: SolicitacaoOs, codigoChecklist: string, item: string, descricaoFoto: string): Promise<void> {
    try {
      await this.gestorOsStorage.enfileirarSolicitacao(solicitacao);
      if (this.fotoNaoConformidade) {
        await this.photoStorage.enfileirar(solicitacao.id, 'antes', this.fotoNaoConformidade, descricaoFoto);
      }
    } catch (error) {
      console.error('Não foi possível guardar a OS no aparelho:', error);
      await this.exibirToastAviso('Sem internet e não foi possível guardar a OS no aparelho. Tente novamente.');
      return;
    }
    this.ordensCriadasPorItem.set(this.chaveItemOs(codigoChecklist, item), 'OS A SINCRONIZAR');
    this.checklistForm.get('ordensServico')?.setValue(this.obterResumoOrdensServico(codigoChecklist));
    this.fecharModalSolicitacaoOs();
    const toast = await this.toastController.create({
      message: 'Sem internet: a OS ficou guardada no aparelho e será enviada quando a conexão voltar.',
      duration: 4000,
      color: 'warning',
      position: 'top'
    });
    await toast.present();
    this.abrirProximaOsPendente();
  }

  private abrirProximaOsPendente(): void {
    const checklist = this.checklistAtual;
    if (!checklist) return;
    const proximoItem = checklist.itens.find(item =>
      item.tipoResposta &&
      this.isRespostaNaoConforme(item.item) &&
      !this.ordensCriadasPorItem.has(this.chaveItemOs(checklist.codigo, item.item))
    );
    if (proximoItem) setTimeout(() => void this.abrirSolicitacaoOs(proximoItem), 0);
  }

  private obterInspecaoEmAndamentoId(codigoChecklist: string): string {
    let id = this.inspecoesEmAndamento.get(codigoChecklist);
    if (!id) {
      id = this.criarId('inspecao');
      this.inspecoesEmAndamento.set(codigoChecklist, id);
    }
    return id;
  }

  private criarId(prefixo: string): string {
    return `${prefixo}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }

  private normalizarArea(area: string): string {
    return area.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();
  }
  
  editarChecklistAtual() {
    if (!this.checklistAtual || !this.podeEditarChecklist) return;
    this.router.navigate(['/cadastrar'], { queryParams: { codigo: this.checklistAtual.codigo } });
  }  

  async clonarChecklistAtual() {
    if (!this.checklistAtual || !this.podeClonarChecklist) return;

    const sugestaoCodigo = (this.checklistsCollection.length + 1).toString().padStart(6, '0');

    const alert = await this.alertController.create({
      header: 'Clonar Estrutura',
      subHeader: `Criar cópia com base no Cód: ${this.checklistAtual.codigo}`,
      message: 'Insira o código exclusivo para a nova cópia identificadora:',
      inputs: [
        {
          name: 'novoCodigo',
          type: 'text',
          placeholder: 'Ex: 000003',
          value: sugestaoCodigo
        }
      ],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Duplicar',
          handler: (data) => {
            if (!data.novoCodigo || data.novoCodigo.trim() === '') {
              void this.exibirToastAviso('O código não pode ser vazio.');
              return false;
            }
            
            const codigoFormatado = normalizarTextoMaiusculo(data.novoCodigo);
            
            const jaExiste = this.checklistsCollection.some(c => c.codigo === codigoFormatado);
            if (jaExiste) {
              void this.exibirToastAviso(`O código ${codigoFormatado} já está em uso por outro procedimento.`);
              return false;
            }

            void this.executarClonagem(codigoFormatado);
            return true;
          }
        }
      ]
    });

    await alert.present();
  }

  private async executarClonagem(novoCodigo: string) {
    if (!this.checklistAtual) return;
    const estruturaClonada: Checklist = JSON.parse(JSON.stringify(this.checklistAtual));
    estruturaClonada.codigo = novoCodigo;
    estruturaClonada.descricao = `${estruturaClonada.descricao} (CÓPIA)`;

    try {
      await this.storageService.salvarChecklistNaApi(estruturaClonada);
      this.checklistsCollection = this.storageService.getChecklists();
      this.construirFormularioExecucao();
      this.checklistSelecionado = novoCodigo;
      this.changeDetector.markForCheck();
      await this.exibirToastSucesso(`Checklist duplicado com sucesso para o código [${novoCodigo}]!`);
    } catch (error: any) {
      await this.exibirToastAviso(error.error?.error || 'Erro ao clonar checklist no banco.');
    }
  }

  private async exibirToastAviso(msg: string) {
    const toast = await this.toastController.create({ message: msg, duration: 3000, color: 'warning', position: 'top' });
    await toast.present();
  }

  private async exibirToastSucesso(msg: string) {
    const toast = await this.toastController.create({ message: msg, duration: 2500, color: 'success', position: 'top' });
    await toast.present();
  }

  async salvarChecklist() {
    const currentChecklist = this.checklistAtual;
    if (!currentChecklist) return;
    if (this.inspecaoConsultada) {
      await this.exibirToastAviso('Esta inspeção já foi gravada e está aberta só para consulta. Toque em NOVA INSPEÇÃO para responder de novo.');
      return;
    }
    if (currentChecklist.tipo === 'PRE_USO' && !this.equipamentoSelecionado) {
      await this.exibirToastAviso('Checklist de pré-uso: escolha o equipamento ou leia o QR da etiqueta antes de gravar.');
      return;
    }

    const itemSemOs = currentChecklist.itens.find(item =>
      item.tipoResposta &&
      this.isRespostaNaoConforme(item.item) &&
      !this.ordensCriadasPorItem.has(this.chaveItemOs(currentChecklist.codigo, item.item))
    );
    if (itemSemOs) {
      await this.abrirSolicitacaoOs(itemSemOs);
      await this.exibirToastAviso(`Abra e confirme a OS do item ${itemSemOs.item} antes de finalizar a inspeção.`);
      return;
    }

    let formularioValido = true;
    let mensagemErro = 'Por favor, preencha todos os campos obrigatórios marcados com (*)';

    currentChecklist.itens.forEach((item) => {
      if (item.tipoResposta) {
        const chaveResp = this.obterChaveSanitizada('resposta', currentChecklist.codigo, item.item);
        const chaveObs = this.obterChaveSanitizada('observacao', currentChecklist.codigo, item.item);
        
        const controleResp = this.checklistForm.get(chaveResp);
        const controleObs = this.checklistForm.get(chaveObs);

        if (item.obrigatorio && controleResp) {
          const valor = controleResp.value;
          if (valor === null || valor === undefined || valor.toString().trim() === '') {
            formularioValido = false;
            controleResp.markAsTouched();
          }
        }

        if (controleObs && controleObs.invalid) {
          formularioValido = false;
          controleObs.markAsTouched();
          mensagemErro = `A observação é obrigatória para o item ${item.item} marcado como "Não Conforme"`;
        }
      }
    });

    if (!formularioValido) {
      const toast = await this.toastController.create({ message: mensagemErro, duration: 4000, color: 'danger', position: 'top' });
      await toast.present();
      return;
    }
    if (currentChecklist.exigeAssinatura && !this.assinaturaAtual) {
      await this.exibirToastAviso('Este checklist exige a assinatura do responsável. Assine no quadro antes de gravar.');
      return;
    }

    const formValues = this.checklistForm.value;
    const resultadoInspecao: HistoricoInspecao = {
      id: this.obterInspecaoEmAndamentoId(currentChecklist.codigo),
      codigoChecklist: currentChecklist.codigo,
      descricao: currentChecklist.descricao,
      revisao: currentChecklist.revisao,
      dataExecucao: new Date().toISOString(),
      responsavel: normalizarTextoMaiusculo(this.authService.getUsuarioLogado()?.nome || 'Usuário não identificado'),
      equipamentoId: this.equipamentoSelecionado?.id || null,
      equipamentoTag: this.equipamentoSelecionado?.tag || '',
      assinatura: this.assinaturaAtual,
      assinadaEm: this.assinadaEm,
      observacoesRonda: normalizarTextoMaiusculo(this.checklistForm.get('observacoesRonda')?.value),
      ordensServico: normalizarTextoMaiusculo(this.checklistForm.get('ordensServico')?.value),
      respostas: currentChecklist.itens
        .filter((item) => item.tipoResposta)
        .map((item) => {
          const kResp = this.obterChaveSanitizada('resposta', currentChecklist.codigo, item.item);
          const kObs = this.obterChaveSanitizada('observacao', currentChecklist.codigo, item.item);
          const resposta = formValues[kResp];
          const observacao = formValues[kObs];
          return {
            item: item.item,
            pergunta: normalizarTextoMaiusculo(item.descricao),
            resposta: typeof resposta === 'string' ? normalizarTextoMaiusculo(resposta) : resposta,
            observacao: typeof observacao === 'string' ? normalizarTextoMaiusculo(observacao) || null : observacao || null
          };
        })
    };

    const equipamentoInspecionado = this.equipamentoSelecionado;
    try {
      const salva = await this.storageService.saveInspecao(resultadoInspecao);
      this.inspecoesEmAndamento.delete(currentChecklist.codigo);
      this.limparRespostas();
      this.equipamentoSelecionadoId = null;
      this.changeDetector.markForCheck();
      await this.mostrarResultadoEquipamento(ChecklistStorageService.resultadoEquipamento(salva));
    } catch (error: any) {
      if (ehFalhaDeConexao(error)) {
        await this.guardarInspecaoSemInternet(resultadoInspecao, currentChecklist, equipamentoInspecionado);
        return;
      }
      console.error('Erro ao gravar inspeção:', error);
      const toast = await this.toastController.create({
        message: error?.error?.error || 'Erro ao salvar inspeção no banco de dados.',
        duration: 4000, color: 'danger', position: 'top'
      });
      await toast.present();
    }
  }

  /**
   * Sem internet: guarda a inspeção no aparelho. No pré-uso, o app já avisa se algum item crítico
   * reprovou (o bloqueio oficial é registrado pelo servidor quando a inspeção for enviada).
   */
  private async guardarInspecaoSemInternet(
    inspecao: HistoricoInspecao,
    checklist: Checklist,
    equipamento: Equipamento | undefined
  ): Promise<void> {
    try {
      await this.storageService.enfileirarInspecao(inspecao);
    } catch (error) {
      console.error('Não foi possível guardar a inspeção no aparelho:', error);
      await this.exibirToastAviso('Sem internet e não foi possível guardar a inspeção no aparelho. Não feche o app e tente de novo.');
      return;
    }
    this.inspecoesEmAndamento.delete(checklist.codigo);
    this.limparRespostas();
    this.equipamentoSelecionadoId = null;
    this.changeDetector.markForCheck();

    const respostas = new Map(inspecao.respostas.map(resposta => [resposta.item, resposta.resposta]));
    const reprovados = checklist.itens.filter(item =>
      item.bloqueiaEquipamento && respostaNaoConforme(item, respostas.get(item.item)));
    if (equipamento && reprovados.length) {
      const alert = await this.alertController.create({
        header: 'NÃO UTILIZAR O EQUIPAMENTO',
        subHeader: `${equipamento.tag} — item crítico não conforme`,
        message: `${reprovados.map(item => `• ${item.item} ${item.descricao}`).join('\n')}\n\nSem internet: a inspeção ficou guardada no aparelho. O bloqueio será registrado no sistema assim que ela for enviada.`,
        cssClass: 'alerta-bloqueio',
        buttons: ['Entendi']
      });
      await alert.present();
      return;
    }
    const toast = await this.toastController.create({
      message: 'Sem internet: a inspeção ficou guardada no aparelho e será enviada quando a conexão voltar.',
      duration: 4000,
      color: 'warning',
      position: 'top'
    });
    await toast.present();
  }

  /** Depois de gravar: alerta de bloqueio (se houver) ou confirmação da inspeção. */
  private async mostrarResultadoEquipamento(resultado: ReturnType<typeof ChecklistStorageService.resultadoEquipamento>): Promise<void> {
    if (resultado) {
      const indice = this.equipamentos.findIndex(item => item.id === resultado.equipamento.id);
      if (indice >= 0) this.equipamentos[indice] = resultado.equipamento;
    }
    if (resultado?.equipamento.situacao === 'BLOQUEADO') {
      const itens = resultado.itensReprovados.map(item => `• ${item.item} ${item.descricao}`).join('\n');
      const alert = await this.alertController.create({
        header: 'EQUIPAMENTO BLOQUEADO',
        subHeader: `${resultado.equipamento.tag} — NÃO UTILIZAR`,
        message: resultado.bloqueouAgora
          ? `Itens críticos não conformes:\n${itens || resultado.equipamento.motivoBloqueio || ''}\n\nO equipamento só volta a ser usado após a liberação.`
          : `Este equipamento já estava bloqueado: ${resultado.equipamento.motivoBloqueio || ''}`,
        cssClass: 'alerta-bloqueio',
        buttons: ['Entendi']
      });
      await alert.present();
      return;
    }
    const mensagem = resultado
      ? `Pré-uso aprovado: ${resultado.equipamento.tag} liberado para uso.`
      : 'Inspeção gravada e finalizada com sucesso!';
    const toast = await this.toastController.create({ message: mensagem, duration: 3000, color: 'success', position: 'top' });
    await toast.present();
  }

  obterResumoOrdensServico(codigoChecklist: string): string {
    const inspectionId = this.inspecoesEmAndamento.get(codigoChecklist);
    if (!inspectionId) return 'NÃO HOUVE OS ABERTA.';

    const ordens = [...this.ordensCriadasPorItem.entries()]
      .filter(([chave]) => chave.startsWith(`${inspectionId}:`))
      .map(([chave, numero]) => `ITEM ${chave.slice(inspectionId.length + 1)} - ${numero}`);
    if (!ordens.length && this.inspecoesSemResumoOs.has(inspectionId)) return '';
    return ordens.length ? ordens.join('\n') : 'NÃO HOUVE OS ABERTA.';
  }

  isCampoInvalido(tipo: string, codigo: string, item: string): boolean {
    const control = this.checklistForm.get(this.obterChaveSanitizada(tipo, codigo, item));
    return !!(control && control.touched && control.invalid);
  }

  async abrirModalHistorico(): Promise<void> {
    this.termoPesquisaHistorico = '';
    this.historicoInspecoes = [];
    this.carregandoHistorico = true;
    this.exibirModalHistorico = true;
    this.changeDetector.detectChanges();

    try {
      this.historicoInspecoes = await this.storageService.carregarHistoricoDaApi();
    } catch (error: any) {
      console.error('Erro ao carregar histórico de inspeções:', error);
      this.exibirModalHistorico = false;
      await this.exibirToastAviso(error.error?.error || 'Não foi possível carregar o histórico de inspeções.');
    } finally {
      this.carregandoHistorico = false;
      this.changeDetector.markForCheck();
    }
  }

  fecharModalHistorico() {
    this.exibirModalHistorico = false;
  }

  async imprimirInspecaoDoHistorico(inspecao: HistoricoInspecao): Promise<void> {
    const assinatura = inspecao.possuiAssinatura && inspecao.id
      ? await this.storageService.obterAssinatura(inspecao.id)
      : null;
    if (inspecao.possuiAssinatura && !assinatura) {
      await this.exibirToastAviso('Não foi possível carregar a assinatura; o PDF sai sem ela.');
    }
    const respostasPorItem = new Map(inspecao.respostas.map(resposta => [resposta.item, resposta]));
    const checklistCadastrado = this.checklistsCollection.find(
      checklist => checklist.codigo === inspecao.codigoChecklist
    );

    const itens = checklistCadastrado?.itens.length
      ? checklistCadastrado.itens.map(item => {
          const respostaHistorica = respostasPorItem.get(item.item);
          return respostaHistorica
            ? { ...item, descricao: respostaHistorica.pergunta || item.descricao }
            : item;
        })
      : inspecao.respostas.map(resposta => ({
          item: resposta.item,
          descricao: resposta.pergunta,
          tipoResposta: 'TextoLivre' as const,
          opcoes: [],
          obrigatorio: false,
          observacaoTipo: 'Texto Livre'
        }));

    const checklist: Checklist = {
      codigo: inspecao.codigoChecklist,
      descricao: inspecao.descricao,
      revisao: inspecao.revisao || checklistCadastrado?.revisao || '',
      setor: inspecao.area || checklistCadastrado?.setor || '',
      itens
    };

    const respostas: Record<string, RespostaRelatorio> = Object.fromEntries(inspecao.respostas.map(resposta => [
      resposta.item,
      {
        valor: typeof resposta.resposta === 'string'
          ? normalizarTextoMaiusculo(resposta.resposta)
          : resposta.resposta,
        observacao: normalizarTextoMaiusculo(resposta.observacao)
      }
    ]));

    this.pdfService.gerarChecklistPdf(checklist, {
      ...this.dadosDoSetorParaPdf(inspecao.area || checklist.setor),
      equipamento: inspecao.equipamentoTag ? `${inspecao.equipamentoTag} · ${inspecao.equipamentoDescricao || ''}` : '',
      assinatura,
      assinadaEm: inspecao.assinadaEm ? new Date(inspecao.assinadaEm).toLocaleString('pt-BR') : '',
      responsavel: normalizarTextoMaiusculo(inspecao.responsavel),
      matricula: normalizarTextoMaiusculo(inspecao.responsavelMatricula),
      data: new Date(inspecao.dataExecucao).toLocaleDateString('pt-BR'),
      observacoes: normalizarTextoMaiusculo(inspecao.observacoesRonda),
      ordensServico: normalizarTextoMaiusculo(inspecao.ordensServico),
      respostas
    });
  }

  /** "Carregar" do histórico: confirma antes de substituir uma ficha que já tem respostas. */
  async carregarInspecaoDoHistorico(inspecao: HistoricoInspecao): Promise<void> {
    if (!this.inspecaoConsultada && this.fichaTemDados()) {
      const alert = await this.alertController.create({
        header: 'Carregar esta inspeção?',
        message: 'As respostas, observações e a assinatura ainda não gravadas da ficha atual serão substituídas.',
        buttons: [
          { text: 'Cancelar', role: 'cancel' },
          { text: 'Carregar', role: 'confirm' }
        ]
      });
      await alert.present();
      const { role } = await alert.onDidDismiss();
      if (role !== 'confirm') return;
    }
    this.restaurarInspecaoDoHistorico(inspecao);
    this.changeDetector.markForCheck();
  }

  /** Sai do modo consulta: a próxima gravação vira uma inspeção nova, com outro identificador. */
  private sairDaConsulta(): void {
    const consultada = this.inspecaoConsultada;
    if (!consultada) return;
    this.inspecaoConsultada = null;
    if (!consultada.id) return;
    if (this.inspecoesEmAndamento.get(consultada.codigoChecklist) === consultada.id) {
      this.inspecoesEmAndamento.delete(consultada.codigoChecklist);
    }
    this.inspecoesSemResumoOs.delete(consultada.id);
    for (const chave of [...this.ordensCriadasPorItem.keys()]) {
      if (chave.startsWith(`${consultada.id}:`)) this.ordensCriadasPorItem.delete(chave);
    }
  }

  /** Botão NOVA INSPEÇÃO do modo consulta: ficha em branco do mesmo checklist. */
  novaInspecao(): void {
    this.equipamentoSelecionadoId = null;
    this.construirFormularioExecucao();
    this.limparRespostas();
    this.changeDetector.markForCheck();
  }

  restaurarInspecaoDoHistorico(inspecao: HistoricoInspecao) {
    this.sairDaConsulta();
    this.limparAssinatura();
    this.checklistSelecionado = inspecao.codigoChecklist;
    this.equipamentoSelecionadoId = inspecao.equipamentoId || null;
    if (inspecao.id) {
      this.inspecoesEmAndamento.set(inspecao.codigoChecklist, inspecao.id);
      if (inspecao.ordensServico) this.inspecoesSemResumoOs.delete(inspecao.id);
      else this.inspecoesSemResumoOs.add(inspecao.id);
      for (const chave of this.ordensCriadasPorItem.keys()) {
        if (chave.startsWith(`${inspecao.id}:`)) this.ordensCriadasPorItem.delete(chave);
      }
      for (const linha of (inspecao.ordensServico || '').split('\n')) {
        const correspondencia = /^ITEM\s+(.+?)\s+-\s+(.+)$/i.exec(linha.trim());
        if (correspondencia) {
          this.ordensCriadasPorItem.set(`${inspecao.id}:${correspondencia[1]}`, correspondencia[2]);
        }
      }
    }
    this.construirFormularioExecucao();
    this.checklistForm.get('observacoesRonda')?.setValue(inspecao.observacoesRonda || '');
    this.checklistForm.get('ordensServico')?.setValue(inspecao.ordensServico || '');

    inspecao.respostas.forEach(r => {
      const chaveResp = this.obterChaveSanitizada('resposta', inspecao.codigoChecklist, r.item);
      const chaveObs = this.obterChaveSanitizada('observacao', inspecao.codigoChecklist, r.item);

      const controleResp = this.checklistForm.get(chaveResp);
      const controleObs = this.checklistForm.get(chaveObs);

      if (controleResp) {
        controleResp.setValue(r.resposta);
      }
      if (controleObs && r.observacao) {
        controleObs.setValue(r.observacao);
      }
    });

    this.inspecaoConsultada = inspecao;
    this.checklistForm.disable({ emitEvent: false });
    this.fecharModalHistorico();
    void this.exibirToastSucesso(`Inspeção do checklist [${inspecao.codigoChecklist}] carregada para consulta.`);
  }
}