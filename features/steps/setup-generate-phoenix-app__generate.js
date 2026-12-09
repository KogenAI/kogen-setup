const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cp = require('node:child_process');

// ---- pure checks, shared by the steps and the observer controls ----

function parseResult(stdout, keys) {
  const value = JSON.parse(stdout);
  assert.ok(value !== null && typeof value === 'object' && !Array.isArray(value), 'stdout is not one JSON object: ' + stdout);
  assert.deepEqual(Object.keys(value).sort(), keys, 'JSON keys differ: ' + stdout);
  return value;
}

function checkList(actual, expected, what) {
  assert.deepEqual(actual, expected, what + ' differ');
}

function upTo(log, marker) {
  const i = log.indexOf(marker);
  assert.ok(i >= 0, `no recorded command ${marker}; recorded: ${JSON.stringify(log)}`);
  return log.slice(0, i + 1);
}

function after(log, marker) {
  const i = log.indexOf(marker);
  assert.ok(i >= 0, `no recorded command ${marker}; recorded: ${JSON.stringify(log)}`);
  return log.slice(i + 1);
}

function checkAnswer(stdinText) {
  assert.match(stdinText.split('\n')[0], /^y(es)?$/i, 'phx.gen.auth did not read a yes answer on standard input: ' + JSON.stringify(stdinText));
}

function checkSuccessResult(stdout, status, appDir) {
  const value = parseResult(stdout, ['error', 'exit', 'path']);
  assert.equal(value.exit, 0, 'exit in ' + stdout);
  assert.equal(value.error, null, 'error in ' + stdout);
  assert.equal(typeof value.path, 'string', 'path in ' + stdout);
  assert.equal(fs.realpathSync(value.path), fs.realpathSync(appDir), 'path in ' + stdout);
  assert.equal(status, 0, 'process exit status');
}

function checkFailureResult(stdout, status, mention) {
  const value = parseResult(stdout, ['error', 'exit', 'path']);
  assert.equal(typeof value.exit, 'number');
  assert.notEqual(value.exit, 0, 'exit in ' + stdout);
  assert.equal(typeof value.error, 'string', 'error in ' + stdout);
  assert.ok(value.error.includes(mention), `error does not name ${mention}: ${stdout}`);
  assert.equal(status, value.exit, 'process exit status differs from the JSON exit');
}

function checkConfig(name, text) {
  const host = text.split('\n').filter((l) => /^\s*hostname:/.test(l));
  const port = text.split('\n').filter((l) => /^\s*port:/.test(l) && /PGPORT/.test(l));
  assert.equal(host.length, 1, `${name}: one hostname line, got ${JSON.stringify(host)}`);
  assert.match(host[0], /PGHOST/, `${name}: hostname does not read PGHOST`);
  assert.match(host[0], /"localhost"/, `${name}: hostname default is not "localhost"`);
  assert.equal(port.length, 1, `${name}: one port line reading PGPORT, got ${JSON.stringify(port)}`);
  assert.match(port[0], /"5432"|\b5432\b/, `${name}: port default is not 5432`);
  assert.ok(!/hostname:\s*"localhost"/.test(text), `${name}: hostname is still the literal "localhost"`);
}

function checkCommitCount(count, expected) {
  assert.equal(count, expected, `git commits in the app: got ${count}, want ${expected}`);
}

// ---- observer controls ----

if (require.main === module) {
  const goodLog = ['mix phx.new a --database postgres --install', 'mix phx.gen.auth Accounts User users', 'mix deps.get', 'make check', 'mix format --check-formatted', 'MIX_ENV=test mix compile --warnings-as-errors', 'mix test'];
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sg-observer-'));
  const okJson = JSON.stringify({ exit: 0, path: tmp, error: null });
  const failJson = JSON.stringify({ exit: 1, path: null, error: 'generate/command-failed: make check exited 1' });
  const goodConfig = '  hostname: System.get_env("PGHOST", "localhost"),\n  port: String.to_integer(System.get_env("PGPORT", "5432")),\n';
  const good = [
    () => checkList(upTo(goodLog, 'make check'), goodLog.slice(0, 4), 'commands'),
    () => checkList(after(goodLog, 'make check'), goodLog.slice(4), 'commands'),
    () => checkAnswer('y\n'),
    () => checkSuccessResult(okJson, 0, tmp),
    () => checkFailureResult(failJson, 1, 'make check'),
    () => checkConfig('dev.exs', goodConfig),
    () => checkCommitCount(1, 1),
  ];
  const bad = [
    () => checkList(upTo(['mix phx.new a --database postgres --install', 'mix deps.get', 'mix phx.gen.auth Accounts User users', 'make check'], 'make check'), goodLog.slice(0, 4), 'commands'),
    () => checkList(after(goodLog.concat(['mix credo --strict']), 'make check'), goodLog.slice(4), 'commands'),
    () => checkAnswer(''),
    () => checkSuccessResult(JSON.stringify({ exit: 1, path: null, error: 'x' }), 1, tmp),
    () => checkFailureResult(JSON.stringify({ exit: 0, path: tmp, error: null }), 0, 'make check'),
    () => checkFailureResult(JSON.stringify({ exit: 1, path: null, error: 'boom' }), 1, 'make check'),
    () => checkConfig('test.exs', '  hostname: "localhost",\n'),
    () => checkCommitCount(0, 1),
  ];
  const accepts = (check) => { try { check(); return true; } catch (_) { return false; } };
  fs.rmSync(tmp, { recursive: true, force: true });
  if (process.argv[2] === 'good') {
    // The existing directory is gone for the path check, so recreate it for the good run.
    fs.mkdirSync(tmp);
    const ok = good.every(accepts);
    fs.rmSync(tmp, { recursive: true, force: true });
    console.log(ok ? 'accepted' : 'rejected');
    process.exitCode = ok ? 0 : 1;
  } else {
    const all = bad.every((check) => !accepts(check));
    console.log(all ? 'rejected' : 'accepted');
    process.exitCode = all ? 1 : 0;
  }
} else {
  const { Given, When, Then } = require('@cucumber/cucumber');

  const FAKE_MIX = `#!/bin/sh
log="$FAKE_LOG_DIR/commands.log"
if [ -n "$MIX_ENV" ]; then echo "MIX_ENV=$MIX_ENV mix $*" >> "$log"; else echo "mix $*" >> "$log"; fi
case "$1" in
phx.new)
  app="$2"
  mkdir -p "$app/config" "$app/lib" || exit 1
  deps='{:phoenix, "~> 1.8"}'
  if [ -n "$FAKE_CREDO" ]; then deps="$deps, {:credo, \\"~> 1.7\\", only: [:dev, :test], runtime: false}"; fi
  printf 'defmodule App.MixProject do\\n  use Mix.Project\\n  defp deps do\\n    [%s]\\n  end\\nend\\n' "$deps" > "$app/mix.exs"
  for env in dev test; do
    printf 'import Config\\n\\nconfig :%s, App.Repo,\\n  username: "postgres",\\n  password: "postgres",\\n  hostname: "localhost",\\n  database: "%s_%s",\\n  pool_size: 10\\n' "$app" "$app" "$env" > "$app/config/$env.exs"
  done
  printf '/_build/\\n/deps/\\n' > "$app/.gitignore"
  ;;
phx.gen.auth)
  [ -f mix.exs ] || { echo "no mix.exs in $(pwd)" >&2; exit 1; }
  IFS= read -r answer
  printf '%s\\n' "$answer" > "$FAKE_LOG_DIR/stdin.log"
  ;;
deps.get)
  [ -f mix.exs ] || { echo "no mix.exs in $(pwd)" >&2; exit 1; }
  ;;
esac
exit 0
`;
  const FAKE_MAKE = `#!/bin/sh
echo "make $*" >> "$FAKE_LOG_DIR/commands.log"
if [ -n "$FAKE_MAKE_EXIT" ]; then echo "fake make failing" >&2; exit "$FAKE_MAKE_EXIT"; fi
exec "$REAL_MAKE" "$@"
`;

  let binary;
  let toolsDir;
  function ensureBuilt() {
    if (binary) return;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'setup-generate-phoenix-app-'));
    process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
    const target = path.join(dir, 'kogen-setup');
    const built = cp.spawnSync('go', ['build', '-o', target, './cmd/kogen-setup'], { encoding: 'utf8', timeout: 100000 });
    assert.equal(built.status, 0, `go build ./cmd/kogen-setup: ${built.error || ''}\n${built.stdout}\n${built.stderr}`);
    const real = cp.spawnSync('sh', ['-c', 'command -v make'], { encoding: 'utf8' });
    assert.equal(real.status, 0, 'make is not installed');
    toolsDir = path.join(dir, 'fakebin');
    fs.mkdirSync(toolsDir);
    fs.writeFileSync(path.join(toolsDir, 'mix'), FAKE_MIX, { mode: 0o755 });
    fs.writeFileSync(path.join(toolsDir, 'make'), FAKE_MAKE, { mode: 0o755 });
    process.env.SG_REAL_MAKE = real.stdout.trim();
    binary = target;
  }

  function fresh(world) {
    if (!world.sg) {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sg-run-'));
      process.on('exit', () => fs.rmSync(root, { recursive: true, force: true }));
      world.sg = { root, makeExit: '', credo: '', runs: 0 };
    }
    return world.sg;
  }

  function runBinary(world, args) {
    const sg = fresh(world);
    sg.runs += 1;
    sg.logDir = path.join(sg.root, 'log' + sg.runs);
    fs.mkdirSync(sg.logDir);
    const env = {
      PATH: toolsDir + path.delimiter + process.env.PATH,
      HOME: path.join(sg.root, 'home'),
      FAKE_LOG_DIR: sg.logDir,
      REAL_MAKE: process.env.SG_REAL_MAKE,
      GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.com',
      GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.com',
      GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1',
      GIT_CEILING_DIRECTORIES: sg.root,
    };
    if (sg.makeExit) env.FAKE_MAKE_EXIT = sg.makeExit;
    if (sg.credo) env.FAKE_CREDO = '1';
    fs.mkdirSync(env.HOME, { recursive: true });
    const r = cp.spawnSync(binary, args, { cwd: sg.root, env, encoding: 'utf8', timeout: 90000 });
    assert.ok(!r.error, 'running kogen-setup: ' + r.error);
    sg.run = r;
    sg.env = env;
  }

  function commandLog(sg) {
    const file = path.join(sg.logDir, 'commands.log');
    return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean) : [];
  }

  function lines(text) {
    return text.split('\n').map((l) => l.trim()).filter(Boolean);
  }

  Given('setup-generate-phoenix-app: kogen-setup is built and a fake mix and make come first on the PATH', { timeout: 110000 }, function () {
    ensureBuilt();
  });

  Given('setup-generate-phoenix-app: the fake make exits {int}', function (code) {
    fresh(this).makeExit = String(code);
  });

  Given('setup-generate-phoenix-app: the fake mix.exs lists :credo', function () {
    fresh(this).credo = '1';
  });

  Given('setup-generate-phoenix-app: the target directory holds the file {string} containing {string}', function (name, content) {
    const sg = fresh(this);
    sg.target = path.join(sg.root, 'existing');
    fs.mkdirSync(sg.target);
    fs.writeFileSync(path.join(sg.target, name), content);
  });

  When('setup-generate-phoenix-app: generate runs for stack {string} and app {string}', { timeout: 100000 }, function (stack, app) {
    const sg = fresh(this);
    if (!sg.target || sg.targetUsed) sg.target = path.join(sg.root, 'target' + (sg.runs + 1));
    sg.targetUsed = true;
    sg.app = app;
    runBinary(this, ['generate', stack, app, sg.target]);
    sg.appDir = path.join(sg.target, app);
    sg.targetUsed = false;
    sg.target = null;
    sg.lastTarget = path.dirname(sg.appDir);
  });

  When('setup-generate-phoenix-app: kogen-setup runs with the arguments {string}', { timeout: 100000 }, function (args) {
    const sg = fresh(this);
    const list = args === '' ? [] : args.split(' ');
    runBinary(this, list.map((a) => (a === '<repo>' ? path.join(sg.root, 'not-a-repo') : a)));
  });

  Given('setup-generate-phoenix-app: a directory that is not a Git repository', function () {
    fs.mkdirSync(path.join(fresh(this).root, 'not-a-repo'));
  });

  When('setup-generate-phoenix-app: the existing cmd and contract Go tests run', { timeout: 115000 }, function () {
    const r = cp.spawnSync('go', ['test', '-count=1', './contract', './cmd/kogen-setup'], { encoding: 'utf8', timeout: 110000, env: { ...process.env, GOFLAGS: '-trimpath' } });
    this.goTest = r;
  });

  Then('setup-generate-phoenix-app: the recorded commands up to and including {string} are:', function (marker, text) {
    checkList(upTo(commandLog(this.sg), marker), lines(text), 'recorded commands');
  });

  Then('setup-generate-phoenix-app: the commands recorded after {string} are:', function (marker, text) {
    checkList(after(commandLog(this.sg), marker), lines(text), 'commands recorded after ' + marker);
  });

  Then('setup-generate-phoenix-app: no command was recorded', function () {
    checkList(commandLog(this.sg), [], 'recorded commands');
  });

  Then('setup-generate-phoenix-app: phx.gen.auth read a yes answer on standard input', function () {
    const file = path.join(this.sg.logDir, 'stdin.log');
    assert.ok(fs.existsSync(file), 'phx.gen.auth did not run');
    checkAnswer(fs.readFileSync(file, 'utf8'));
  });

  Then('setup-generate-phoenix-app: the result is one JSON object reporting exit 0 and the generated app path', function () {
    checkSuccessResult(this.sg.run.stdout, this.sg.run.status, this.sg.appDir);
  });

  Then('setup-generate-phoenix-app: the result is one JSON object with a non-zero exit and an error naming {string}', function (mention) {
    checkFailureResult(this.sg.run.stdout, this.sg.run.status, mention);
  });

  Then('setup-generate-phoenix-app: the result is one JSON object with a non-zero exit and an error', function () {
    checkFailureResult(this.sg.run.stdout, this.sg.run.status, '');
  });

  Then('setup-generate-phoenix-app: the generated app has exactly one Git commit', function () {
    const r = cp.spawnSync('git', ['-C', this.sg.appDir, 'rev-list', '--all', '--count'], { env: this.sg.env, encoding: 'utf8' });
    assert.equal(r.status, 0, 'git rev-list: ' + r.stderr);
    checkCommitCount(parseInt(r.stdout, 10), 1);
  });

  Then('setup-generate-phoenix-app: the generated app has no Git commit', function () {
    const r = cp.spawnSync('git', ['-C', this.sg.appDir, 'rev-list', '--all', '--count'], { env: this.sg.env, encoding: 'utf8' });
    checkCommitCount(r.status === 0 ? parseInt(r.stdout, 10) : 0, 0);
  });

  Then('setup-generate-phoenix-app: the generated app has a Makefile', function () {
    const file = path.join(this.sg.appDir, 'Makefile');
    assert.ok(fs.existsSync(file), 'no Makefile in ' + this.sg.appDir);
    assert.match(fs.readFileSync(file, 'utf8'), /^check:/m, 'the Makefile has no check target');
  });

  Then('setup-generate-phoenix-app: config\\/dev.exs and config\\/test.exs read PGHOST and PGPORT with the defaults {string} and {string}', function (host, port) {
    assert.equal(host, 'localhost');
    assert.equal(port, '5432');
    for (const name of ['dev', 'test']) {
      checkConfig(name + '.exs', fs.readFileSync(path.join(this.sg.appDir, 'config', name + '.exs'), 'utf8'));
    }
  });

  Then('setup-generate-phoenix-app: the file {string} in the target directory still contains {string} and nothing else is there', function (name, content) {
    const dir = path.join(this.sg.root, 'existing');
    assert.deepEqual(fs.readdirSync(dir), [name]);
    assert.equal(fs.readFileSync(path.join(dir, name), 'utf8'), content);
  });

  Then('setup-generate-phoenix-app: no target directory was created', function () {
    assert.deepEqual(fs.readdirSync(this.sg.root).filter((n) => n.startsWith('target')), []);
  });

  Then('setup-generate-phoenix-app: the result is the Init JSON object with exit, configuration and error and a non-zero exit', function () {
    const value = parseResult(this.sg.run.stdout, ['configuration', 'error', 'exit']);
    assert.notEqual(value.exit, 0);
    assert.equal(this.sg.run.status, value.exit);
  });

  Then('setup-generate-phoenix-app: the result is the generate usage error with exit 2', function () {
    const value = parseResult(this.sg.run.stdout, ['error', 'exit', 'path']);
    assert.equal(value.exit, 2);
    assert.equal(value.path, null);
    assert.equal(typeof value.error, 'string');
    assert.notEqual(value.error, '');
    assert.equal(this.sg.run.status, 2);
  });

  Then('setup-generate-phoenix-app: the existing Go tests pass', function () {
    const r = this.goTest;
    assert.equal(r.status, 0, `go test ./contract ./cmd/kogen-setup:\n${r.stdout}\n${r.stderr}`);
    assert.match(r.stdout, /ok\s+github.com\/KogenAI\/kogen-setup\/contract/);
    assert.match(r.stdout, /ok\s+github.com\/KogenAI\/kogen-setup\/cmd\/kogen-setup/);
  });
}
