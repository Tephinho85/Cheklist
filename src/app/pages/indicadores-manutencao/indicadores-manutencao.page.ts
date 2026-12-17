import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  IonBadge, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonItem, IonLabel, IonMenuButton,
  IonSegment, IonSegmentButton, IonSelect, IonSelectOption, IonTitle, IonToolbar
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { chevronBackOutline, chevronForwardOutline } from 'ionicons/icons';
import { CRITICIDADES } from '../../models/checklist.model';
import { IndicadoresManutencao, IndicadorEquipamento, PlanoPreventivo } from '../../models/manutencao.model';
import { ManutencaoService } from '../../services/manutencao.service';
import { AuthService } from '../../services/auth.service';
import { SetorService } from '../../services/setor.service';

interface MesGrafico {
  rotulo: string;
  abertas: number;
  concluidas: number;
  mttrHoras: number | null;
}

/** Painel de manutenção: OS, MTTR, MTBF, disponibilidade e cumprimento das preventivas. */
@Component({
  selector: 'app-indicadores-manutencao',
  templateUrl: './indicadores-manutencao.page.html',
  styleUrls: ['./indicadores-manutencao.page.scss'],
  standalone: true,
  imports: [
    CommonModule, IonBadge, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonItem, IonLabel,
    IonMenuButton, IonSegment, IonSegmentButton, IonSelect, IonSelectOption, IonTitle, IonToolbar
  ]
})
export class IndicadoresManutencaoPage implements OnInit {
  private readonly manutencao = inject(ManutencaoService);
  private readonly authService = inject(AuthService);
  private readonly setorService = inject(SetorService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  periodo = this.mesAtual();
  meses = 1;
  setor = '';
  setores: string[] = [];
  dados: IndicadoresManutencao | null = null;
  carregando = false;
  erro = '';
  /** Mês sob o cursor/toque no gráfico (tooltip). */
  mesEmDestaque: MesGrafico | null = null;
  verTabelaMensal = false;

  readonly criticidades = [...CRITICIDADES.map(item => ({ chave: item.valor as string, rotulo: item.rotulo })),
    { chave: 'SEM', rotulo: 'Sem criticidade' }];

  constructor() {
    addIcons({ chevronBackOutline, chevronForwardOutline });
  }

  async ngOnInit(): Promise<void> {
    this.setores = this.authService.veTodosSetores()
      ? await this.setorService.listar().then(lista => lista.map(item => item.nome).sort()).catch(() => [])
      : this.authService.setoresDoUsuario();
    await this.carregar();
  }

  async carregar(): Promise<void> {
    this.carregando = true;
    this.erro = '';
    this.mesEmDestaque = null;
    try {
      this.dados = await this.manutencao.indicadores(this.periodo, this.meses, this.setor || undefined);
    } catch (error: any) {
      console.error('Erro ao carregar indicadores:', error);
      this.erro = error?.error?.error || 'Não foi possível carregar os indicadores.';
      this.dados = null;
    } finally {
      this.carregando = false;
      this.changeDetector.markForCheck();
    }
  }

  alterarMes(delta: number): void {
    const [ano, mes] = this.periodo.split('-').map(Number);
    const data = new Date(ano, mes - 1 + delta, 1);
    this.periodo = `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}`;
    void this.carregar();
  }

  mudarJanela(event: CustomEvent): void {
    this.meses = Number(event.detail?.value) || 1;
    void this.carregar();
  }

  mudarSetor(event: CustomEvent): void {
    this.setor = event.detail?.value || '';
    void this.carregar();
  }

  get rotuloPeriodo(): string {
    const [ano, mes] = this.periodo.split('-').map(Number);
    const fim = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(new Date(ano, mes - 1, 1));
    if (this.meses === 1) return fim;
    const inicio = new Intl.DateTimeFormat('pt-BR', { month: 'short', year: 'numeric' })
      .format(new Date(ano, mes - this.meses, 1)).replace('.', '');
    return `${inicio} a ${fim}`;
  }

  // ---------- formatação ----------

  percentual(valor: number | null | undefined): string {
    return valor === null || valor === undefined ? '—' : `${valor.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}%`;
  }

  disponibilidade(valor: number | null | undefined): string {
    return valor === null || valor === undefined ? '—' : this.percentual(valor * 100);
  }

  /** Horas curtas em "h"; a partir de 2 dias, em dias. */
  horas(valor: number | null | undefined): string {
    if (valor === null || valor === undefined) return '—';
    if (valor < 48) return `${valor.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h`;
    return `${(valor / 24).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} dias`;
  }

  formatarData(data: string | null): string {
    if (!data) return '—';
    const [ano, mes, dia] = data.split('-');
    return `${dia}/${mes}/${ano}`;
  }

  rotuloPlano(plano: PlanoPreventivo): string {
    if (plano.situacao === 'VENCIDO') return `⛔ vencido há ${Math.abs(plano.dias)} dia(s)`;
    return plano.dias === 0 ? '⚠️ vence hoje' : `⚠️ vence em ${plano.dias} dia(s)`;
  }

  /** Situação do equipamento com ícone + palavra (a cor nunca é a única pista). */
  rotuloDisponibilidade(item: IndicadorEquipamento): { texto: string; cor: string } {
    if (item.situacao === 'BLOQUEADO') return { texto: '⛔ Bloqueado', cor: 'danger' };
    if (item.disponibilidade !== null && item.disponibilidade < 0.9) return { texto: '⚠️ Baixa disponibilidade', cor: 'warning' };
    return { texto: '✅ Liberado', cor: 'success' };
  }

  // ---------- gráfico abertas x concluídas ----------

  get mesesGrafico(): MesGrafico[] {
    return this.dados?.porMes || [];
  }

  /** Topo da escala do gráfico: um número "redondo" acima do maior valor. */
  get escalaMaxima(): number {
    const maior = Math.max(1, ...this.mesesGrafico.flatMap(mes => [mes.abertas, mes.concluidas]));
    const passo = maior <= 5 ? 1 : maior <= 20 ? 5 : maior <= 50 ? 10 : Math.pow(10, Math.floor(Math.log10(maior)));
    return Math.ceil(maior / passo) * passo;
  }

  get linhasDeGrade(): number[] {
    const topo = this.escalaMaxima;
    return [0, 0.5, 1].map(fracao => Math.round(topo * fracao));
  }

  altura(valor: number): string {
    return `${(valor / this.escalaMaxima) * 100}%`;
  }

  destacar(mes: MesGrafico | null): void {
    this.mesEmDestaque = mes;
  }

  // ---------- backlog por criticidade ----------

  get maiorBacklog(): number {
    const porCriticidade = this.dados?.resumo.porCriticidade || {};
    return Math.max(1, ...Object.values(porCriticidade));
  }

  backlog(chave: string): number {
    return this.dados?.resumo.porCriticidade?.[chave] || 0;
  }

  larguraBacklog(chave: string): string {
    return `${(this.backlog(chave) / this.maiorBacklog) * 100}%`;
  }

  private mesAtual(): string {
    const hoje = new Date();
    return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
  }
}
