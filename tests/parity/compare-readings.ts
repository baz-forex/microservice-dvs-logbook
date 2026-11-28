import { equalForParity } from '../../src/common/normalizer';

const javaUrl = process.env.JAVA_BASE_URL;
const nestUrl = process.env.NEST_BASE_URL;
const route = process.env.PARITY_ROUTE || '/api/catalogos/divisas';

async function main(): Promise<void> {
  if (!javaUrl || !nestUrl) {
    console.log('Parity harness not executed: JAVA_BASE_URL and NEST_BASE_URL are required.');
    return;
  }
  const headers = { token: 'synthetic-token', 'x-id-acceso': 'synthetic-access' };
  const started = performance.now();
  const [java, nest] = await Promise.all([
    fetch(`${javaUrl}${route}`, { headers }),
    fetch(`${nestUrl}${route}`, { headers })
  ]);
  const [javaBody, nestBody] = await Promise.all([java.json(), nest.json()]);
  const equal = java.status === nest.status && equalForParity(javaBody, nestBody);
  console.log(JSON.stringify({ route, equal, javaStatus: java.status, nestStatus: nest.status, latencyMs: performance.now() - started }));
  if (!equal) process.exitCode = 1;
}

void main();
