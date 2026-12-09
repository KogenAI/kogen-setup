const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cp = require('node:child_process');

// ---- pure checks, shared by the steps and the observer controls ----

function parseResult(stdout) {
  const value = JSON.parse(stdout);
  assert.ok(value !== null && typeof value === 'object' && !Array.isArray(value), 'stdout is not one JSON object: ' + stdout);
  assert.deepEqual(Object.keys(value).sort(), ['error', 'exit', 'path'], 'JSON keys differ: ' + stdout);
  return value;
}

function checkLog(actual, expected, what) {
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

function checkSuccessResult(stdout, status, appDir) {
  const value = parseResult(stdout);
  assert.equal(value.exit, 0, 'exit in ' + stdout);
  assert.equal(value.error, null, 'error in ' + stdout);
  assert.equal(typeof value.path, 'string', 'path in ' + stdout);
  assert.equal(fs.realpathSync(value.path), fs.realpathSync(appDir), 'path in ' + stdout);
  assert.equal(status, 0, 'process exit status');
}

function checkFailureResult(stdout, status, mention) {
  const value = parseResult(stdout);
  assert.equal(typeof value.exit, 'number');
  assert.notEqual(value.exit, 0, 'exit in ' + stdout);
  assert.equal(typeof value.error, 'string', 'error in ' + stdout);
  assert.ok(value.error.includes(mention), `error does not name ${mention}: ${stdout}`);
  assert.equal(status, value.exit, 'process exit status differs from the JSON exit');
}

function checkAnswer(stdinText) {
  assert.match(stdinText.split('\n')[0], /^y(es)?$/i, 'phx.gen.auth did not read a yes answer on standard input: ' + JSON.stringify(stdinText));
}

function checkConfig(name, text) {
  const host = text.split('\n').filter((l) => /^\s*hostname:/.test(l));
  const port = text.split('\n').filter((l) => /^\s*port:/.test(l) && /PGPORT/.test(l));
  assert.equal(host.length, 1, `${name}: one hostname line, got ${JSON.stringify(host)}`);
  assert.match(host[0], /PGHOST/, `${name}: hostname does not read PGHOST`);
  assert.match(host[0], /"localhost"/, `${name}: hostname default is not "localhost"`);
  assert.equal(port.length, 1, `${name}: one port line reading PGPORT, got ${JSON.stringify(port)}`);
  assert.match(port[0], /"5432"|\b5432\b/, `${name}: port default is not 5432`);
}

function checkCommitCount(count, expected) {
  assert.equal(count, expected, `git commits in the app: got ${count}, want ${expected}`);
}

function checkAbsent(file, text, words) {
  for (const word of words) {
    assert.ok(!text.includes(word), `${file} still contains ${JSON.stringify(word)}`);
  }
}

// ---- observer controls ----

if (require.main === module) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sgm-observer-'));
  const goodLog = ['one my_app', tmp, 'mix phx.new my_app', 'two', tmp + '/my_app', 'make check', 'mix test'];
  const okJson = JSON.stringify({ exit: 0, path: tmp, error: null });
  const goodConfig = '  hostname: System.get_env("PGHOST", "localhost"),\n  port: String.to_integer(System.get_env("PGPORT", "5432")),\n';
  const good = [
    () => checkLog(upTo(goodLog, 'make check'), goodLog.slice(0, 6), 'commands'),
    () => checkLog(after(goodLog, 'make check'), ['mix test'], 'commands'),
    () => checkLog([], [], 'commands'),
    () => checkSuccessResult(okJson, 0, tmp),
    () => checkFailureResult(JSON.stringify({ exit: 1, path: null, error: 'menu http://127.0.0.1:1/generators/x.json: 404 Not Found' }), 1, 'http://127.0.0.1:1/generators/x.json'),
    () => checkAnswer('y\n'),
    () => checkConfig('dev.exs', goodConfig),
    () => checkCommitCount(1, 1),
    () => checkAbsent('generate.go', 'package generate\n', ['phx.new', 'phx.gen.auth']),
  ];
  const bad = [
    () => checkLog(upTo(['one my_app', tmp, 'mix phx.new my_app', 'two', tmp, 'make check'], 'make check'), goodLog.slice(0, 6), 'commands'),
    () => checkLog(upTo(['one my_app my_app', tmp, 'mix phx.new my_app', 'two', tmp + '/my_app', 'make check'], 'make check'), goodLog.slice(0, 6), 'commands'),
    () => checkLog(['ran my_app'], [], 'commands'),
    () => checkSuccessResult(JSON.stringify({ exit: 1, path: null, error: 'x' }), 1, tmp),
    () => checkFailureResult(JSON.stringify({ exit: 0, path: tmp, error: null }), 0, 'make check'),
    () => checkFailureResult(JSON.stringify({ exit: 1, path: null, error: 'boom' }), 1, '{{name}}'),
    () => checkFailureResult(JSON.stringify({ exit: 1, path: null, error: '{{name}}' }), 2, '{{name}}'),
    () => checkConfig('test.exs', '  hostname: "localhost",\n'),
    () => checkCommitCount(0, 1),
    () => checkAbsent('generate.go', 'cmd := "mix phx.new"\n', ['phx.new', 'phx.gen.auth']),
    () => checkAbsent('generate.go', 'x := "phx.gen.auth"\n', ['phx.new', 'phx.gen.auth']),
  ];
  const accepts = (check) => { try { check(); return true; } catch (_) { return false; } };
  const ok = good.every(accepts);
  const allRejected = bad.every((check) => !accepts(check));
  fs.rmSync(tmp, { recursive: true, force: true });
  if (process.argv[2] === 'good') {
    console.log(ok ? 'accepted' : 'rejected');
    process.exitCode = ok ? 0 : 1;
  } else {
    console.log(allRejected ? 'rejected' : 'accepted');
    process.exitCode = allRejected ? 1 : 0;
  }
} else {
  const { Given, When, Then, After } = require('@cucumber/cucumber');
  const P = 'setup-generate-reads-stack-menu: ';

  const FAKE_MIX = `#!/bin/sh
log="$FAKE_LOG_DIR/commands.log"
if [ -n "$MIX_ENV" ]; then echo "MIX_ENV=$MIX_ENV mix $*" >> "$log"; else echo "mix $*" >> "$log"; fi
case "$1" in
phx.new)
  app="$2"
  mkdir -p "$app/config" "$app/lib" || exit 1
  printf 'defmodule App.MixProject do\\n  use Mix.Project\\n  defp deps do\\n    [{:phoenix, "~> 1.8"}]\\n  end\\nend\\n' > "$app/mix.exs"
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
  // The menu server is a separate process: the program under test runs synchronously
  // and the cucumber process could not answer its requests.
  const SERVER = `
const http = require('node:http');
const routes = JSON.parse(process.argv[1]);
const server = http.createServer((req, res) => {
  if (!Object.prototype.hasOwnProperty.call(routes, req.url)) { res.statusCode = 404; res.end('not found'); return; }
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify(routes[req.url]));
});
server.listen(0, '127.0.0.1', () => console.log(server.address().port));
`;

  let binary;
  let toolsDir;
  function ensureBuilt() {
    if (binary) return;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'setup-generate-reads-stack-menu-'));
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
    process.env.SGM_REAL_MAKE = real.stdout.trim();
    binary = target;
  }

  function fresh(world) {
    if (!world.sg) {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sgm-run-'));
      process.on('exit', () => fs.rmSync(root, { recursive: true, force: true }));
      world.sg = { root, makeExit: '', runs: 0, server: null };
    }
    return world.sg;
  }

  function startServer(world, routes) {
    const sg = fresh(world);
    if (sg.server) sg.server.kill();
    const server = cp.spawn(process.execPath, ['-e', SERVER, JSON.stringify(routes)], { stdio: ['ignore', 'pipe', 'inherit'] });
    process.on('exit', () => server.kill());
    sg.server = server;
    return new Promise((resolve, reject) => {
      let out = '';
      server.on('error', reject);
      server.stdout.on('data', (chunk) => {
        out += chunk;
        const m = /^(\d+)\n/.exec(out);
        if (m) {
          sg.menu = `http://127.0.0.1:${m[1]}/generators/`;
          resolve();
        }
      });
    });
  }

  After(function () {
    if (this.sg && this.sg.server) {
      this.sg.server.stdout.destroy();
      this.sg.server.kill();
    }
  });

  function profile(id, commands) {
    return { profile_id: id, starting_points: [{ name: 'Starting point', commands }] };
  }

  function commandLog(sg) {
    const file = path.join(sg.logDir, 'commands.log');
    return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean) : [];
  }

  function lines(text, sg) {
    const target = fs.realpathSync(sg.target);
    return text.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => l.split('<target>').join(target));
  }

  Given(P + 'kogen-setup is built and a fake mix and make come first on the PATH', { timeout: 110000 }, function () {
    ensureBuilt();
  });

  Given(P + 'a menu server serves {string} with the commands:', function (id, text) {
    return startServer(this, { ['/generators/' + id + '.json']: profile(id, text.split('\n').filter((l) => l.trim() !== '')) });
  });

  Given(P + 'a menu server serves {string} without any commands', function (id) {
    return startServer(this, { ['/generators/' + id + '.json']: { profile_id: id, starting_points: [{ name: 'Starting point', steps: ['Read the README first'] }] } });
  });

  Given(P + 'a menu server answers 404 to every request', function () {
    return startServer(this, {});
  });

  Given(P + 'the fake make exits {int}', function (code) {
    fresh(this).makeExit = String(code);
  });

  When(P + 'generate runs with --menu for stack {string} and app {string}', { timeout: 100000 }, function (stack, app) {
    const sg = fresh(this);
    assert.ok(sg.menu, 'no menu server was started');
    sg.runs += 1;
    sg.logDir = path.join(sg.root, 'log' + sg.runs);
    fs.mkdirSync(sg.logDir);
    sg.target = path.join(sg.root, 'target' + sg.runs);
    sg.appDir = path.join(sg.target, app);
    const env = {
      PATH: toolsDir + path.delimiter + process.env.PATH,
      HOME: path.join(sg.root, 'home'),
      FAKE_LOG_DIR: sg.logDir,
      REAL_MAKE: process.env.SGM_REAL_MAKE,
      GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.com',
      GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.com',
      GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1',
      GIT_CEILING_DIRECTORIES: sg.root,
    };
    if (sg.makeExit) env.FAKE_MAKE_EXIT = sg.makeExit;
    fs.mkdirSync(env.HOME, { recursive: true });
    const r = cp.spawnSync(binary, ['generate', '--menu', sg.menu, stack, app, sg.target], { cwd: sg.root, env, encoding: 'utf8', timeout: 90000 });
    assert.ok(!r.error, 'running kogen-setup: ' + r.error);
    sg.run = r;
    sg.env = env;
    sg.stack = stack;
  });

  When(P + 'the existing generate, setup, contract and cmd Go tests run', { timeout: 115000 }, function () {
    this.goTest = cp.spawnSync('go', ['test', '-count=1', './generate', './setup', './contract', './cmd/kogen-setup'], { encoding: 'utf8', timeout: 112000, env: { ...process.env, GOFLAGS: '-trimpath' } });
  });

  Then(P + 'the recorded commands up to and including {string} are, with <target> standing for the target directory:', function (marker, text) {
    checkLog(upTo(commandLog(this.sg), marker), lines(text, this.sg), 'recorded commands');
  });

  Then(P + 'the commands recorded after {string} are:', function (marker, text) {
    checkLog(after(commandLog(this.sg), marker), lines(text, this.sg), 'commands recorded after ' + marker);
  });

  Then(P + 'no command was recorded', function () {
    checkLog(commandLog(this.sg), [], 'recorded commands');
  });

  Then(P + 'phx.gen.auth read a yes answer on standard input', function () {
    const file = path.join(this.sg.logDir, 'stdin.log');
    assert.ok(fs.existsSync(file), 'phx.gen.auth did not run');
    checkAnswer(fs.readFileSync(file, 'utf8'));
  });

  Then(P + 'the result is one JSON object reporting exit 0 and the generated app path', function () {
    checkSuccessResult(this.sg.run.stdout, this.sg.run.status, this.sg.appDir);
  });

  Then(P + 'the result is one JSON object with a non-zero exit and an error naming {string}', function (mention) {
    checkFailureResult(this.sg.run.stdout, this.sg.run.status, mention);
  });

  Then(P + 'the result is one JSON object with a non-zero exit and an error naming the menu address of {string}', function (id) {
    checkFailureResult(this.sg.run.stdout, this.sg.run.status, this.sg.menu + id + '.json');
  });

  Then(P + 'the generated app has exactly one Git commit', function () {
    const r = cp.spawnSync('git', ['-C', this.sg.appDir, 'rev-list', '--all', '--count'], { env: this.sg.env, encoding: 'utf8' });
    assert.equal(r.status, 0, 'git rev-list: ' + r.stderr);
    checkCommitCount(parseInt(r.stdout, 10), 1);
  });

  Then(P + 'the generated app has no Git commit', function () {
    const r = cp.spawnSync('git', ['-C', this.sg.appDir, 'rev-list', '--all', '--count'], { env: this.sg.env, encoding: 'utf8' });
    checkCommitCount(r.status === 0 ? parseInt(r.stdout, 10) : 0, 0);
  });

  Then(P + 'config\\/dev.exs and config\\/test.exs read PGHOST and PGPORT with the defaults {string} and {string}', function (host, port) {
    assert.equal(host, 'localhost');
    assert.equal(port, '5432');
    assert.ok(fs.existsSync(path.join(this.sg.appDir, 'Makefile')), 'no Makefile in ' + this.sg.appDir);
    for (const name of ['dev', 'test']) {
      checkConfig(name + '.exs', fs.readFileSync(path.join(this.sg.appDir, 'config', name + '.exs'), 'utf8'));
    }
  });

  Then(P + 'the file {string} contains neither {string} nor {string}', function (file, a, b) {
    checkAbsent(file, fs.readFileSync(file, 'utf8'), [a, b]);
  });

  Then(P + 'the existing Go tests pass', function () {
    const r = this.goTest;
    assert.equal(r.status, 0, `go test ./generate ./setup ./contract ./cmd/kogen-setup:\n${r.stdout}\n${r.stderr}`);
    for (const pkg of ['generate', 'setup', 'contract', 'cmd\\/kogen-setup']) {
      assert.match(r.stdout, new RegExp('ok\\s+github.com\\/KogenAI\\/kogen-setup\\/' + pkg), `go test reported no ok line for ${pkg}:\n${r.stdout}`);
    }
  });
}
