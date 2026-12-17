import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let httpTesting: HttpTestingController;
  const urlLogin = `${environment.apiBaseUrl}/auth/login`;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(AuthService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
    vi.useRealTimers();
  });

  it('acorda a API chamando o health check e ignora falhas', () => {
    service.aquecerServidor();
    httpTesting.expectOne(`${environment.apiBaseUrl}/health`)
      .flush({ ok: false }, { status: 503, statusText: 'Service Unavailable' });
  });

  it('repete o login enquanto o Render responde que a API está iniciando', async () => {
    vi.useFakeTimers();
    const login = service.login('joao', '1234');

    httpTesting.expectOne(urlLogin).flush('', { status: 502, statusText: 'Bad Gateway' });
    await vi.advanceTimersByTimeAsync(3_000);
    httpTesting.expectOne(urlLogin).flush({ token: 'abc', user: { id: '1', login: 'JOAO', permissions: [] } });

    await expect(login).resolves.toMatchObject({ success: true });
    expect(localStorage.getItem('token')).toBe('abc');
  });

  it('não repete o login quando a senha está errada', async () => {
    const login = service.login('joao', 'errada');

    httpTesting.expectOne(urlLogin)
      .flush({ error: 'Usuário ou senha inválidos.' }, { status: 401, statusText: 'Unauthorized' });

    await expect(login).resolves.toEqual({ success: false, message: 'Usuário ou senha inválidos.', semConexao: false });
  });
});
