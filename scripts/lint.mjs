import { execFileSync } from 'node:child_process';

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], { encoding: 'utf8' })
  .split('\0').filter(path => path.endsWith('.mjs'));
for (const file of new Set(files)) execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
execFileSync('git', ['diff', '--check', 'HEAD'], { stdio: 'inherit' });
