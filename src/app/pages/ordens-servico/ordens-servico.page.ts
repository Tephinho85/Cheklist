import { ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  AlertController, IonBadge, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonItem, IonLabel, IonList,
  IonInput, IonMenuButton, IonModal, IonSelect, IonSelectOption, IonTextarea, IonTitle,
  IonToolbar, ToastController
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { cameraOutline, sendOutline, printOutline, createOutline, trashOutline } from 'ionicons/icons';
import { AcompanhamentoOs, CategoriaPrazoOs, SolicitacaoOs, StatusSolicitacaoOs } from '../../models/checklist.model';
import { GestorOsStorageService } from '../../services/gestor-os-storage.service';
import { OsNotificationService } from '../../services/os-notification.service';
import { OsPhotoStorageService } from '../../services/os-photo-storage.service';
import { OsPrazoService } from '../../services/os-prazo.service';
import { AuthService } from '../../services/auth.service';
import { UppercaseInputDirective } from '../../directives/uppercase-input.directive';
import { normalizarTextoMaiusculo } from '../../utils/text-normalization';

@Component({
  selector: 'app-ordens-servico',
  templateUrl: './ordens-servico.page.html',
  styleUrls: ['./ordens-servico.page.scss'],
  standalone: true,
  imports: [
    CommonModule, DatePipe, ReactiveFormsModule, UppercaseInputDirective, IonBadge, IonButton, IonButtons,
    IonContent, IonHeader, IonIcon, IonInput, IonItem, IonLabel, IonList,
    IonMenuButton, IonModal, IonSelect, IonSelectOption, IonTextarea, IonTitle, IonToolbar
  ]
})
export class OrdensServicoPage implements OnInit, OnDestroy {
  solicitacoes: SolicitacaoOs[] = [];
  erroCarregamento = '';
  detalhesAbertos = false;
  solicitacaoAtual: SolicitacaoOs | null = null;
  acompanhamentoForm!: FormGroup;
  urlsFoto: Record<string, string> = {};
  private temporizadorLembretes?: ReturnType<typeof setInterval>;
  private primeiraEntrada = true;

  private readonly fb = inject(FormBuilder);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly storage = inject(GestorOsStorageService);
  private readonly notificationService = inject(OsNotificationService);
  private readonly photoStorage = inject(OsPhotoStorageService);
  private readonly prazoService = inject(OsPrazoService);
  private readonly authService = inject(AuthService);
  private readonly toastController = inject(ToastController);
  private readonly alertController = inject(AlertController);

  constructor() {
    addIcons({ cameraOutline, sendOutline, printOutline, createOutline, trashOutline });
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
      observacao: ['']
    });

    void this.atualizarDados();
    this.temporizadorLembretes = setInterval(() => void this.atualizarDados(), 60 * 60 * 1000);
  }

  ngOnDestroy(): void {
    if (this.temporizadorLembretes) clearInterval(this.temporizadorLembretes);
    Object.values(this.urlsFoto).forEach(url => URL.revokeObjectURL(url));
  }

  // Agora é async e usa await
  async carregarSolicitacoes(): Promise<void> {
    try {
      this.solicitacoes = await this.storage.getSolicitacoes();
      this.erroCarregamento = '';
      this.changeDetector.markForCheck();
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
      const fotoAntes = await this.obterFotoParaImpressao(solicitacao.fotoAntesId);
      const fotoDepois = await this.obterFotoParaImpressao(solicitacao.fotoDepoisId);
      const dataAbertura = this.formatarDataHora(solicitacao.abertaEm);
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
              <p class="subtitle">Checklist ${this.escaparHtml(solicitacao.codigoChecklist)} · Revisão ${this.escaparHtml(solicitacao.revisaoChecklist || '-')} · Item ${this.escaparHtml(solicitacao.item)}</p>
            </header>

            <h2>Identificação</h2>
            <div class="grid">
              ${this.campoImpressao('Checklist', solicitacao.descricaoChecklist)}
              ${this.campoImpressao('Área responsável', solicitacao.area)}
              ${this.campoImpressao('Pergunta / verificação', solicitacao.pergunta)}
              ${this.campoImpressao('Resposta registrada', solicitacao.resposta)}
              ${this.campoImpressao('Solicitante', solicitacao.solicitante)}
              ${this.campoImpressao('Data de abertura', dataAbertura)}
            </div>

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
            <p class="description">${this.escaparHtml(solicitacao.observacoes || 'Nenhuma observação registrada.')}</p>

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

  private campoImpressao(rotulo: string, valor: string | null | undefined): string {
    return `<div class="field"><span class="label">${this.escaparHtml(rotulo)}</span><span class="value">${this.escaparHtml(valor || 'Não informado')}</span></div>`;
  }

  private fotoImpressao(rotulo: string, dataUrl: string | null, fotoId?: string | null): string {
    const evidencia = dataUrl
      ? `<img src="${dataUrl}" alt="${this.escaparHtml(rotulo)}">`
      : `<p>${fotoId ? 'Evidência cadastrada, mas indisponível neste dispositivo.' : 'Nenhuma foto anexada.'}</p>`;
    return `<div class="photo"><span class="label">${this.escaparHtml(rotulo)}</span>${evidencia}</div>`;
  }

  private async obterFotoParaImpressao(id?: string | null): Promise<string | null> {
    if (!id) return null;
    const foto = await this.photoStorage.obter(id);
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
      prazoCorrecao: solicitacao.prazoCorrecao || '',
      status: solicitacao.status,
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
    const statusNovo = dados.status as StatusSolicitacaoOs;
    const eventos: AcompanhamentoOs[] = [];

    if (prazoNovo !== (atual.prazoCorrecao || null)) {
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
      informadoPor: prazoNovo !== (atual.prazoCorrecao || null) ? usuario : atual.informadoPor || null,
      status: statusNovo,
      dataConclusao: statusNovo === 'CONCLUIDA' ? atual.dataConclusao || agora : null,
      observacoes: novaObservacao,
      historico: [...(atual.historico || []), ...eventos]
    };

    // Atualiza na API e recarrega
    await this.storage.atualizarSolicitacao(atual.id, atualizada);
    await this.carregarSolicitacoes();
    
    this.solicitacaoAtual = atualizada;
    this.acompanhamentoForm.patchValue({ observacao: '' });
    if (statusNovo === 'CONCLUIDA') this.fecharDetalhes();
  }

  async selecionarFoto(event: Event, tipo: 'antes' | 'depois'): Promise<void> {
    if (!this.podeEditarOs) return;
    const arquivo = (event.target as HTMLInputElement).files?.[0];
    const solicitacao = this.solicitacaoAtual;
    if (!arquivo || !solicitacao) return;

    const fotoId = `${solicitacao.id}-${tipo}`;
    try {
      await this.photoStorage.salvar(fotoId, arquivo);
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
      
      await this.storage.atualizarSolicitacao(solicitacao.id, atualizada);
      this.solicitacaoAtual = atualizada;
      await this.carregarFoto(atualizada, tipo);
      await this.carregarSolicitacoes();
      
    } catch (error) {
      console.error('Erro ao armazenar foto da OS:', error);
      await this.mostrarToast('Não foi possível armazenar a foto.', 'danger');
    }
  }

  private async carregarFoto(solicitacao: SolicitacaoOs, tipo: 'antes' | 'depois'): Promise<void> {
    const id = tipo === 'antes' ? solicitacao.fotoAntesId : solicitacao.fotoDepoisId;
    const chave = `${solicitacao.id}:${tipo}`;
    if (!id) return;
    const blob = await this.photoStorage.obter(id);
    if (!blob) return;
    if (this.urlsFoto[chave]) URL.revokeObjectURL(this.urlsFoto[chave]);
    this.urlsFoto[chave] = URL.createObjectURL(blob);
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

  // Ajustado para aguardar as chamadas do storage da API
  async reenviarNotificacao(solicitacao: SolicitacaoOs): Promise<void> {
    try {
      await this.notificationService.reenviarNotificacao(solicitacao.id);
      await this.mostrarToast(
        'Reenvio do e-mail solicitado. Acompanhe o status da notificação.',
        'success'
      );
    } catch (error) {
      console.error('Erro ao reenviar notificação da OS:', error);
      await this.mostrarToast('Não foi possível solicitar o reenvio do e-mail.', 'danger');
    }
    await this.carregarSolicitacoes();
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
                await Promise.all([
                  this.photoStorage.remover(solicitacao.fotoAntesId || `${solicitacao.id}-antes`),
                  this.photoStorage.remover(solicitacao.fotoDepoisId || `${solicitacao.id}-depois`)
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