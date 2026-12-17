// Roda o `ng test` com a letra do drive em maiúscula (D:\ em vez de d:\).
// No Windows, quando o terminal abre em "d:\..." (como faz o VS Code), o Vitest
// carrega o próprio módulo por dois caminhos diferentes e todos os testes falham
// com "Vitest failed to find the runner". Os argumentos são repassados ao ng test.
const { spawnSync } = require('node:child_process');

const cwd = process.cwd().replace(/^[a-z](?=:)/, letra => letra.toUpperCase());
const resultado = spawnSync('npx', ['ng', 'test', ...process.argv.slice(2)], {
  cwd,
  stdio: 'inherit',
  shell: true
});
process.exit(resultado.status ?? 1);
