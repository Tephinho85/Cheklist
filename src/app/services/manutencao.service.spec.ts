import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { ManutencaoService } from './manutencao.service';

describe('ManutencaoService', () => {
  let service: ManutencaoService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(ManutencaoService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('converte o plano da API com a OS aberta e a situação', () => {
    const plano = ManutencaoService.planoFromApi({
      id: 'p1', asset_id: 'a1', asset_tag: 'EMP-01', asset_description: 'EMPILHADEIRA', area: 'OFICINA',
      title: 'TROCA DE ÓLEO', tasks: '', interval_days: 90, lead_days: 7, next_due: '2026-12-20',
      last_done_at: null, manager_id: null, criticality: 'ALTA', active: true, situacao: 'PROXIMO', dias: 4,
      open_order: { id: 'os-1', number: 'OS-2026-00010', status: 'PENDENTE', deadline: '2026-12-20' }
    });
    expect(plano.equipamentoTag).toBe('EMP-01');
    expect(plano.intervaloDias).toBe(90);
    expect(plano.situacao).toBe('PROXIMO');
    expect(plano.osAberta?.numero).toBe('OS-2026-00010');
  });

  it('envia o plano no formato da API', async () => {
    const salvando = service.salvarPlano({
      equipamentoId: 'a1', titulo: 'LUBRIFICAÇÃO', intervaloDias: 30, antecedenciaDias: 5,
      proximaData: '2027-01-10', criticidade: 'MEDIA'
    });
    const requisicao = httpTesting.expectOne(`${environment.apiBaseUrl}/maintenance-plans`);
    expect(requisicao.request.method).toBe('POST');
    expect(requisicao.request.body).toMatchObject({
      asset_id: 'a1', title: 'LUBRIFICAÇÃO', interval_days: 30, lead_days: 5, next_due: '2027-01-10',
      criticality: 'MEDIA', active: true
    });
    requisicao.flush({});
    await salvando;
  });

  it('pede os indicadores com período, janela e setor', async () => {
    const carregando = service.indicadores('2026-12', 3, 'OFICINA');
    const requisicao = httpTesting.expectOne(
      `${environment.apiBaseUrl}/maintenance-indicators?period=2026-12&months=3&area=OFICINA`);
    requisicao.flush({ resumo: {}, porSetor: [], porMes: [], porEquipamento: [], preventivas: { vencidas: [], proximas: [], total: 0 } });
    const dados = await carregando;
    expect(dados.preventivas.total).toBe(0);
  });
});

