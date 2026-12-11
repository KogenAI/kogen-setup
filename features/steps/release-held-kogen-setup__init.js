'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');
const {spawn, spawnSync} = require('node:child_process');
const SLUG = 'release-held-kogen-setup';
const ROOT = process.cwd();
const FEATURE = `.kogen/intents/${SLUG}/acceptance.feature`;
const CONFIG = '.kogen/project.yaml', MODELS = '.kogen/models.yaml';
let buildDir, executable;
function sync(exe, args, cwd, env = process.env) {
  const r = spawnSync(exe, args, {cwd, env, encoding: 'utf8', timeout: 100000, maxBuffer: 8 * 1024 * 1024});
  assert.equal(r.status, 0, `${exe} ${args.join(' ')} failed: ${r.error || ''}\n${r.stdout || ''}${r.stderr || ''}`);
  return r.stdout;
}
function build() {
  if (executable) return;
  buildDir = fs.mkdtempSync(path.join(os.tmpdir(), 'release-held-build-'));
  executable = path.join(buildDir, 'kogen-setup');
  sync('go', ['build', '-o', executable, './cmd/kogen-setup'], ROOT, {...process.env, GOFLAGS: '-trimpath'});
}
function run(exe, repo, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(exe, [repo], {cwd: ROOT, env});
    let stdout = '', stderr = '';
    const timer = setTimeout(() => { child.kill('SIGKILL'); reject(new Error('Init exceeded 30 seconds')); }, 30000);
    child.stdout.on('data', b => stdout += b);
    child.stderr.on('data', b => stderr += b);
    child.on('error', e => { clearTimeout(timer); reject(e); });
    child.on('close', status => {
      clearTimeout(timer);
      try {
        const result = JSON.parse(stdout);
        assert.equal(result.exit, status, `CLI JSON/process exit differ: ${stdout}\n${stderr}`);
        resolve({status, result, stderr});
      } catch (e) { reject(e); }
    });
  });
}
async function fixture(exe, fn) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'release-held-'));
  const repo = path.join(base, 'repo'), home = path.join(base, 'home'), bin = path.join(base, 'bin');
  for (const dir of [repo, home, bin, path.join(home, '.kogen/credentials')]) fs.mkdirSync(dir, {recursive: true});
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_') && !k.startsWith('KOGEN_') && !['HOME', 'EMAIL', 'GOFLAGS'].includes(k)));
  Object.assign(env, {HOME: home, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0', KOGEN_NODE: path.join(bin, 'node'), KOGEN_CUCUMBER: bin});
  fs.writeFileSync(env.KOGEN_NODE, '#!/bin/sh\n[ -n "$KOGEN_ACCEPTANCE_REPORT" ] && echo "{}" > "$KOGEN_ACCEPTANCE_REPORT"\nexit 0\n', {mode: 0o755});
  fs.writeFileSync(path.join(home, '.kogen/credentials/chatgpt.json'), JSON.stringify({client_id: 'oaiapp_fixture', access_token: 'fake-access', refresh_token: 'fake-refresh', expires_at: 4102444800}));
  const git = (...args) => sync('git', args, repo, env);
  const write = (p, bytes) => { fs.mkdirSync(path.dirname(path.join(repo, p)), {recursive: true}); fs.writeFileSync(path.join(repo, p), bytes); };
  git('init', '-q'); git('config', 'user.name', 'Init Fixture'); git('config', 'user.email', 'init@example.invalid'); git('config', 'commit.gpgsign', 'false');
  const hooks = path.join(base, 'hooks'); fs.mkdirSync(hooks); git('config', 'core.hooksPath', hooks);
  write('README.md', '# fixture\n'); write('notes.txt', 'committed notes\n');
  git('add', '-A'); git('commit', '-qm', 'Seed');
  write('notes.txt', 'unrelated local notes\n'); git('add', 'notes.txt');
  let requests = 0;
  const server = http.createServer((req, res) => { req.resume(); req.on('end', () => { requests++; res.writeHead(400); res.end('{"error":{"message":"no discovery expected"}}'); }); });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  env.KOGEN_PROVIDER_URL = `http://127.0.0.1:${server.address().port}`;
  const snapshot = paths => Object.fromEntries(paths.map(p => [p, fs.existsSync(path.join(repo, p)) ? fs.readFileSync(path.join(repo, p)).toString('base64') : null]));
  const state = paths => ({head: git('rev-parse', 'HEAD'), count: git('rev-list', '--count', 'HEAD'), index: git('diff', '--cached', '--binary'), files: snapshot([...paths, 'notes.txt'])});
  try { return await fn({repo, git, write, snapshot, state, requests: () => requests, invoke: () => run(exe, repo, env)}); }
  finally { await new Promise(resolve => server.close(resolve)); fs.rmSync(base, {recursive: true, force: true}); }
}
async function handWritten(exe, c) {
  await fixture(exe, async f => {
    const seed = f.git('rev-parse', 'HEAD').trim();
    const staged = f.git('diff', '--cached', '--binary');
    f.write(CONFIG, c.config);
    f.write(MODELS, c.models);
    const r = await f.invoke();
    assert.equal(r.status, 0, `Init refused hand-written Kogen files: ${r.result.error}\n${r.stderr}`);
    assert.equal(r.result.error, null, 'Init returned an error');
    assert.equal(Number(f.git('rev-list', '--count', 'HEAD')), 2, 'Init must create exactly one commit');
    assert.equal(f.git('rev-parse', 'HEAD^').trim(), seed, 'commit has the wrong parent');
    assert.equal(f.git('log', '-1', '--format=%s').trim(), c.subject);
    const names = f.git('diff-tree', '--no-commit-id', '--name-only', '-r', 'HEAD').trim().split('\n').sort();
    assert.deepEqual(names, [...c.paths].sort(), 'commit holds other paths or omits a hand-written file');
    assert.equal(f.git('show', `HEAD:${CONFIG}`), c.config, 'committed configuration bytes differ');
    assert.equal(f.git('show', `HEAD:${MODELS}`), c.models, 'committed models bytes differ');
    assert.equal(f.git('diff', '--cached', '--binary'), staged, 'Init consumed unrelated staged work');
    assert.equal(f.requests(), 0, 'Init asked the model about hand-written files');
    const head = f.git('rev-parse', 'HEAD');
    const again = await f.invoke();
    assert.equal(again.status, 0, `second Init failed: ${again.result.error}`);
    assert.ok(again.stderr.includes('Kogen is already initialized'), `second Init did not report initialization: ${again.stderr}`);
    assert.equal(f.git('rev-parse', 'HEAD'), head, 'second Init changed history');
  });
}
async function unrelated(exe, c) {
  await fixture(exe, async f => {
    f.write(CONFIG, c.config);
    f.write(MODELS, c.models);
    f.write('features/steps/README.md', c.localReadme);
    f.write('.gitignore', c.localIgnore);
    const before = f.state(c.paths);
    const r = await f.invoke();
    assert.notEqual(r.status, 0, `Init must refuse unrelated local edits, but exited 0: ${r.stderr}`);
    assert.equal(typeof r.result.error, 'string', 'refusal needs a clear CLI error');
    assert.match(r.result.error, /recovery|uncommitted|refus|dirty/i, `unclear refusal: ${r.result.error}`);
    assert.deepEqual(f.state(c.paths), before, 'refusal changed HEAD, commit count, staged changes or file bytes');
    assert.equal(f.requests(), 0, 'refusal must not discover configuration');
  });
}
// Observer stand-ins: the good one models the requested behavior, the bad one the refusal this Intent replaces.
function stand(kind) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'release-held-stand-'));
  const file = path.join(dir, 'stand');
  const body = `#!${process.execPath}
const {execFileSync} = require('node:child_process');
const repo = process.argv[2], kind = ${JSON.stringify(kind)};
const git = (...a) => execFileSync('git', a, {cwd: repo, encoding: 'utf8'});
const out = (exit, error, text) => { process.stderr.write(text || ''); console.log(JSON.stringify({exit, configuration: null, error})); process.exit(exit); };
if (git('ls-files', '${CONFIG}').trim()) out(0, null, 'Kogen is already initialized in ' + repo + '\\n');
const dirty = git('status', '--porcelain', '--untracked-files=all').split('\\n').filter(Boolean).map(l => l.slice(3)).filter(p => ['.gitignore', '${CONFIG}', '${MODELS}', 'features/steps/README.md'].includes(p));
if (kind === 'bad' || !dirty.every(p => p === '${CONFIG}' || p === '${MODELS}')) out(5, 'cannot retry Init: failed-Init recovery is missing or does not match', '');
git('add', '--', '${CONFIG}', '${MODELS}');
git('commit', '-q', '-m', 'Add Kogen configuration', '--only', '--', '${CONFIG}', '${MODELS}');
out(0, null, 'Initialized Kogen in ' + repo + '\\n');
`;
  fs.writeFileSync(file, body, {mode: 0o755});
  return {dir, file};
}
function docs() {
  return fs.readFileSync(FEATURE, 'utf8').split('"""').filter((_, i) => i % 2 === 1).map(JSON.parse);
}
async function observe(kind) {
  const [hand, other] = docs();
  const s = stand(kind);
  try {
    await handWritten(s.file, hand);
    await unrelated(s.file, other);
  } finally { fs.rmSync(s.dir, {recursive: true, force: true}); }
}
function recoveryTests() {
  const names = ['TestInitRefusesChangedFailedOutput', 'TestInitRefusesHandWrittenConfigurationWithoutRecovery', 'TestInitCommitFailureLeavesTheFilesUncommitted'];
  const command = `go test ./setup -count=1 -v -run '^(${names.join('|')})$'`;
  const r = spawnSync('go', ['test', './setup', '-count=1', '-v', '-run', `^(${names.join('|')})$`], {cwd: ROOT, encoding: 'utf8', timeout: 100000, maxBuffer: 16 * 1024 * 1024});
  const text = (r.stdout || '') + (r.stderr || '');
  assert.equal(r.status, 0, `${command} failed:\n${text}`);
  for (const n of names) assert.ok(text.includes(`--- PASS: ${n} `), `${command}: test ${n} did not run and pass:\n${text}`);
  assert.ok(!/--- FAIL/.test(text), `${command} reported a failure:\n${text}`);
}
if (require.main === module) {
  const mode = process.argv[2];
  const done = mode === 'real' ? (async () => { build(); const [hand, other] = docs(); await handWritten(executable, hand); await unrelated(executable, other); })() : observe(mode);
  done.then(() => console.log('observer accepted')).catch(e => {
    if (mode === 'bad' && e.message.startsWith('Init refused hand-written Kogen files')) console.log('observer rejected the refusal of hand-written Kogen files');
    else console.error(e.stack);
    process.exitCode = 1;
  }).finally(() => { if (buildDir) fs.rmSync(buildDir, {recursive: true, force: true}); });
} else {
  const {Given, Then, AfterAll} = require('@cucumber/cucumber');
  Given(SLUG + ': the Init command is compiled', {timeout: 119000}, build);
  Then(SLUG + ': hand-written Kogen files are committed in one commit and a second run reports them initialized', {timeout: 119000}, async function(doc) { await handWritten(executable, JSON.parse(doc)); });
  Then(SLUG + ': hand-written Kogen files with unrelated local edits are refused without a commit', {timeout: 119000}, async function(doc) { await unrelated(executable, JSON.parse(doc)); });
  Then(SLUG + ': the existing failed-Init recovery tests pass', {timeout: 119000}, recoveryTests);
  AfterAll(() => { if (buildDir) fs.rmSync(buildDir, {recursive: true, force: true}); });
}
