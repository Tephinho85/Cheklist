import { formatarObservacoesOs } from './observacoes-os';

function esperado(iso: string): string {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

describe('formatarObservacoesOs', () => {
  it('junta a data legível com a linha do autor', () => {
    expect(formatarObservacoesOs('2026-12-16T18:09:10.525Z\nSTEPHANY: TESTE'))
      .toBe(`${esperado('2026-12-16T18:09:10.525Z')} · STEPHANY: TESTE`);
  });

  it('formata várias observações seguidas', () => {
    const texto = '2026-12-16T18:09:10.525Z\nA: UM\n2026-12-17T10:00:00Z\nB: DOIS';
    expect(formatarObservacoesOs(texto)).toBe(
      `${esperado('2026-12-16T18:09:10.525Z')} · A: UM\n${esperado('2026-12-17T10:00:00Z')} · B: DOIS`
    );
  });

  it('mantém textos sem data como estão', () => {
    expect(formatarObservacoesOs('Registro de demonstração concluído.')).toBe('Registro de demonstração concluído.');
    expect(formatarObservacoesOs(null)).toBe('');
  });
});
