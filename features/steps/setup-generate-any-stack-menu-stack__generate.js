const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cp = require('node:child_process');

const LIFECYCLE = ['create', 'build', 'test', 'run'];

function parseResult(stdout) {
  const value = JSON.parse(stdout);
  assert.ok(value !== null && typeof value === 'object' && !Array.isArray(value), 'stdout is not one JSON object: ' + stdout);
  assert.deepEqual(Object.keys(value).sort(), ['error', 'exit', 'path'], 'JSON keys differ: ' + stdout);
  return value;
}

function checkLog(actual, expected, what) {
  assert.deepEqual(actual, expected, what + ' differ');
}

function checkSuccessResult(stdout, status, appDir) {
  const value = parseResult(stdout);
  assert.equal(value.exit, 0, 'exit in ' + stdout);
  assert.equal(value.error, null, 'error in ' + stdout);
  assert.equal(typeof value.path, 'string', 'path in ' + stdout);
  assert.equal(fs.realpathSync(value.path), fs.realpathSync(appDir), 'path in ' + stdout);
  assert.equal(status, 0, 'process exit status');
}

function checkFailureResult(stdout, status, mention, address) {
  const value = parseResult(stdout);
  assert.equal(typeof value.exit, 'number');
  assert.notEqual(value.exit, 0, 'exit in ' + stdout);
  assert.equal(value.path, null, 'path in ' + stdout);
  assert.equal(typeof value.error, 'string', 'error in ' + stdout);
  assert.ok(value.error.includes(mention), `error does not name ${mention}: ${stdout}`);
  assert.equal(status, value.exit, 'process exit status differs from the JSON exit');
  if (LIFECYCLE.includes(mention)) {
    const rest = value.error.split(address).join('');
    for (const other of LIFECYCLE.filter((name) => name !== mention)) {
      assert.ok(!rest.includes(other), `error names ${other} besides the missing ${mention}: ${stdout}`);
    }
  }
}

function checkPlain(appDirExists, makefile, git) {
  assert.ok(appDirExists, 'the generated app directory does not exist');
  assert.ok(!makefile, 'a Makefile was added to the generated app');
  assert.ok(!git, 'a Git repository was added to the generated app');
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

if (require.main === module) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sgas-observer-'));
  const address = 'http://127.0.0.1:1/generators/rust-cli.json';
  const goodLog = ['cargo new my_app --bin in ' + tmp, 'cargo build in ' + tmp + '/my_app'];
  const goodConfig = '  hostname: System.get_env("PGHOST", "localhost"),\n  port: String.to_integer(System.get_env("PGPORT", "5432")),\n';
  const good = [
    () => checkLog(goodLog, goodLog.slice(), 'commands'),
    () => checkSuccessResult(JSON.stringify({ exit: 0, path: tmp, error: null }), 0, tmp),
    () => checkFailureResult(JSON.stringify({ exit: 1, path: null, error: address + ': missing command: test' }), 1, 'test', address),
    () => checkPlain(true, false, false),
    () => checkConfig('dev.exs', goodConfig),
    () => checkCommitCount(1, 1),
  ];
  const bad = [
    () => checkLog(['cargo build in ' + tmp + '/my_app', 'cargo new my_app --bin in ' + tmp], goodLog, 'commands'),
    () => checkLog(['cargo new my_app --bin in ' + tmp, 'cargo build in ' + tmp], goodLog, 'commands'),
    () => checkSuccessResult(JSON.stringify({ exit: 1, path: null, error: 'x' }), 1, tmp),
    () => checkFailureResult(JSON.stringify({ exit: 1, path: null, error: address + ': missing command: test' }), 1, 'build', address),
    () => checkFailureResult(JSON.stringify({ exit: 1, path: null, error: address + ': missing command: create, build, test, run' }), 1, 'test', address),
    () => checkFailureResult(JSON.stringify({ exit: 0, path: null, error: 'test' }), 0, 'test', address),
    () => checkPlain(true, true, false),
    () => checkPlain(true, false, true),
    () => checkPlain(false, false, false),
    () => checkConfig('test.exs', '  hostname: "localhost",\n'),
    () => checkCommitCount(0, 1),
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
  const P = 'setup-generate-any-stack-menu-stack: ';

  const FAKE_TOOL = `#!/bin/sh
name=$(basename "$0")
echo "$name $* in $(pwd -P)" >> "$FAKE_LOG_DIR/commands.log"
case "$name $1" in
"cargo new"|"uvx fastapi-new") mkdir -p "$2" ;;
esac
exit 0
`;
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

  const PUBLISHED = {
    'go-service': {
      details: [
        { run: 'mkdir project', cwd: '/path/to/workspace (existing local source parent)', purpose: 'Create an empty project directory.' },
        { run: 'go mod init example.com/project', cwd: '/path/to/workspace/project', purpose: 'Create go.mod using the real module path.' },
      ],
      commands: { run: 'go run .', test: 'go test ./...', build: 'go build ./...', create: 'mkdir {{app}} && cd {{app}} && go mod init example.com/{{app}}' },
    },
    'python-fastapi': {
      details: [
        { run: 'uvx fastapi-new api-service', cwd: 'A local source-workspace parent; api-service must not already exist', purpose: 'Generate the official basic FastAPI project configured with uv.' },
      ],
      commands: { test: 'uv run pytest', run: 'uv run fastapi dev', create: 'uvx fastapi-new {{app}}', build: 'uv sync --locked' },
    },
    'rust-cli': {
      details: [
        { run: 'cargo new project --bin', cwd: '/path/to/workspace (existing local source parent)', purpose: 'Generate the executable package baseline.' },
      ],
      commands: { build: 'cargo build --locked', run: 'cargo run', create: 'cargo new {{app}} --bin', test: 'cargo test --locked' },
    },
  };

  let binary;
  let toolsDir;
  function ensureBuilt() {
    if (binary) return;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'setup-generate-any-stack-menu-stack-'));
    process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
    const target = path.join(dir, 'kogen-setup');
    const built = cp.spawnSync('go', ['build', '-o', target, './cmd/kogen-setup'], { encoding: 'utf8', timeout: 100000 });
    assert.equal(built.status, 0, `go build ./cmd/kogen-setup: ${built.error || ''}\n${built.stdout}\n${built.stderr}`);
    const real = cp.spawnSync('sh', ['-c', 'command -v make'], { encoding: 'utf8' });
    assert.equal(real.status, 0, 'make is not installed');
    toolsDir = path.join(dir, 'fakebin');
    fs.mkdirSync(toolsDir);
    for (const tool of ['go', 'cargo', 'uv', 'uvx']) fs.writeFileSync(path.join(toolsDir, tool), FAKE_TOOL, { mode: 0o755 });
    fs.writeFileSync(path.join(toolsDir, 'mix'), FAKE_MIX, { mode: 0o755 });
    fs.writeFileSync(path.join(toolsDir, 'make'), FAKE_MAKE, { mode: 0o755 });
    process.env.SGAS_REAL_MAKE = real.stdout.trim();
    binary = target;
  }

  function fresh(world) {
    if (!world.sg) {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sgas-run-'));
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

  function published(id, omit) {
    const entry = PUBLISHED[id];
    assert.ok(entry, 'no local copy of the published ' + id + ' generator file');
    const commands = { ...entry.commands };
    if (omit !== undefined) {
      assert.ok(LIFECYCLE.includes(omit), 'not one of create, build, test and run: ' + omit);
      delete commands[omit];
    }
    return {
      profile_id: id,
      reviewed_on: '2026-10-18',
      evidence_status: 'documentation-reviewed; commands not executed',
      starting_points: [{ name: 'Starting point', steps: ['Read the README first'], command_details: entry.details, commands }],
      follow_up_generators: [],
      verification: ['Run the build and the tests from the project root.'],
    };
  }

  function commandLog(sg) {
    const file = path.join(sg.logDir, 'commands.log');
    return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean) : [];
  }

  function lines(text, sg) {
    const target = fs.realpathSync(sg.target);
    return text.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => l.split('<target>').join(target));
  }

  Given(P + 'kogen-setup is built and fake go, cargo, uv, uvx, mix and make come first on the PATH', { timeout: 110000 }, function () {
    ensureBuilt();
  });

  Given(P + 'a menu server serves the local copy of the published {string} generator file declaring all four commands', function (id) {
    return startServer(this, { ['/generators/' + id + '.json']: published(id) });
  });

  Given(P + 'a menu server serves the local copy of the published {string} generator file without the {string} command', function (id, missing) {
    return startServer(this, { ['/generators/' + id + '.json']: published(id, missing) });
  });

  Given(P + 'a menu server serves {string} with the commands:', function (id, text) {
    const commands = text.split('\n').filter((l) => l.trim() !== '');
    return startServer(this, { ['/generators/' + id + '.json']: { profile_id: id, starting_points: [{ name: 'Starting point', commands }] } });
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
      REAL_MAKE: process.env.SGAS_REAL_MAKE,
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

  Then(P + 'the recorded commands are, with <target> standing for the target directory:', function (text) {
    checkLog(commandLog(this.sg), lines(text, this.sg), 'recorded commands');
  });

  Then(P + 'the recorded commands up to and including {string} are, with <target> standing for the target directory:', function (marker, text) {
    const log = commandLog(this.sg);
    const i = log.indexOf(marker);
    assert.ok(i >= 0, `no recorded command ${marker}; recorded: ${JSON.stringify(log)}`);
    checkLog(log.slice(0, i + 1), lines(text, this.sg), 'recorded commands');
  });

  Then(P + 'the commands recorded after {string} are:', function (marker, text) {
    const log = commandLog(this.sg);
    const i = log.indexOf(marker);
    assert.ok(i >= 0, `no recorded command ${marker}; recorded: ${JSON.stringify(log)}`);
    checkLog(log.slice(i + 1), lines(text, this.sg), 'commands recorded after ' + marker);
  });

  Then(P + 'no command was recorded', function () {
    checkLog(commandLog(this.sg), [], 'recorded commands');
  });

  Then(P + 'no target directory was created', function () {
    assert.ok(!fs.existsSync(this.sg.target), 'the target directory exists: ' + this.sg.target);
  });

  Then(P + 'the result is one JSON object reporting exit 0 and the generated app path', function () {
    checkSuccessResult(this.sg.run.stdout, this.sg.run.status, this.sg.appDir);
  });

  Then(P + 'the result is one JSON object with a non-zero exit and an error naming {string}', function (mention) {
    checkFailureResult(this.sg.run.stdout, this.sg.run.status, mention, this.sg.menu + this.sg.stack + '.json');
  });

  Then(P + 'the result is one JSON object with a non-zero exit and an error naming only the missing command {string}', function (missing) {
    assert.ok(LIFECYCLE.includes(missing), 'not one of create, build, test and run: ' + missing);
    checkFailureResult(this.sg.run.stdout, this.sg.run.status, missing, this.sg.menu + this.sg.stack + '.json');
  });

  Then(P + 'the generated app has no Makefile and no Git repository', function () {
    const app = this.sg.appDir;
    checkPlain(fs.existsSync(app) && fs.statSync(app).isDirectory(), fs.existsSync(path.join(app, 'Makefile')), fs.existsSync(path.join(app, '.git')));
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
}
