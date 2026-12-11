const assert = require('node:assert/strict');
const cp = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {Given, When, Then, After, AfterAll, setDefaultTimeout} = require('@cucumber/cucumber');

setDefaultTimeout(110000);

const P = 'release-held-kogen-setup-v2: ';
const CONTENT = {
  '.kogen/project.yaml': "version: 1\ncommands:\n  setup: []\n  fix: []\n  checks:\n    - name: test\n      run: 'true'\nprotect: []\n",
  '.kogen/models.yaml': 'models:\n  shape:\n    model: gpt-6.1-sol\n    effort: low\n',
  '.gitignore': '.kogen/local/\n',
  'features/steps/README.md': 'hand-written steps notes\n',
};
let built;

function exec(world, cmd, args, cwd, env = world.env) {
  const r = cp.spawnSync(cmd, args, {cwd, env, encoding: 'utf8'});
  if (r.error) throw r.error;
  return r;
}
function git(world, ...args) {
  const r = exec(world, 'git', args, world.repo);
  assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
}
function names(list) {
  return list.split(',').map((n) => n.trim()).filter(Boolean);
}
function put(world, name, content) {
  const file = path.join(world.repo, name);
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, content);
}
function state(world) {
  return {head: git(world, 'rev-parse', 'HEAD'), status: git(world, 'status', '--porcelain', '--untracked-files=all')};
}

Given(P + 'a repository with one commit that has no failed-Init recovery record', function() {
  this.base = fs.mkdtempSync(path.join(os.tmpdir(), 'release-held-'));
  this.repo = path.join(this.base, 'repo');
  this.outside = path.join(this.base, 'outside', 'ignore.txt');
  const home = path.join(this.base, 'home');
  const hooks = path.join(this.base, 'hooks');
  for (const dir of [this.repo, path.dirname(this.outside), home, hooks]) fs.mkdirSync(dir, {recursive: true});
  this.env = {...process.env, HOME: home, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null'};
  for (const key of Object.keys(this.env)) {
    if (/^GIT_(AUTHOR|COMMITTER|CONFIG_COUNT|CONFIG_KEY_|CONFIG_VALUE_|DIR$|WORK_TREE$)/.test(key)) delete this.env[key];
  }
  git(this, 'init', '-q');
  git(this, 'config', 'commit.gpgsign', 'false');
  git(this, 'config', 'core.hooksPath', hooks);
  git(this, 'config', 'user.name', 'Fixture');
  git(this, 'config', 'user.email', 'fixture@example.invalid');
  put(this, 'README.md', 'notes\n');
  git(this, 'add', '-A');
  git(this, 'commit', '-q', '-m', 'Add notes');
  this.written = {};
});
Given(P + 'the uncommitted hand-written files {string}', function(list) {
  for (const name of names(list)) {
    put(this, name, CONTENT[name]);
    this.written[name] = CONTENT[name];
  }
});
Given(P + 'the committed hand-written files {string}', function(list) {
  for (const name of names(list)) put(this, name, CONTENT[name]);
  git(this, 'add', '-A');
  git(this, 'commit', '-q', '-m', 'Add hand-written files');
});
Given(P + 'the uncommitted file {string} is a symlink to an outside file', function(name) {
  fs.writeFileSync(this.outside, CONTENT[name]);
  fs.mkdirSync(path.dirname(path.join(this.repo, name)), {recursive: true});
  fs.symlinkSync(this.outside, path.join(this.repo, name));
  this.linkName = name;
});
Given(P + 'the file {string} is staged but not part of setup', function(name) {
  put(this, name, 'unrelated staged work\n');
  git(this, 'add', name);
  this.stagedBefore = git(this, 'diff', '--cached', '--binary');
});
Given(P + 'a failed-Init recovery record of the current contents of {string}', function(list) {
  const files = {};
  for (const name of names(list)) files[name] = fs.readFileSync(path.join(this.repo, name)).toString('base64');
  put(this, '.kogen/local/init-recovery.json', JSON.stringify({files}));
});
Given(P + 'the file {string} is then edited after the recovery record', function(name) {
  fs.appendFileSync(path.join(this.repo, name), '# edited after the failure\n');
  this.written[name] = fs.readFileSync(path.join(this.repo, name), 'utf8');
});

When(P + 'init is run', function() {
  if (!built) {
    built = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'release-held-bin-')), 'kogen-setup');
    const b = exec(this, 'go', ['build', '-o', built, './cmd/kogen-setup'], process.cwd(), process.env);
    assert.equal(b.status, 0, `build of ./cmd/kogen-setup: ${b.stdout}${b.stderr}`);
  }
  this.before = state(this);
  this.commitsBefore = Number(git(this, 'rev-list', '--count', 'HEAD'));
  this.run = exec(this, built, [this.repo], this.base);
  this.output = this.run.stdout + this.run.stderr;
});

Then(P + 'init succeeds with exit 0', function() {
  assert.equal(this.run.status, 0, `init exit ${this.run.status}: ${this.output}`);
  assert.equal(JSON.parse(this.run.stdout).exit, 0, this.output);
});
Then(P + 'exactly one commit was added and it changes exactly {string}', function(list) {
  assert.equal(Number(git(this, 'rev-list', '--count', 'HEAD')), this.commitsBefore + 1, this.output);
  const changed = git(this, 'diff-tree', '--no-commit-id', '--name-only', '-r', 'HEAD').split('\n').filter(Boolean).sort();
  assert.deepEqual(changed, names(list).sort());
});
Then(P + 'the committed and working files are byte for byte the files that were left behind', function() {
  for (const [name, content] of Object.entries(this.written)) {
    assert.equal(git(this, 'show', `HEAD:${name}`) + '\n', content, `committed ${name} was rewritten`);
    assert.equal(fs.readFileSync(path.join(this.repo, name), 'utf8'), content, `working ${name} was rewritten`);
  }
});
Then(P + 'the staged file {string} is still staged and was not committed', function(name) {
  assert.equal(git(this, 'diff', '--cached', '--binary'), this.stagedBefore);
  assert.ok(!git(this, 'ls-tree', '-r', '--name-only', 'HEAD').split('\n').includes(name), `${name} was committed`);
});
Then(P + 'init is refused with exit 5 and the error {string}', function(reason) {
  assert.equal(this.run.status, 5, `init exit ${this.run.status}: ${this.output}`);
  const result = JSON.parse(this.run.stdout);
  assert.equal(result.exit, 5, this.output);
  assert.equal(typeof result.error, 'string', this.output);
  assert.ok(result.error.startsWith(reason + ':'), `error is ${result.error}`);
});
Then(P + 'no commit was made and the repository state is unchanged', function() {
  assert.deepEqual(state(this), this.before);
});
Then(P + 'the symlink and its outside file are unchanged', function() {
  const file = path.join(this.repo, this.linkName);
  assert.equal(fs.lstatSync(file).isSymbolicLink(), true);
  assert.equal(fs.readFileSync(this.outside, 'utf8'), CONTENT[this.linkName]);
});

After(function() { if (this.base) fs.rmSync(this.base, {recursive: true, force: true, maxRetries: 5, retryDelay: 100}); });
AfterAll(function() { if (built) fs.rmSync(path.dirname(built), {recursive: true, force: true}); });
