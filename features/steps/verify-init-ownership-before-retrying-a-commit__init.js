'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');
const {spawn, spawnSync} = require('node:child_process');
const SLUG = 'verify-init-ownership-before-retrying-a-commit';
const ROOT = process.cwd();
const FEATURE = `.kogen/intents/${SLUG}/acceptance.feature`;
let buildDir, executable;
function sync(exe, args, cwd, env = process.env) {
  const r = spawnSync(exe, args, {cwd, env, encoding: 'utf8', timeout: 115000, maxBuffer: 8 * 1024 * 1024});
  assert.equal(r.status, 0, `${exe} ${args.join(' ')} failed: ${r.error || ''}\n${r.stdout || ''}${r.stderr || ''}`);
  return r.stdout;
}
function build() {
  if (executable) return;
  buildDir = fs.mkdtempSync(path.join(os.tmpdir(), 'init-ownership-build-'));
  executable = path.join(buildDir, 'kogen-setup');
  sync('go', ['build', '-o', executable, './cmd/kogen-setup'], ROOT, {...process.env, GOFLAGS: '-trimpath'});
}
function run(repo, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(executable, [repo], {cwd: ROOT, env});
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
async function fixture(fn) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'init-ownership-'));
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
  const server = http.createServer((req, res) => {
    req.resume(); req.on('end', () => {
      requests++;
      if (requests > 1) { res.writeHead(400); res.end('{"error":{"message":"unexpected second discovery"}}'); return; }
      const call = {type: 'function_call', id: 'fc_1', call_id: 'call_1', name: 'submit_configuration', arguments: JSON.stringify({setup: [], fix: [], checks: [], protect: []}), status: 'completed'};
      res.writeHead(200, {'Content-Type': 'text/event-stream'});
      res.end('data: ' + JSON.stringify({type: 'response.output_item.done', output_index: 0, item: call}) + '\n\ndata: ' + JSON.stringify({type: 'response.completed', response: {usage: {input_tokens: 100, input_tokens_details: {cached_tokens: 0}, output_tokens: 20, output_tokens_details: {reasoning_tokens: 5}}}}) + '\n\n');
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  env.KOGEN_PROVIDER_URL = `http://127.0.0.1:${server.address().port}`;
  const snapshot = paths => Object.fromEntries(paths.map(p => [p, fs.existsSync(path.join(repo, p)) ? fs.readFileSync(path.join(repo, p)).toString('base64') : null]));
  const state = paths => ({head: git('rev-parse', 'HEAD'), count: git('rev-list', '--count', 'HEAD'), index: git('diff', '--cached', '--binary'), files: snapshot([...paths, 'notes.txt'])});
  try { return await fn({base, repo, env, git, write, hooks, snapshot, state, requests: () => requests, invoke: () => run(repo, env)}); }
  finally { await new Promise(resolve => server.close(resolve)); fs.rmSync(base, {recursive: true, force: true}); }
}
function refusal(r, before, after) {
  assert.notEqual(r.status, 0, `Init must refuse, but exited 0: ${r.stderr}`);
  assert.equal(typeof r.result.error, 'string', 'refusal needs a clear CLI error');
  assert.match(r.result.error, /recovery|uncommitted|refus|dirty/i, `unclear ownership refusal: ${r.result.error}`);
  assert.deepEqual(after, before, 'refusal changed HEAD, commit count, staged changes or local file bytes');
}
async function failCommit(f, c) {
  fs.writeFileSync(path.join(f.hooks, 'pre-commit'), `#!/bin/sh\necho '${c.hookMessage}' >&2\nexit 1\n`, {mode: 0o755});
  const before = f.state(c.paths);
  const r = await f.invoke();
  assert.notEqual(r.status, 0, 'the first Init must reach and fail its commit');
  assert.ok(r.stderr.includes(c.hookMessage), `Init did not reach failing hook: ${r.stderr}`);
  assert.equal(f.git('rev-parse', 'HEAD'), before.head, 'failed commit moved HEAD');
  assert.equal(f.git('rev-list', '--count', 'HEAD'), before.count, 'failed commit created a commit');
  const saved = f.snapshot(c.paths);
  for (const p of c.paths) assert.notEqual(saved[p], null, `failed Init did not produce ${p}`);
  assert.equal(f.requests(), 1, 'first Init did not use the single local discovery fixture');
  fs.unlinkSync(path.join(f.hooks, 'pre-commit'));
  return {saved, before};
}
function owned(f, c, initial, r) {
  assert.equal(r.status, 0, `unchanged owned retry refused: ${r.stderr}`);
  assert.equal(r.result.error, null, 'owned retry returned an error');
  assert.equal(Number(f.git('rev-list', '--count', 'HEAD')), Number(initial.before.count) + 1, 'retry must create exactly one commit');
  assert.equal(f.git('rev-parse', 'HEAD^'), initial.before.head, 'retry commit has wrong parent');
  const names = f.git('diff-tree', '--no-commit-id', '--name-only', '-r', 'HEAD').trim().split('\n').sort();
  assert.deepEqual(names, [...c.paths].sort(), 'retry commit contains other paths or omits recorded output');
  for (const p of c.paths) assert.equal(Buffer.from(f.git('show', `HEAD:${p}`)).toString('base64'), initial.saved[p], `committed bytes differ for ${p}`);
  assert.deepEqual(f.snapshot(c.paths), initial.saved, 'retry rewrote the recorded output');
  assert.equal(f.git('diff', '--cached', '--binary'), initial.before.index, 'retry consumed unrelated staged edits');
  assert.equal(f.requests(), 1, 'retry rediscovered instead of committing recorded output');
}
async function exercise(kind, c) {
  if (kind === 'hand') return fixture(async f => {
    f.write('.kogen/project.yaml', c.config);
    f.write('features/steps/README.md', c.localReadme);
    f.write('.gitignore', c.localIgnore);
    const before = f.state(c.paths);
    const r = await f.invoke();
    refusal(r, before, f.state(c.paths));
    assert.equal(f.requests(), 0, 'hand-written config refusal must not discover configuration');
  });
  if (kind === 'owned') return fixture(async f => {
    const initial = await failCommit(f, c);
    owned(f, c, initial, await f.invoke());
  });
  for (const edit of c.edits) await fixture(async f => {
    await failCommit(f, c);
    f.write(edit.path, fs.readFileSync(path.join(f.repo, edit.path), 'utf8') + edit.append);
    const before = f.state(c.paths);
    const r = await f.invoke();
    refusal(r, before, f.state(c.paths));
    assert.equal(f.requests(), 1, `edited ${edit.path} triggered discovery`);
  });
}
async function observe(bad) {
  build();
  const docs = fs.readFileSync(FEATURE, 'utf8').split('"""').filter((_, i) => i % 2 === 1).map(JSON.parse);
  const c = docs.find(x => x.hookMessage && !x.edits);
  // Qualify refusal against an actual pre-existing dirty-tree refusal, independent of the fix.
  await fixture(async f => {
    f.write('.gitignore', 'local-only/\n');
    const before = f.state(c.paths);
    refusal(await f.invoke(), before, f.state(c.paths));
  });
  await fixture(async f => {
    const initial = await failCommit(f, c);
    const r = await f.invoke();
    owned(f, c, initial, r);
    if (bad) {
      f.write('.kogen/project.yaml', fs.readFileSync(path.join(f.repo, '.kogen/project.yaml'), 'utf8') + '# altered committed output\n');
      f.git('add', '.kogen/project.yaml'); f.git('commit', '--amend', '--no-edit', '--only', '--', '.kogen/project.yaml');
      owned(f, c, initial, r);
    }
  });
}
if (require.main === module) {
  observe(process.argv[2] === 'bad').then(() => console.log('observer accepted')).catch(e => {
    if (process.argv[2] === 'bad' && e.message.startsWith('committed bytes differ for .kogen/project.yaml')) console.log('observer rejected altered committed bytes');
    else console.error(e.stack);
    process.exitCode = 1;
  }).finally(() => { if (buildDir) fs.rmSync(buildDir, {recursive: true, force: true}); });
} else {
  const {Given, Then, AfterAll} = require('@cucumber/cucumber');
  Given(SLUG + ': the Init command is compiled', {timeout: 119000}, build);
  Then(SLUG + ': the hand-written config is refused without a commit', {timeout: 119000}, async function(doc) { await exercise('hand', JSON.parse(doc)); });
  Then(SLUG + ': unchanged failed Init output is committed exactly', {timeout: 119000}, async function(doc) { await exercise('owned', JSON.parse(doc)); });
  Then(SLUG + ': changed failed Init output is refused without a commit', {timeout: 119000}, async function(doc) { await exercise('edited', JSON.parse(doc)); });
  Then(SLUG + ': the configured check {string} passes', {timeout: 119000}, function(name) {
    const yaml = fs.readFileSync('.kogen/project.yaml', 'utf8');
    const checks = [...yaml.matchAll(/- name: ([^\n]+)\n\s+run: '([^\n]*)'/g)];
    const check = checks.find(m => m[1] === name);
    assert.ok(check, `configured check ${name} missing`);
    sync('sh', ['-c', check[2].replace(/''/g, "'")], ROOT);
  });
  AfterAll(() => { if (buildDir) fs.rmSync(buildDir, {recursive: true, force: true}); });
}
