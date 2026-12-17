import { ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import {
  AlertController, IonBadge, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonItem, IonLabel, IonList,
  IonInput, IonMenuButton, IonModal, IonNote, IonSelect, IonSelectOption, IonTextarea, IonTitle,
  IonToolbar, ToastController
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addOutline, cameraOutline, sendOutline, printOutline, createOutline, trashOutline } from 'ionicons/icons';
import {
  AcompanhamentoOs, CRITICIDADES, CategoriaPrazoOs, Criticidade, GestorArea, SolicitacaoOs, StatusSolicitacaoOs,
  rotuloCriticidade
} from '../../models/checklist.model';
import { SetorService } from '../../services/setor.service';
import { GestorOsStorageService } from '../../services/gestor-os-storage.service';
import { OsNotificationService } from '../../services/os-notification.service';
import { OsPhotoStorageService, TipoFotoOs } from '../../services/os-photo-storage.service';
import { OsPrazoService } from '../../services/os-prazo.service';
import { AuthService } from '../../services/auth.service';
import { UppercaseInputDirective } from '../../directives/uppercase-input.directive';
import { normalizarTextoMaiusculo } from '../../utils/text-normalization';
import { ehFalhaDeConexao } from '../../utils/offline';
import { formatarObservacoesOs } from '../../utils/observacoes-os';
import { EquipamentoService } from '../../services/equipamento.service';
import { Equipamento } from '../../models/equipamento.model';

/** De quanto em quanto tempo a tela reconsulta as OS enquanto um e-mail está na fila. */
const INTERVALO_CONSULTA_EMAIL_MS = 10_000;
/** Por quanto tempo a tela acompanha a fila de e-mails depois de carregar a lista. */
const ACOMPANHAR_EMAIL_MS = 3 * 60 * 1000;

@Component({
  selector: 'app-ordens-servico',
  templateUrl: './ordens-servico.page.html',
  styleUrls: ['./ordens-servico.page.scss'],
  standalone: true,
  imports: [
    CommonModule, DatePipe, ReactiveFormsModule, UppercaseInputDirective, IonBadge, IonButton, IonButtons,
    IonContent, IonHeader, IonIcon, IonInput, IonItem, IonLabel, IonList,
    IonMenuButton, IonModal, IonNote, IonSelect, IonSelectOption, IonTextarea, IonTitle, IonToolbar
  ]
})
export class OrdensServicoPage implements OnInit, OnDestroy {
  solicitacoes: SolicitacaoOs[] = [];
  erroCarregamento = '';
  detalhesAbertos = false;
  solicitacaoAtual: SolicitacaoOs | null = null;
  acompanhamentoForm!: FormGroup;
  urlsFoto: Record<string, string> = {};
  readonly criticidades = CRITICIDADES;
  readonly rotuloCriticidade = rotuloCriticidade;

  // OS avulsa (corretiva, sem checklist)
  novaOsAberta = false;
  novaOsForm!: FormGroup;
  gestores: GestorArea[] = [];
  setoresNovaOs: string[] = [];
  fotoNovaOs: File | null = null;
  urlPreviaNovaOs: string | null = null;
  salvandoNovaOs = false;
  /** OS cujo pedido de reenvio do e-mail ainda está em andamento (evita toques repetidos). */
  readonly reenviandoEmail = new Set<string>();
  private temporizadorLembretes?: ReturnType<typeof setInterval>;
  /** Reconsulta a lista enquanto há e-mail PENDENTE, para a etiqueta mudar sem recarregar a tela. */
  private temporizadorEmail?: ReturnType<typeof setTimeout>;
  private acompanharEmailAte = 0;
  private primeiraEntrada = true;

  private readonly fb = inject(FormBuilder);
  // O app não usa zone.js: o que muda depois de um await só aparece na tela com markForCheck().
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly storage = inject(GestorOsStorageService);
  private readonly notificationService = inject(OsNotificationService);
  private readonly photoStorage = inject(OsPhotoStorageService);
  private readonly prazoService = inject(OsPrazoService);
  private readonly authService = inject(AuthService);
  private readonly toastController = inject(ToastController);
  private readonly alertController = inject(AlertController);
  private readonly setorService = inject(SetorService);
  private readonly equipamentoService = inject(EquipamentoService);
  equipamentos: Equipamento[] = [];

  constructor() {
    addIcons({ addOutline, cameraOutline, sendOutline, printOutline, createOutline, trashOutline });
  }

  get podeAbrirOs(): boolean {
    return this.authService.temPermissao('ORDENS_SERVICO');
  }

  get podeEditarOs(): boolean {
    return this.authService.temPermissao('EDITAR_OS');
  }

  get podeExcluirOs(): boolean {
    return this.authService.temPermissao('EXCLUIR_OS');
  }

  ngOnInit(): void {
    this.acompanhamentoForm = this.fb.group({
      prazoCorrecao: [''],
      status: ['PENDENTE', Validators.required],
      criticidade: [''],
      observacao: ['']
    });
    this.novaOsForm = this.fb.group({
      area: ['', Validators.required],
      gestorId: ['', Validators.required],
      equipamentoId: [''],
      local: ['', Validators.required],
      irregularidade: ['', Validators.required],
      correcaoSolicitada: ['', Validators.required],
      criticidade: ['MEDIA']
    });

    void this.atualizarDados();
    this.temporizadorLembretes = setInterval(() => void this.atualizarDados(), 60 * 60 * 1000);
  }

  ngOnDestroy(): void {
    if (this.temporizadorLembretes) clearInterval(this.temporizadorLembretes);
    this.pararAcompanhamentoEmail();
    Object.values(this.urlsFoto).forEach(url => URL.revokeObjectURL(url));
    this.limparFotoNovaOs();
  }

  // ---------- OS avulsa ----------

  async abrirNovaOs(): Promise<void> {
    if (!this.podeAbrirOs) return;
    try {
      const [gestores] = await Promise.all([this.storage.getGestores(), this.setorService.listar()]);
      this.gestores = gestores;
      // Equipamentos são opcionais na OS avulsa: se falharem, a OS segue só com o local digitado.
      this.equipamentos = await this.equipamentoService.listar().catch(() => []);
    } catch (error: any) {
      console.error('Erro ao preparar nova OS:', error);
      await this.mostrarToast(error.error?.error || 'Não foi possível carregar setores e gestores.', 'danger');
      return;
    }
    this.setoresNovaOs = this.authService.veTodosSetores()
      ? this.setorService.opcoesParaSelecao()
      : this.authService.setoresDoUsuario();
    this.novaOsForm.reset({
      area: this.setoresNovaOs.length === 1 ? this.setoresNovaOs[0] : '',
      gestorId: '',
      equipamentoId: '',
      local: '',
      irregularidade: '',
      correcaoSolicitada: '',
      criticidade: 'MEDIA'
    });
    this.aoMudarSetorNovaOs();
    this.limparFotoNovaOs();
    this.novaOsAberta = true;
    this.changeDetector.markForCheck();
  }

  fecharNovaOs(): void {
    this.novaOsAberta = false;
    this.limparFotoNovaOs();
  }

  get gestoresNovaOs(): GestorArea[] {
    const area = this.novaOsForm?.get('area')?.value || '';
    return this.gestores.filter(gestor => gestor.ativo && this.mesmoSetor(gestor.area, area));
  }

  get equipamentosNovaOs(): Equipamento[] {
    const area = this.novaOsForm?.get('area')?.value || '';
    return this.equipamentos.filter(equipamento => equipamento.ativo && this.mesmoSetor(equipamento.setor, area));
  }

  /** Ao escolher o equipamento, preenche o local com a TAG e a descrição. */
  aoEscolherEquipamentoNovaOs(): void {
    const equipamento = this.equipamentos.find(item => item.id === this.novaOsForm.get('equipamentoId')?.value);
    if (equipamento) this.novaOsForm.patchValue({ local: `${equipamento.tag} · ${equipamento.descricao}` });
  }

  /** Ao trocar o setor, sugere o gestor quando houver um só. */
  aoMudarSetorNovaOs(): void {
    if (!this.equipamentosNovaOs.some(equipamento => equipamento.id === this.novaOsForm.get('equipamentoId')?.value)) {
      this.novaOsForm.patchValue({ equipamentoId: '' });
    }
    const gestores = this.gestoresNovaOs;
    const atual = this.novaOsForm.get('gestorId')?.value;
    if (!gestores.some(gestor => gestor.id === atual)) {
      this.novaOsForm.patchValue({ gestorId: gestores.length === 1 ? gestores[0].id : '' });
    }
  }

  get prazoPrevistoNovaOs(): string {
    const criticidade = this.novaOsForm?.get('criticidade')?.value as Criticidade | '';
    const area = this.novaOsForm?.get('area')?.value;
    if (!criticidade) return 'Sem criticidade: o gestor informa o prazo.';
    if (!area) return 'Escolha o setor para ver o prazo.';
    const dias = this.setorService.configuracao(area).prazosDias[criticidade];
    const prazo = new Date();
    prazo.setDate(prazo.getDate() + dias);
    return `Prazo automático: ${dias} dia(s), até ${prazo.toLocaleDateString('pt-BR')}.`;
  }

  selecionarFotoNovaOs(event: Event): void {
    const input = event.target as HTMLInputElement;
    const arquivo = input.files?.[0] || null;
    this.limparFotoNovaOs();
    if (!arquivo) return;
    if (!arquivo.type.startsWith('image/')) {
      void this.mostrarToast('Selecione um arquivo de imagem.', 'warning');
      input.value = '';
      return;
    }
    this.fotoNovaOs = arquivo;
    this.urlPreviaNovaOs = URL.createObjectURL(arquivo);
  }

  limparFotoNovaOs(): void {
    if (this.urlPreviaNovaOs) URL.revokeObjectURL(this.urlPreviaNovaOs);
    this.urlPreviaNovaOs = null;
    this.fotoNovaOs = null;
  }


  /** Sem internet: a OS avulsa (e a foto) ficam no aparelho e vão ao servidor quando a conexão voltar. */
  private async guardarOsAvulsaSemInternet(solicitacao: SolicitacaoOs): Promise<void> {
    try {
      await this.storage.enfileirarSolicitacao(solicitacao);
      if (this.fotoNovaOs) {
        await this.photoStorage.enfileirar(solicitacao.id, 'antes', this.fotoNovaOs,
          `Foto da OS avulsa · ${solicitacao.local || solicitacao.area}`);
      }
    } catch (error) {
      console.error('Não foi possível guardar a OS avulsa no aparelho:', error);
      await this.mostrarToast('Sem internet e não foi possível guardar a OS no aparelho.', 'danger');
      this.salvandoNovaOs = false;
      this.changeDetector.markForCheck();
      return;
    }
    this.salvandoNovaOs = false;
    this.fecharNovaOs();
    this.changeDetector.markForCheck();
    await this.mostrarToast('Sem internet: a OS ficou guardada no aparelho e será enviada quando a conexão voltar.', 'warning');
  }
  async salvarNovaOs(): Promise<void> {
    if (!this.podeAbrirOs || this.salvandoNovaOs) return;
    if (this.novaOsForm.invalid) {
      this.novaOsForm.markAllAsTouched();
      await this.mostrarToast('Preencha setor, gestor, local, problema e correção.', 'warning');
      return;
    }
    const dados = this.novaOsForm.getRawValue();
    const gestor = this.gestoresNovaOs.find(candidato => candidato.id === dados.gestorId);
    if (!gestor) {
      await this.mostrarToast('Selecione um gestor ativo do setor.', 'warning');
      return;
    }

    const agora = new Date().toISOString();
    const solicitante = normalizarTextoMaiusculo(this.authService.getUsuarioLogado()?.nome || 'Usuário não identificado');
    const local = normalizarTextoMaiusculo(dados.local);
    const solicitacao: SolicitacaoOs = {
      id: this.criarId('os'),
      numero: '',
      origem: 'AVULSA',
      criticidade: (dados.criticidade as Criticidade) || null,
      local,
      equipamentoId: dados.equipamentoId || null,
      inspecaoId: '',
      codigoChecklist: '',
      descricaoChecklist: '',
      revisaoChecklist: '',
      item: '',
      pergunta: '',
      resposta: '',
      irregularidade: normalizarTextoMaiusculo(dados.irregularidade),
      correcaoSolicitada: normalizarTextoMaiusculo(dados.correcaoSolicitada),
      area: dados.area,
      gestorId: gestor.id,
      gestorNome: gestor.nome,
      gestorEmail: gestor.email,
      gestorWhatsapp: gestor.whatsapp,
      solicitante,
      abertaEm: agora,
      criadaEm: agora,
      prazoCorrecao: null,
      informadoPor: null,
      dataConclusao: null,
      status: 'PENDENTE',
      notificacaoStatus: 'PENDENTE',
      historico: [{
        id: this.criarId('evento'),
        data: agora,
        autor: solicitante,
        tipo: 'ABERTURA',
        descricao: `OS avulsa aberta para ${local}.`
      }],
      observacoes: '',
      fotoAntesId: null,
      fotoDepoisId: null
    };

    this.salvandoNovaOs = true;
    let numero = '';
    try {
      const criada = await this.storage.saveSolicitacao(solicitacao);
      numero = criada?.number || '';
    } catch (error: any) {
      if (ehFalhaDeConexao(error)) {
        await this.guardarOsAvulsaSemInternet(solicitacao);
        return;
      }
      console.error('Erro ao abrir OS avulsa:', error);
      await this.mostrarToast(error.error?.error || 'Não foi possível abrir a OS.', 'danger');
      this.salvandoNovaOs = false;
      this.changeDetector.markForCheck();
      return;
    }

    let falhaFoto = false;
    if (this.fotoNovaOs) {
      try {
        await this.photoStorage.enviar(solicitacao.id, 'antes', this.fotoNovaOs);
      } catch (error) {
        falhaFoto = true;
        console.error('OS avulsa criada, mas a foto não foi enviada:', error);
      }
    }
    this.salvandoNovaOs = false;
    this.fecharNovaOs();
    this.changeDetector.markForCheck();
    await this.carregarSolicitacoes();
    await this.mostrarToast(
      falhaFoto
        ? `OS ${numero} aberta, mas a foto não foi enviada. Anexe-a em "Editar / acompanhar".`
        : `OS ${numero} aberta. O e-mail ao gestor está na fila do servidor.`,
      falhaFoto ? 'warning' : 'success'
    );
  }

  private mesmoSetor(a: string, b: string): boolean {
    return (a || '').trim().toLocaleUpperCase('pt-BR') === (b || '').trim().toLocaleUpperCase('pt-BR');
  }

  /** OS avulsa ou preventiva: não vem de um item de checklist. */
  semChecklist(solicitacao: SolicitacaoOs): boolean {
    return solicitacao.origem === 'AVULSA' || solicitacao.origem === 'PREVENTIVA';
  }

  /** Título da OS na lista: o item do checklist ou, na avulsa/preventiva, o local/equipamento. */
  tituloOs(solicitacao: SolicitacaoOs): string {
    if (solicitacao.origem === 'PREVENTIVA') {
      return `${solicitacao.numero} · Preventiva · ${solicitacao.local || 'equipamento'}`;
    }
    return solicitacao.origem === 'AVULSA'
      ? `${solicitacao.numero} · OS avulsa · ${solicitacao.local || 'local não informado'}`
      : `${solicitacao.numero} · Checklist ${solicitacao.codigoChecklist} · item ${solicitacao.item}`;
  }

  corCriticidade(criticidade?: Criticidade | null): string {
    if (!criticidade) return 'medium';
    const cores: Record<Criticidade, string> = { BAIXA: 'success', MEDIA: 'warning', ALTA: 'danger', CRITICA: 'danger' };
    return cores[criticidade];
  }

  // Agora é async e usa await
  async carregarSolicitacoes(): Promise<void> {
    try {
      this.solicitacoes = await this.storage.getSolicitacoes();
      this.erroCarregamento = '';
      this.changeDetector.markForCheck();
      if (this.temEmailPendente()) this.acompanharEnvioEmail();
    } catch (error: any) {
      console.error('Erro ao carregar ordens de serviço:', error);
      this.solicitacoes = [];
      this.erroCarregamento = error.error?.error || 'Não foi possível carregar as ordens de serviço.';
      this.changeDetector.markForCheck();
      await this.mostrarToast(this.erroCarregamento, 'danger');
    }
  }

  // Agora é async e aguarda o carregamento
  async ionViewWillEnter(): Promise<void> {
    if (this.primeiraEntrada) {
      this.primeiraEntrada = false;
      return;
    }
    await this.atualizarDados();
  }

  ionViewWillLeave(): void {
    this.pararAcompanhamentoEmail();
  }

  private temEmailPendente(): boolean {
    return this.solicitacoes.some(solicitacao => solicitacao.notificacaoStatus === 'PENDENTE');
  }

  /** Acompanha o envio por até 3 minutos a partir da última vez que a lista foi carregada pelo usuário. */
  private acompanharEnvioEmail(): void {
    this.acompanharEmailAte = Date.now() + ACOMPANHAR_EMAIL_MS;
    if (!this.temporizadorEmail) this.agendarConsultaEmail();
  }

  private agendarConsultaEmail(): void {
    this.temporizadorEmail = setTimeout(async () => {
      this.temporizadorEmail = undefined;
      try {
        this.solicitacoes = await this.storage.getSolicitacoes();
        this.changeDetector.markForCheck();
      } catch {
        // Consulta de fundo: uma falha passageira não merece aviso; a próxima tenta de novo.
      }
      if (this.temEmailPendente() && Date.now() < this.acompanharEmailAte) this.agendarConsultaEmail();
    }, INTERVALO_CONSULTA_EMAIL_MS);
  }

  private pararAcompanhamentoEmail(): void {
    if (this.temporizadorEmail) clearTimeout(this.temporizadorEmail);
    this.temporizadorEmail = undefined;
  }

  private async atualizarDados(): Promise<void> {
    await this.carregarSolicitacoes();
    await this.processarLembretes();
  }

  categoriaPrazo(solicitacao: SolicitacaoOs): CategoriaPrazoOs {
    return this.prazoService.classificar(solicitacao);
  }

  quantidade(categoria: CategoriaPrazoOs): number {
    return this.solicitacoes.filter(solicitacao => this.categoriaPrazo(solicitacao) === categoria).length;
  }

  rotuloPrazo(categoria: CategoriaPrazoOs): string {
    const rotulos: Record<CategoriaPrazoOs, string> = {
      AGUARDANDO_PRAZO: 'Aguardando prazo',
      DENTRO_DO_PRAZO: 'Dentro do prazo',
      PROXIMA_DO_VENCIMENTO: 'Próxima do vencimento',
      VENCIDA: 'Vencida',
      CONCLUIDA: 'Concluída'
    };
    return rotulos[categoria];
  }

  corPrazo(categoria: CategoriaPrazoOs): string {
    const cores: Record<CategoriaPrazoOs, string> = {
      AGUARDANDO_PRAZO: 'medium',
      DENTRO_DO_PRAZO: 'success',
      PROXIMA_DO_VENCIMENTO: 'warning',
      VENCIDA: 'danger',
      CONCLUIDA: 'tertiary'
    };
    return cores[categoria];
  }

  rotuloStatus(status: StatusSolicitacaoOs): string {
    const rotulos: Record<StatusSolicitacaoOs, string> = {
      PENDENTE: 'Pendente',
      EM_ANDAMENTO: 'Em andamento',
      CONCLUIDA: 'Concluída'
    };
    return rotulos[status];
  }

  async imprimirOS(solicitacao: SolicitacaoOs): Promise<void> {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      await this.mostrarToast('Permita a abertura de janelas para imprimir a OS.', 'warning');
      return;
    }

    try {
      const fotoAntes = await this.obterFotoParaImpressao(solicitacao, 'antes');
      const fotoDepois = await this.obterFotoParaImpressao(solicitacao, 'depois');
      const avulsa = this.semChecklist(solicitacao);
      const subtitulo = avulsa
        ? `${solicitacao.origem === 'PREVENTIVA' ? 'OS preventiva (plano de manutenção)' : 'OS avulsa (corretiva)'} · ${this.escaparHtml(solicitacao.local || 'Local não informado')}`
        : `Checklist ${this.escaparHtml(solicitacao.codigoChecklist)} · Revisão ${this.escaparHtml(solicitacao.revisaoChecklist || '-')} · Item ${this.escaparHtml(solicitacao.item)}`;
      const identificacao = avulsa
        ? [
          this.campoImpressao('Origem', solicitacao.origem === 'PREVENTIVA'
            ? 'OS preventiva (plano de manutenção)'
            : 'OS avulsa (corretiva)'),
          this.campoImpressao('Área responsável', solicitacao.area),
          this.campoImpressao('Local / equipamento', solicitacao.local),
          this.campoImpressao('Criticidade', rotuloCriticidade(solicitacao.criticidade)),
          this.campoImpressao('Solicitante', solicitacao.solicitante),
          this.campoImpressao('Data de abertura', this.formatarDataHora(solicitacao.abertaEm))
        ].join('')
        : [
          this.campoImpressao('Checklist', solicitacao.descricaoChecklist),
          this.campoImpressao('Área responsável', solicitacao.area),
          this.campoImpressao('Pergunta / verificação', solicitacao.pergunta),
          this.campoImpressao('Resposta registrada', solicitacao.resposta),
          this.campoImpressao('Criticidade', rotuloCriticidade(solicitacao.criticidade)),
          this.campoImpressao('Solicitante', solicitacao.solicitante),
          this.campoImpressao('Data de abertura', this.formatarDataHora(solicitacao.abertaEm))
        ].join('');
      const dataConclusao = solicitacao.dataConclusao
        ? this.formatarDataHora(solicitacao.dataConclusao)
        : 'Não concluída';
      const historico = (solicitacao.historico || []).length
        ? (solicitacao.historico || []).map(evento => `
            <tr>
              <td>${this.escaparHtml(this.formatarDataHora(evento.data))}</td>
              <td>${this.escaparHtml(evento.autor)}</td>
              <td>${this.escaparHtml(evento.descricao)}</td>
            </tr>`).join('')
        : '<tr><td colspan="3">Nenhum acompanhamento registrado.</td></tr>';

      printWindow.document.open();
      printWindow.document.write(`<!doctype html>
        <html lang="pt-BR">
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1">
            <title>${this.escaparHtml(solicitacao.numero)} - Ordem de Serviço</title>
            <style>
              * { box-sizing: border-box; }
              body { margin: 0; padding: 28px; color: #17212b; font: 14px Arial, sans-serif; }
              h1 { margin: 0; color: #17365d; font-size: 24px; }
              h2 { margin: 24px 0 10px; padding-bottom: 6px; border-bottom: 1px solid #9eacba; color: #17365d; font-size: 16px; }
              p { margin: 5px 0; line-height: 1.4; white-space: pre-wrap; overflow-wrap: anywhere; }
              .subtitle { margin-top: 6px; color: #536273; }
              .header { padding-bottom: 16px; border-bottom: 2px solid #17365d; }
              .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 24px; }
              .field { break-inside: avoid; }
              .label { display: block; margin-bottom: 3px; color: #536273; font-size: 11px; font-weight: bold; text-transform: uppercase; }
              .value { white-space: pre-wrap; overflow-wrap: anywhere; }
              .description { padding: 10px; border: 1px solid #cbd5df; border-radius: 4px; min-height: 48px; }
              table { width: 100%; border-collapse: collapse; }
              th, td { padding: 8px; border: 1px solid #cbd5df; text-align: left; vertical-align: top; white-space: pre-wrap; overflow-wrap: anywhere; }
              th { background: #eef3f7; }
              .photos { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
              .photo { break-inside: avoid; }
              .photo img { display: block; max-width: 100%; max-height: 360px; margin-top: 6px; object-fit: contain; }
              .footer { margin-top: 28px; color: #536273; font-size: 10px; }
              @page { size: A4; margin: 16mm; }
              @media print { body { padding: 0; } }
            </style>
          </head>
          <body>
            <header class="header">
              <h1>Ordem de Serviço ${this.escaparHtml(solicitacao.numero)}</h1>
              <p class="subtitle">${subtitulo}</p>
            </header>

            <h2>Identificação</h2>
            <div class="grid">${identificacao}</div>

            <h2>Descrição da solicitação</h2>
            <p class="label">Irregularidade identificada</p>
            <p class="description">${this.escaparHtml(solicitacao.irregularidade)}</p>
            <p class="label" style="margin-top: 12px">Correção solicitada</p>
            <p class="description">${this.escaparHtml(solicitacao.correcaoSolicitada)}</p>

            <h2>Responsável e andamento</h2>
            <div class="grid">
              ${this.campoImpressao('Gestor responsável', solicitacao.gestorNome)}
              ${this.campoImpressao('E-mail do gestor', solicitacao.gestorEmail)}
              ${this.campoImpressao('WhatsApp do gestor', solicitacao.gestorWhatsapp)}
              ${this.campoImpressao('Status', this.rotuloStatus(solicitacao.status))}
              ${this.campoImpressao('Situação do prazo', this.rotuloPrazo(this.categoriaPrazo(solicitacao)))}
              ${this.campoImpressao('Prazo para correção', solicitacao.prazoCorrecao ? this.formatarPrazo(solicitacao.prazoCorrecao) : 'Aguardando informação do gestor')}
              ${this.campoImpressao('Prazo informado por', solicitacao.informadoPor || 'Não informado')}
              ${this.campoImpressao('Data de conclusão', dataConclusao)}
              ${this.campoImpressao('Status da notificação', solicitacao.notificacaoStatus)}
            </div>

            <h2>Observações</h2>
            <p class="description">${this.escaparHtml(formatarObservacoesOs(solicitacao.observacoes) || 'Nenhuma observação registrada.')}</p>

            <h2>Histórico de acompanhamento</h2>
            <table>
              <thead><tr><th>Data e hora</th><th>Responsável</th><th>Registro</th></tr></thead>
              <tbody>${historico}</tbody>
            </table>

            <h2>Evidências fotográficas</h2>
            <div class="photos">
              ${this.fotoImpressao('Antes da correção', fotoAntes, solicitacao.fotoAntesId)}
              ${this.fotoImpressao('Após a correção', fotoDepois, solicitacao.fotoDepoisId)}
            </div>

            <p class="footer">Documento impresso em ${this.escaparHtml(this.formatarDataHora(new Date().toISOString()))}.</p>
          </body>
        </html>`);
      printWindow.document.close();

      await this.aguardarImagens(printWindow);
      printWindow.focus();
      printWindow.print();
      printWindow.onafterprint = () => printWindow.close();
    } catch (error) {
      console.error('Erro ao preparar impressão da OS:', error);
      printWindow.close();
      await this.mostrarToast('Não foi possível preparar a impressão da OS.', 'danger');
    }
  }

  /** Observações com a data legível, para a janela de acompanhamento. */
  observacoesFormatadas(texto: string | null | undefined): string {
    return formatarObservacoesOs(texto);
  }

  private campoImpressao(rotulo: string, valor: string | null | undefined): string {
    return `<div class="field"><span class="label">${this.escaparHtml(rotulo)}</span><span class="value">${this.escaparHtml(valor || 'Não informado')}</span></div>`;
  }

  private fotoImpressao(rotulo: string, dataUrl: string | null, fotoId?: string | null): string {
    const evidencia = dataUrl
      ? `<img src="${dataUrl}" alt="${this.escaparHtml(rotulo)}">`
      : `<p>${fotoId ? 'Evidência cadastrada, mas não foi possível carregá-la.' : 'Nenhuma foto anexada.'}</p>`;
    return `<div class="photo"><span class="label">${this.escaparHtml(rotulo)}</span>${evidencia}</div>`;
  }

  private async obterFotoParaImpressao(solicitacao: SolicitacaoOs, tipo: TipoFotoOs): Promise<string | null> {
    const id = tipo === 'antes' ? solicitacao.fotoAntesId : solicitacao.fotoDepoisId;
    if (!id) return null;
    const foto = await this.photoStorage.obter(solicitacao.id, tipo).catch(() => null);
    if (!foto) return null;

    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === 'string'
        ? resolve(reader.result)
        : reject(new Error('Não foi possível preparar a foto para impressão.'));
      reader.onerror = () => reject(reader.error || new Error('Não foi possível ler a foto.'));
      reader.readAsDataURL(foto);
    });
  }

  private aguardarImagens(printWindow: Window): Promise<void> {
    const images = Array.from(printWindow.document.images);
    return Promise.all(images.map(image => {
      if (image.complete) return Promise.resolve();
      return new Promise<void>(resolve => {
        image.onload = () => resolve();
        image.onerror = () => resolve();
      });
    })).then(() => new Promise(resolve => setTimeout(resolve, 150)));
  }

  private formatarDataHora(data: string): string {
    const valor = new Date(data);
    return Number.isNaN(valor.getTime()) ? 'Não informado' : valor.toLocaleString('pt-BR');
  }

  private escaparHtml(valor: string | null | undefined): string {
    return String(valor || '').replace(/[&<>"']/g, caractere => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[caractere] || caractere);
  }

  abrirDetalhes(solicitacao: SolicitacaoOs): void {
    this.solicitacaoAtual = solicitacao;
    this.acompanhamentoForm.reset({
      prazoCorrecao: solicitacao.prazoCorrecao ? solicitacao.prazoCorrecao.slice(0, 10) : '',
      status: solicitacao.status,
      criticidade: solicitacao.criticidade || '',
      observacao: ''
    });
    this.detalhesAbertos = true;
    void this.carregarFoto(solicitacao, 'antes');
    void this.carregarFoto(solicitacao, 'depois');
  }

  fecharDetalhes(): void {
    this.detalhesAbertos = false;
    this.solicitacaoAtual = null;
  }

  // Agora é async
  async salvarAcompanhamento(): Promise<void> {
    if (!this.podeEditarOs) return;
    const atual = this.solicitacaoAtual;
    if (!atual || this.acompanhamentoForm.invalid) return;

    const dados = this.acompanhamentoForm.getRawValue();
    const usuario = normalizarTextoMaiusculo(this.authService.getUsuarioLogado()?.nome || 'Usuário não identificado');
    const agora = new Date().toISOString();
    const prazoNovo = dados.prazoCorrecao || null;
    const prazoAtual = atual.prazoCorrecao ? atual.prazoCorrecao.slice(0, 10) : null;
    const statusNovo = dados.status as StatusSolicitacaoOs;
    const criticidadeNova = (dados.criticidade as Criticidade) || null;
    const eventos: AcompanhamentoOs[] = [];

    if (criticidadeNova !== (atual.criticidade || null)) {
      eventos.push({
        id: this.criarId('evento'),
        data: agora,
        autor: usuario,
        tipo: 'OBSERVACAO',
        descricao: `Criticidade alterada para ${rotuloCriticidade(criticidadeNova)}.`
      });
    }
    if (prazoNovo !== prazoAtual) {
      eventos.push({
        id: this.criarId('evento'),
        data: agora,
        autor: usuario,
        tipo: 'PRAZO',
        descricao: prazoNovo
          ? `Prazo para correção informado: ${this.formatarPrazo(prazoNovo)}.`
          : 'Prazo para correção removido.'
      });
    }
    if (statusNovo !== atual.status) {
      eventos.push({
        id: this.criarId('evento'),
        data: agora,
        autor: usuario,
        tipo: 'STATUS',
        descricao: `Status atualizado para ${this.rotuloStatus(statusNovo)}.`
      });
    }
    const observacao = normalizarTextoMaiusculo(dados.observacao);
    if (observacao) {
      eventos.push({
        id: this.criarId('evento'),
        data: agora,
        autor: usuario,
        tipo: 'OBSERVACAO',
        descricao: observacao
      });
    }

    const observacoesExistentes = atual.observacoes || '';
    const novaObservacao = observacao
      ? `${observacoesExistentes}${observacoesExistentes ? '\n' : ''}${agora}\n${usuario}: ${observacao}`
      : observacoesExistentes;
      
    const atualizada: SolicitacaoOs = {
      ...atual,
      prazoCorrecao: prazoNovo,
      informadoPor: prazoNovo !== prazoAtual ? usuario : atual.informadoPor || null,
      criticidade: criticidadeNova,
      status: statusNovo,
      dataConclusao: statusNovo === 'CONCLUIDA' ? atual.dataConclusao || agora : null,
      observacoes: novaObservacao,
      historico: [...(atual.historico || []), ...eventos]
    };

    // Atualiza na API (só os campos que o servidor aceita) e recarrega
    try {
      await this.storage.atualizarSolicitacao(atual.id, {
        prazoCorrecao: atualizada.prazoCorrecao,
        informadoPor: atualizada.informadoPor,
        status: atualizada.status,
        dataConclusao: atualizada.dataConclusao,
        observacoes: atualizada.observacoes,
        historico: atualizada.historico,
        criticidade: atualizada.criticidade
      });
    } catch (error: any) {
      console.error('Erro ao salvar acompanhamento da OS:', error);
      await this.mostrarToast(error.error?.error || 'Não foi possível salvar a atualização.', 'danger');
      return;
    }
    await this.carregarSolicitacoes();
    
    this.solicitacaoAtual = atualizada;
    this.acompanhamentoForm.patchValue({ observacao: '' });
    if (statusNovo === 'CONCLUIDA') this.fecharDetalhes();
    this.changeDetector.markForCheck();
  }

  async selecionarFoto(event: Event, tipo: TipoFotoOs): Promise<void> {
    if (!this.podeEditarOs) return;
    const arquivo = (event.target as HTMLInputElement).files?.[0];
    const solicitacao = this.solicitacaoAtual;
    if (!arquivo || !solicitacao) return;

    const fotoId = `${solicitacao.id}-${tipo}`;
    try {
      await this.photoStorage.enviar(solicitacao.id, tipo, arquivo);
      const agora = new Date().toISOString();
      const usuario = this.authService.getUsuarioLogado()?.nome || 'Usuário não identificado';
      const evento: AcompanhamentoOs = {
        id: this.criarId('evento'),
        data: agora,
        autor: usuario,
        tipo: 'FOTO',
        descricao: `Foto ${tipo === 'antes' ? 'antes' : 'após'} a correção adicionada.`
      };
      const alteracoes = tipo === 'antes'
        ? { fotoAntesId: fotoId }
        : { fotoDepoisId: fotoId };
      const atualizada = {
        ...solicitacao,
        ...alteracoes,
        historico: [...(solicitacao.historico || []), evento]
      };

      await this.storage.atualizarSolicitacao(solicitacao.id, { historico: atualizada.historico });
      this.solicitacaoAtual = atualizada;
      this.changeDetector.markForCheck();
      await this.carregarFoto(atualizada, tipo);
      await this.carregarSolicitacoes();
      
    } catch (error: any) {
      console.error('Erro ao armazenar foto da OS:', error);
      await this.mostrarToast(error?.error?.error || 'Não foi possível enviar a foto.', 'danger');
    }
  }

  private async carregarFoto(solicitacao: SolicitacaoOs, tipo: TipoFotoOs): Promise<void> {
    const id = tipo === 'antes' ? solicitacao.fotoAntesId : solicitacao.fotoDepoisId;
    const chave = `${solicitacao.id}:${tipo}`;
    if (!id) return;
    const blob = await this.photoStorage.obter(solicitacao.id, tipo).catch(error => {
      console.error('Erro ao carregar foto da OS:', error);
      return null;
    });
    if (!blob) return;
    if (this.urlsFoto[chave]) URL.revokeObjectURL(this.urlsFoto[chave]);
    this.urlsFoto[chave] = URL.createObjectURL(blob);
    this.changeDetector.markForCheck();
  }

  // Agora busca as OS da API para verificar os prazos
  private async processarLembretes(): Promise<void> {
    const lembretes = this.prazoService.obterLembretes(this.solicitacoes);
    const vencidas = lembretes.filter(item => this.categoriaPrazo(item) === 'VENCIDA').length;
    const proximas = lembretes.length - vencidas;
    if (!lembretes.length) return;

    const partes = [];
    if (vencidas) partes.push(`${vencidas} OS vencida(s)`);
    if (proximas) partes.push(`${proximas} OS próxima(s) do vencimento`);
    await this.mostrarToast(`Alerta de prazo: ${partes.join(' e ')}.`, vencidas ? 'danger' : 'warning');
  }

  formatarPrazo(data: string): string {
    const [ano, mes, dia] = data.slice(0, 10).split('-');
    return `${dia}/${mes}/${ano}`;
  }

  private criarId(prefixo: string): string {
    return `${prefixo}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  // Transformado em async
  async atualizarStatus(solicitacao: SolicitacaoOs, status: StatusSolicitacaoOs): Promise<void> {
    await this.storage.atualizarStatus(solicitacao.id, status);
    await this.carregarSolicitacoes();
  }

  async reenviarNotificacao(solicitacao: SolicitacaoOs): Promise<void> {
    if (this.reenviandoEmail.has(solicitacao.id)) return;
    if (solicitacao.notificacaoStatus === 'ENVIADA' && !(await this.confirmarReenvioEmail(solicitacao))) return;

    this.reenviandoEmail.add(solicitacao.id);
    this.changeDetector.markForCheck();
    try {
      await this.notificationService.reenviarNotificacao(solicitacao.id);
      await this.mostrarToast(
        `E-mail da ${solicitacao.numero} colocado na fila para ${solicitacao.gestorEmail}. Acompanhe a etiqueta E-mail.`,
        'success'
      );
    } catch (error) {
      console.error('Erro ao reenviar notificação da OS:', error);
      const mensagem = error instanceof HttpErrorResponse && typeof error.error?.error === 'string'
        ? error.error.error
        : 'Não foi possível solicitar o reenvio do e-mail.';
      await this.mostrarToast(mensagem, 'danger');
    } finally {
      this.reenviandoEmail.delete(solicitacao.id);
    }
    await this.carregarSolicitacoes();
  }

  /** Traduz os erros técnicos mais comuns do envio de e-mail para uma frase que o usuário entenda. */
  motivoFalhaEmail(erro: string): string {
    const texto = erro.toLowerCase();
    if (texto.includes('certificate has expired')) return 'o certificado do servidor de e-mail está vencido (fale com a TI).';
    if (texto.includes('timeout') || texto.includes('econnrefused') || texto.includes('enetunreach')) {
      return 'o servidor de e-mail não respondeu.';
    }
    if (texto.includes('wrong version number') || texto.includes('ssl routines')) {
      return 'a conexão segura com o servidor de e-mail falhou (fale com a TI).';
    }
    if (texto.includes('invalid login') || texto.includes('auth')) return 'o usuário ou a senha do e-mail foi recusado.';
    return erro;
  }

  private async confirmarReenvioEmail(solicitacao: SolicitacaoOs): Promise<boolean> {
    const alert = await this.alertController.create({
      header: 'Reenviar e-mail?',
      message: `O e-mail da ${solicitacao.numero} já foi enviado para ${solicitacao.gestorEmail}. Deseja enviar de novo?`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Reenviar', role: 'confirm' }
      ]
    });
    await alert.present();
    const { role } = await alert.onDidDismiss();
    return role === 'confirm';
  }

  async excluirOs(solicitacao: SolicitacaoOs): Promise<void> {
    if (!this.podeExcluirOs) return;
    const alert = await this.alertController.create({
      header: 'Excluir Ordem de Serviço',
      message: `Deseja excluir a OS ${solicitacao.numero}? As notificações vinculadas à OS também serão removidas.`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Excluir',
          role: 'destructive',
          handler: async () => {
            try {
              await this.storage.excluirSolicitacao(solicitacao.id);
              let falhaAoLimparFotos = false;
              try {
                // No servidor as fotos saem junto com a OS; aqui só se limpa a cópia antiga do aparelho.
                await Promise.all([
                  this.photoStorage.removerLocal(`${solicitacao.id}-antes`),
                  this.photoStorage.removerLocal(`${solicitacao.id}-depois`)
                ]);
              } catch (error) {
                falhaAoLimparFotos = true;
                console.error('OS excluída, mas não foi possível limpar as fotos locais:', error);
              }
              for (const tipo of ['antes', 'depois']) {
                const chave = `${solicitacao.id}:${tipo}`;
                const url = this.urlsFoto[chave];
                if (url) URL.revokeObjectURL(url);
                delete this.urlsFoto[chave];
              }
              if (this.solicitacaoAtual?.id === solicitacao.id) this.fecharDetalhes();
              await this.carregarSolicitacoes();
              await this.mostrarToast(
                falhaAoLimparFotos
                  ? `OS ${solicitacao.numero} excluída, mas não foi possível limpar as fotos deste dispositivo.`
                  : `OS ${solicitacao.numero} excluída.`,
                falhaAoLimparFotos ? 'warning' : 'success'
              );
            } catch (error: any) {
              console.error('Erro ao excluir ordem de serviço:', error);
              await this.mostrarToast(error.error?.error || 'Erro ao excluir OS.', 'danger');
            }
          }
        }
      ]
    });
    await alert.present();
  }

  private async mostrarToast(message: string, color: string): Promise<void> {
    const toast = await this.toastController.create({ message, color, duration: 2800, position: 'top' });
    await toast.present();
  }
}