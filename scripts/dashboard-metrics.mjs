// Writes public/dashboard-metrics.json for the admin dashboard (#/dashboard).
// Run from the repo root: node scripts/dashboard-metrics.mjs   (also at every backup)
import { execSync } from 'node:child_process';
import { writeFileSync, readFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { scanWorktrees } from './dashboard-worktrees.mjs';

// A worktree's .git file may hold another machine's path (e.g. /sessions/.../.git/worktrees/x). If it does not
// exist here, point GIT_DIR at the shared repo's .git/worktrees/x found by walking up the folders.
const env = { ...process.env };
let mainRepo = resolve('.');
try {
  if (statSync('.git').isFile()) {
    const gd = readFileSync('.git', 'utf8').replace(/^gitdir:\s*/, '').trim();
    const m = gd.match(/\.git[\\/]worktrees[\\/]([^\\/]+)[\\/]?$/);
    let dir = resolve('.');
    while (m && dir !== dirname(dir)) {
      dir = dirname(dir);
      const cand = resolve(dir, '.git', 'worktrees', m[1]);
      if (existsSync(cand)) { if (resolve(gd) !== cand) { env.GIT_DIR = cand; env.GIT_WORK_TREE = resolve('.'); } mainRepo = dir; break; }
    }
  }
} catch { /* not a worktree */ }
const git = (c) => { try { return execSync(`git -c safe.directory=* ${c}`, { encoding: 'utf8', maxBuffer: 64e6, env, stdio: ['ignore', 'pipe', 'pipe'] }).trim(); } catch (e) { if (process.env.DEBUG_METRICS) console.error('git failed:', c, String(e.stderr || e.message).trim()); return ''; } };
const UNIFIED = 'claude/combined-1213'; // the unified branch: a branch inside it has nothing left to merge
const head = git('rev-parse --abbrev-ref HEAD');
const base = git('rev-parse --verify -q origin/main') ? 'origin/main' : 'main';
const isSrc = (f) => /^src\/.*\.(js|jsx|css)$/.test(f);

// Lines of code per day: cumulative added minus removed in src (js, jsx, css).
const perDay = {};
let day = '';
for (const line of git('log --reverse --format=@%ad --date=short --numstat').split('\n')) {
  if (line.startsWith('@')) { day = line.slice(1); continue; }
  const [a, d, f] = line.split('\t');
  if (f && isSrc(f) && a !== '-') perDay[day] = (perDay[day] || 0) + Number(a) - Number(d);
}
let run = 0;
const trend = Object.keys(perDay).sort().map((d) => ({ date: d, lines: (run += perDay[d]) }));
const files = git('ls-files src').split('\n').filter(isSrc).length;

// Commits per day (last 14 days of activity).
const commitsByDay = {};
git('log --format=%ad --date=short').split('\n').filter(Boolean).forEach((d) => { commitsByDay[d] = (commitsByDay[d] || 0) + 1; });

// Branches: merged into the current branch? ahead of main? last commit date.
const merged = new Set(git('branch --merged HEAD --format="%(refname:short)"').split('\n'));
const branches = git('branch --format="%(refname:short)|%(committerdate:iso-strict)|%(objectname:short)"').split('\n').filter(Boolean).map((l) => {
  const [name, date, sha] = l.split('|');
  return { name, date, sha, merged: merged.has(name), inUnified: name === UNIFIED || !!git(`merge-base --is-ancestor ${name} ${UNIFIED} && echo y`), aheadOfMain: Number(git(`rev-list --count ${base}..${name}`)) || 0, aheadOfHead: Number(git(`rev-list --count HEAD..${name}`)) || 0 };
});
const worktrees = scanWorktrees(mainRepo, env.GIT_DIR ? { path: resolve('.'), env, branch: head } : null);

const pushes = git('for-each-ref refs/remotes/origin --format="%(committerdate:iso-strict)"').split('\n').filter(Boolean).sort();
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const out = {
  generatedAt: new Date().toISOString(),
  branch: head, version: pkg.version,
  lines: trend.at(-1)?.lines ?? 0, files, trend,
  commitsTotal: Number(git('rev-list --count HEAD')), aheadOfMain: Number(git(`rev-list --count ${base}..HEAD`)) || 0,
  lastCommit: git('log -1 --format=%cI'), lastPush: pushes.at(-1) || null,
  mainLastCommit: git(`log -1 --format=%cI ${base}`) || null,
  uncommitted: git('status --porcelain').split('\n').filter(Boolean).length,
  commitsByDay, branches, worktrees,
};
mkdirSync('public', { recursive: true });
writeFileSync('public/dashboard-metrics.json', JSON.stringify(out, null, 1));
console.log(`dashboard-metrics: ${worktrees.length} worktrees, ${out.lines} lines, ${out.files} files, ${branches.length} branches, ${out.aheadOfMain} ahead of main`);
