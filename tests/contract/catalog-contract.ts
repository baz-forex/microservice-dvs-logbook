import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const brunoDir = '/Users/phinder2024/Devs/BAZ/backend/divisas/coleccion-bruno-apd/LEGACY/CATALOGOS';
const expected = new Set([
  'GET /api/catalogos/paises', 'GET /api/catalogos/estados', 'GET /api/catalogos/divisas',
  'PUT /api/catalogos/divisas', 'POST /api/catalogos/divisas/registrar', 'GET /api/catalogos/identificaciones',
  'GET /api/catalogos/estatus-cotizacion', 'GET /api/catalogos/TipoOperacion', 'GET /api/catalogos/TipoCliente',
  'GET /api/catalogos/campanias/PerfilCliente', 'GET /api/catalogos/campanias/TipoLimite',
  'GET /api/catalogos/campanias/TipoAcumulado', 'GET /api/catalogos/campanias/Estatus',
  'GET /api/catalogos/campanias/RangoEdades'
]);

export function readBrunoOperations(): Set<string> {
  const operations = new Set<string>();
  for (const file of fs.readdirSync(brunoDir).filter(item => item.endsWith('.yml'))) {
    const source = fs.readFileSync(path.join(brunoDir, file), 'utf8');
    const method = source.match(/^\s*method:\s*(GET|PUT|POST|PATCH|DELETE)\s*$/m)?.[1];
    const url = source.match(/^\s*url:\s*"\{\{baseUrl\}\}\{\{contextPath\}\}([^"]+)"\s*$/m)?.[1];
    if (method && url && url.startsWith('/api/catalogos/')) operations.add(`${method} ${url}`);
  }
  return operations;
}

export function verifyBrunoContract(): void {
  const operations = readBrunoOperations();
  assert.deepEqual(operations, expected);
  assert.equal(operations.size, 14);
  assert.equal([...operations].some(item => item.includes('/api/tef/catOperaciones')), false);
}

if (require.main === module) {
  verifyBrunoContract();
  console.log(`Bruno contract passed: ${expected.size} operations`);
}
