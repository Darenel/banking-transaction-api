import { mkdir, writeFile } from 'node:fs/promises';
import openapiTS, { astToString } from 'openapi-typescript';

const url = 'http://localhost:8090/v3/api-docs';
const outDir = new URL('../src/api/generated/', import.meta.url);
try {
  await mkdir(outDir, { recursive: true });
  const ast = await openapiTS(new URL(url));
  await writeFile(new URL('banking.ts', outDir), `// Source: ${url} (openapi-typescript).\n${astToString(ast)}`);
  console.log(`OK banking <- ${url}`);
} catch (error) {
  console.error(`FAIL banking <- ${url}: ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
}
