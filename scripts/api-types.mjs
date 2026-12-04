// npm run api:types: writes the backend's OpenAPI schema, then the TypeScript types generated from it.
import path from 'node:path';
import { ROOT, run } from './lib/proc.mjs';

const dir = path.join('frontend', 'src', 'lib', 'api');
let code = await run('uv', ['run', 'python', '-m', 'backend.export_openapi']);
if (code === 0) {
  code = await run(process.execPath, [
    path.join(ROOT, 'node_modules', 'openapi-typescript', 'bin', 'cli.js'),
    path.join(dir, 'openapi.json'),
    '-o',
    path.join(dir, 'schema.d.ts'),
  ]);
}
process.exit(code);
