import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { ChecklistStorageService } from './checklist-storage.service';

describe('ChecklistStorageService', () => {
  let service: ChecklistStorageService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(ChecklistStorageService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('maps API checklists and leaves legacy records unassigned to an area', async () => {
    const loading = service.carregarChecklistsDaApi();
    const request = httpTesting.expectOne(`${environment.apiBaseUrl}/checklists`);
    request.flush([
      { code: '000010', revision: '01', description: 'Checklist antigo', items: [] },
      { code: '000011', revision: '01', description: 'Checklist novo', sector: 'Logística', items: [] }
    ]);

    const checklists = await loading;
    expect(checklists[0].setor).toBe('');
    expect(checklists[1].setor).toBe('Logística');
  });

  it('sem internet usa a última lista de checklists baixada no aparelho', async () => {
    localStorage.setItem('user_profile', JSON.stringify({ id: 'u1' }));
    const primeira = service.carregarChecklistsDaApi();
    httpTesting.expectOne(`${environment.apiBaseUrl}/checklists`)
      .flush([{ code: '000020', revision: '01', description: 'PRÉ-USO', kind: 'PRE_USO', require_signature: true, items: [] }]);
    await primeira;

    const semRede = service.carregarChecklistsDaApi();
    httpTesting.expectOne(`${environment.apiBaseUrl}/checklists`).error(new ProgressEvent('error'));
    const checklists = await semRede;
    expect(checklists[0].codigo).toBe('000020');
    expect(checklists[0].tipo).toBe('PRE_USO');
    expect(checklists[0].exigeAssinatura).toBe(true);
  });

  it('envia a assinatura junto com a inspeção', async () => {
    const gravando = service.saveInspecao({
      id: 'inspecao-1', codigoChecklist: '000020', descricao: 'PRÉ-USO', revisao: '01',
      dataExecucao: '2026-12-16T10:00:00.000Z', responsavel: 'JOÃO', respostas: [],
      assinatura: 'data:image/png;base64,AAAA', assinadaEm: '2026-12-16T09:59:00.000Z'
    });
    const requisicao = httpTesting.expectOne(`${environment.apiBaseUrl}/inspections`);
    expect(requisicao.request.body.signature).toBe('data:image/png;base64,AAAA');
    expect(requisicao.request.body.signed_at).toBe('2026-12-16T09:59:00.000Z');
    requisicao.flush({ id: 'inspecao-1' });
    await gravando;
    httpTesting.expectOne(`${environment.apiBaseUrl}/inspections`).flush([]);
  });
});
