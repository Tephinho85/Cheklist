import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { GestorOsStorageService } from './gestor-os-storage.service';

describe('GestorOsStorageService', () => {
  let service: GestorOsStorageService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(GestorOsStorageService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('deletes an OS through the API using its encoded identifier', async () => {
    const request = service.excluirSolicitacao('os/1');
    const httpRequest = httpTesting.expectOne(
      `${environment.apiBaseUrl}/service-orders/os%2F1`
    );

    expect(httpRequest.request.method).toBe('DELETE');
    httpRequest.flush(null);
    await request;
  });
});
