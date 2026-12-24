// Legger dist på grenen gh-pages uten å røre arbeidskopien.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, cpSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
const root = process.cwd(), url = git(root, 'remote', 'get-url', 'origin'), sha = git(root, 'rev-parse', '--short', 'HEAD'), d = mkdtempSync(join(tmpdir(), 'sistehal-'));
try {
  cpSync(join(root, 'dist'), d, { recursive: true }); writeFileSync(join(d, '.nojekyll'), '');
  git(d, 'init', '-q', '-b', 'gh-pages'); git(d, 'config', 'user.name', git(root, 'config', 'user.name')); git(d, 'config', 'user.email', git(root, 'config', 'user.email'));
  git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', `Publiser ${sha}`); git(d, 'push', '-q', '-f', url, 'gh-pages'); console.log('Publisert', sha);
} finally { rmSync(d, { recursive: true, force: true }); }
