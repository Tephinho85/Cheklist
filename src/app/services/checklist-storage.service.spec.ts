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
});
