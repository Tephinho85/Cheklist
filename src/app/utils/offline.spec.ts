import { HttpErrorResponse } from '@angular/common/http';
import { ErroSemConexao, comCacheOffline, ehFalhaDeConexao, lerCacheOffline } from './offline';

describe('offline', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('user_profile', JSON.stringify({ id: 'u1' }));
  });

  it('separa falha de conexão de erro de validação da API', () => {
    expect(ehFalhaDeConexao(new HttpErrorResponse({ status: 0 }))).toBe(true);
    expect(ehFalhaDeConexao(new HttpErrorResponse({ status: 504 }))).toBe(true);
    expect(ehFalhaDeConexao(new ErroSemConexao())).toBe(true);
    expect(ehFalhaDeConexao({ name: 'TimeoutError' })).toBe(true);
    expect(ehFalhaDeConexao(new HttpErrorResponse({ status: 400 }))).toBe(false);
    expect(ehFalhaDeConexao(new HttpErrorResponse({ status: 401 }))).toBe(false);
    expect(ehFalhaDeConexao(new Error('outro'))).toBe(false);
  });

  it('guarda a lista e devolve a cópia quando a conexão cai', async () => {
    expect(await comCacheOffline('lista', async () => [1, 2])).toEqual([1, 2]);
    expect(lerCacheOffline('lista')).toEqual([1, 2]);
    const semRede = comCacheOffline('lista', async () => { throw new HttpErrorResponse({ status: 0 }); });
    expect(await semRede).toEqual([1, 2]);
  });

  it('não usa a cópia para erros da API nem para outro usuário', async () => {
    await comCacheOffline('lista', async () => ['a']);
    await expect(
      comCacheOffline('lista', async () => { throw new HttpErrorResponse({ status: 403 }); })
    ).rejects.toBeInstanceOf(HttpErrorResponse);
    localStorage.setItem('user_profile', JSON.stringify({ id: 'u2' }));
    await expect(
      comCacheOffline('lista', async () => { throw new HttpErrorResponse({ status: 0 }); })
    ).rejects.toBeInstanceOf(HttpErrorResponse);
  });
});
