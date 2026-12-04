// npm run seed (RUN-5): asks first, then replaces all data with fresh sample data.
import readline from 'node:readline/promises';
import { available, run } from './lib/proc.mjs';

const args = process.argv.slice(2);
const yes = args.includes('--yes');
const large = args.includes('--large');
const QUESTION =
  'This replaces all your Accountable data with the sample data. Your current data can\'t be recovered. Type yes to continue: ';

if (!yes) {
  if (!process.stdin.isTTY) {
    console.error('npm run seed needs a terminal to ask before it replaces your data. To skip the question, run npm run seed -- --yes');
    process.exit(1);
  }
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = (await rl.question(QUESTION)).trim().toLowerCase();
  rl.close();
  if (answer !== 'yes') {
    console.log('Nothing was changed.');
    process.exit(0);
  }
}

if (!available('uv')) {
  console.error('uv isn\'t installed. Install it from https://docs.astral.sh/uv/ first.');
  process.exit(1);
}
const code = await run('uv', ['run', 'python', '-m', 'backend.seed', ...(large ? ['--large'] : [])]);
if (code === 0) console.log('If Accountable is open in your browser, refresh the page.');
process.exit(code);
