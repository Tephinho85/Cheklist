import test from 'node:test';
import assert from 'node:assert/strict';
import { dataLocalMaisDias, diasDePrazo, imagemValida, normalizarNomeSetor } from '../src/regras.js';

test('prazo automático soma dias corridos na data local da empresa', () => {
  // 16/12/2026 23:30 em São Paulo ainda é dia 16 (já é dia 17 em UTC).
  const aberturaNoite = new Date('2026-12-17T02:30:00Z');
  assert.equal(dataLocalMaisDias(aberturaNoite, 0), '2026-12-16');
  assert.equal(dataLocalMaisDias(aberturaNoite, 3), '2026-12-19');
  // Vira mês e ano corretamente.
  assert.equal(dataLocalMaisDias(new Date('2026-12-30T15:00:00Z'), 7), '2027-01-06');
});

test('dias de prazo aceitam apenas inteiros de 0 a 365', () => {
  assert.equal(diasDePrazo(undefined, 7), 7);
  assert.equal(diasDePrazo('', 7), 7);
  assert.equal(diasDePrazo('3', 7), 3);
  assert.equal(diasDePrazo(0, 7), 0);
  assert.ok(Number.isNaN(diasDePrazo(-1, 7)));
  assert.ok(Number.isNaN(diasDePrazo(2.5, 7)));
  assert.ok(Number.isNaN(diasDePrazo(400, 7)));
});

test('nome do setor fica em maiúsculas e sem espaços extras', () => {
  assert.equal(normalizarNomeSetor('  manutenção   geral '), 'MANUTENÇÃO GERAL');
});

test('foto só é aceita se o conteúdo for realmente a imagem declarada', () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const webp = Buffer.from('RIFF0000WEBPVP8 ', 'ascii');
  assert.equal(imagemValida(jpeg, 'image/jpeg'), true);
  assert.equal(imagemValida(png, 'image/png'), true);
  assert.equal(imagemValida(webp, 'image/webp'), true);
  assert.equal(imagemValida(jpeg, 'image/png'), false);
  assert.equal(imagemValida(Buffer.from('<html><script>x</script></html>'), 'image/jpeg'), false);
  assert.equal(imagemValida(Buffer.alloc(4), 'image/jpeg'), false);
});
