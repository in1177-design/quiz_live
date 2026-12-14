// Local live scan of the git worktrees on this computer: what is being worked on right now,
// including work that is not committed or pushed yet. Used by dashboard-metrics.mjs.
import { execFileSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

let extraEnv = null; // set for the folder this script runs in when its .git pointer is broken
const run = (cwd, args) => {
  try { return execFileSync('git', ['-c', 'safe.directory=*', ...args], { cwd, env: extraEnv && resolve(cwd) === extraEnv.path ? extraEnv.env : process.env, encoding: 'utf8', maxBuffer: 64e6, stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; }
};

const MERGE_TARGET = 'claude/combined-1213'; // the unified branch: a branch inside it counts as merged
const execFileOk = (cwd, args) => { try { execFileSync('git', args, { cwd, stdio: 'ignore' }); return true; } catch { return false; } };

export function scanWorktrees(mainRepo, self) {
  extraEnv = self ? { path: resolve(self.path), env: self.env } : null;
  const blocks = run(mainRepo, ['worktree', 'list', '--porcelain']).split(/\n\n+/).filter(Boolean);
  const out = [];
  if (self && !blocks.some((b) => b.includes(`worktree ${resolve(self.path).replace(/\\/g, '/')}`))) blocks.push(`worktree ${resolve(self.path)}\nbranch refs/heads/${self.branch}`);
  for (const b of blocks) {
    const f = {};
    for (const line of b.split('\n')) { const i = line.indexOf(' '); f[i < 0 ? line : line.slice(0, i)] = i < 0 ? true : line.slice(i + 1); }
    const path = f.worktree;
    if (!path || f.prunable || !/^[A-Za-z]:|^\\\\/.test(path) || !existsSync(path)) continue; // skip prunable and Linux paths
    const branch = f.branch ? f.branch.replace('refs/heads/', '') : '(detached)';
    const changed = run(path, ['status', '--porcelain']).split('\n').filter(Boolean);
    const hasUp = !!run(path, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}']);
    const baseRef = hasUp ? '@{u}' : (run(path, ['rev-parse', '--verify', '-q', 'origin/main']) ? 'origin/main' : 'main');
    const unpushed = Number(run(path, ['rev-list', '--count', `${baseRef}..HEAD`])) || 0;
    const lastCommit = run(path, ['log', '-1', '--format=%cI']);
    const subject = run(path, ['log', '-1', '--format=%s']);
    let newest = lastCommit ? new Date(lastCommit).getTime() : 0;
    for (const l of changed) {
      const name = l.slice(3).replace(/^"|"$/g, '').split(' -> ').pop();
      try { newest = Math.max(newest, statSync(resolve(path, name)).mtimeMs); } catch { /* deleted file */ }
    }
    const merged = branch !== '(detached)' && execFileOk(mainRepo, ['merge-base', '--is-ancestor', branch, MERGE_TARGET]);
    out.push({ branch, merged, path: path.replace(/\\/g, '/'), uncommitted: changed.length, unpushed, hasUpstream: hasUp, lastChange: newest ? new Date(newest).toISOString() : null, lastCommit: lastCommit || null, subject });
  }
  return out.sort((a, b) => (b.lastChange || '').localeCompare(a.lastChange || ''));
}
