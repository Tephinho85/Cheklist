import { TestBed } from '@angular/core/testing';
import { ChecklistStorageService } from '../../services/checklist-storage.service';
import { DashboardChecklistResultado } from '../../services/dashboard-checklist.service';
import { DashboardChecklistsPage } from './dashboard-checklists.page';

describe('DashboardChecklistsPage', () => {
  function resultado(periodo: string, quantidadeRealizada: number): DashboardChecklistResultado {
    return {
      periodo,
      quantidadePrevista: 4,
      quantidadeRealizada,
      realizadasComMeta: quantidadeRealizada,
      percentualCumprimento: quantidadeRealizada * 25,
      pendencias: 4 - quantidadeRealizada,
      porChecklist: [],
      porResponsavel: [],
      porPeriodo: [],
      semMeta: []
    };
  }

  it('ignores a late response from the previously selected month', async () => {
    let concluirPrimeiraRequisicao!: (value: DashboardChecklistResultado) => void;
    const primeiraRequisicao = new Promise<DashboardChecklistResultado>(resolve => {
      concluirPrimeiraRequisicao = resolve;
    });
    let quantidadeRequisicoes = 0;
    const storage = {
      obterDashboardDaApi: (periodo: string) => {
        quantidadeRequisicoes += 1;
        return quantidadeRequisicoes === 1
          ? primeiraRequisicao
          : Promise.resolve(resultado(periodo, 2));
      },
      carregarChecklistsDaApi: async () => [],
      carregarHistoricoDaApi: async () => []
    };

    TestBed.configureTestingModule({
      providers: [{ provide: ChecklistStorageService, useValue: storage }]
    });
    const page = TestBed.createComponent(DashboardChecklistsPage).componentInstance;

    page.periodo = '2026-09';
    const requisicaoAntiga = page.atualizarDashboard();
    page.periodo = '2026-10';
    await page.atualizarDashboard();
    concluirPrimeiraRequisicao(resultado('2026-09', 0));
    await requisicaoAntiga;

    expect(page.resultado.periodo).toBe('2026-10');
    expect(page.resultado.quantidadeRealizada).toBe(2);
    expect(page.carregando).toBe(false);
  });
});
