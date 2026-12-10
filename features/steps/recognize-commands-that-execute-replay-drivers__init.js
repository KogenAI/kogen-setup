'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cp = require('node:child_process');
const prefix = 'recognize-commands-that-execute-replay-drivers: ';
const testName = 'TestRecognizeReplayAcceptance';
const helper = 'features/steps/recognize-commands-that-execute-replay-drivers__driver/driver_test.go.txt';
let workdir, binary;

function build() {
  if (binary) return;
  workdir = fs.mkdtempSync(path.join(os.tmpdir(), 'recognize-replay-'));
  process.on('exit', () => fs.rmSync(workdir, {recursive: true, force: true}));
  for (const p of ['go.mod', 'go.sum', 'setup']) {
    fs.cpSync(path.join(process.cwd(), p), path.join(workdir, p), {recursive: true});
  }
  fs.copyFileSync(path.join(process.cwd(), helper), path.join(workdir, 'setup', 'recognize_replay_acceptance_test.go'));
  const target = path.join(workdir, 'driver.test');
  const r = cp.spawnSync('go', ['test', '-c', '-o', target, './setup'], {
    cwd: workdir, encoding: 'utf8', timeout: 110000, maxBuffer: 8 * 1024 * 1024,
  });
  assert.equal(r.status, 0, `compile ${testName} using go test -c ./setup: ${r.error || ''}\n${r.stdout}\n${r.stderr}`);
  binary = target;
}

function run(rows) {
  const output = path.join(workdir, 'result.json');
  fs.rmSync(output, {force: true});
  const args = ['-test.run=^' + testName + '$', '-test.count=1'];
  const r = cp.spawnSync(binary, args, {
    cwd: path.join(workdir, 'setup'), encoding: 'utf8', timeout: 110000,
    maxBuffer: 8 * 1024 * 1024,
    env: {...process.env, RECOGNIZE_REPLAY_INPUT: JSON.stringify(rows), RECOGNIZE_REPLAY_OUTPUT: output},
  });
  assert.equal(r.status, 0, `${testName} in ./setup (${args.join(' ')}): ${r.error || ''}\n${r.stdout}\n${r.stderr}`);
  assert.ok(fs.existsSync(output), `${testName} in ./setup wrote no result (absent, skipped or ran zero times): ${r.stdout}\n${r.stderr}`);
  return JSON.parse(fs.readFileSync(output, 'utf8'));
}

function observe(actual, expected) {
  assert.equal(actual.length, expected.length, 'Init must report every supplied command');
  assert.ok(expected.length > 0, 'at least one declared command is required');
  for (let i = 0; i < expected.length; i++) {
    const e = expected[i], a = actual[i];
    const label = `${e.source}: ${JSON.stringify(e.command)}`;
    assert.equal(a.source, e.source, label + ': source');
    assert.equal(a.command, e.command, label + ': command');
    assert.equal(a.exit, 0, label + ': Init failed: ' + a.error + '\n' + a.diagnostics);
    assert.equal(a.error, '', label + ': Init error');
    const wanted = e.registered ? [e.source === 'package.json' ? 'npm run paths:check' : 'make verify-paths'] : [];
    assert.deepEqual(a.runs, wanted, label + ': registered checks');
  }
}

if (require.main === module) {
  const [mode, input, expectation] = process.argv.slice(2);
  if (mode === '--capture') {
    build();
    fs.writeFileSync(expectation, JSON.stringify(run(JSON.parse(fs.readFileSync(input, 'utf8')))) + '\n');
  } else {
    assert.equal(mode, '--observer', 'usage: --observer <fixture.json> good|bad');
    assert.ok(['good', 'bad'].includes(expectation), 'control polarity');
    const fixture = JSON.parse(fs.readFileSync(input, 'utf8'));
    const fixtures = fixture[expectation];
    const expected = fixture.expected;
    const rejected = fixtures.map(actual => {
      try { observe(actual, expected); return false; }
      catch (err) { if (err.code !== 'ERR_ASSERTION') throw err; return true; }
    });
    if (rejected.every(Boolean)) { console.log('rejected'); process.exitCode = 1; }
    else { assert.ok(rejected.every(v => !v), 'control fixture outcomes must agree'); console.log('accepted'); }
  }
} else {
  const {Given, When, Then} = require('@cucumber/cucumber');
  Given(prefix + 'the Init fixture driver is compiled', {timeout: 115000}, function () { build(); });
  When(prefix + 'Init runs for these declared commands:', {timeout: 115000}, function (table) {
    this.recognizeReplayRows = table.hashes();
    this.recognizeReplayResults = run(this.recognizeReplayRows);
  });
  Then(prefix + 'replay registration is {string} for every declared command', function (state) {
    assert.ok(['present', 'absent'].includes(state), 'unknown registration expectation');
    const expected = this.recognizeReplayRows.map(row => ({...row, registered: state === 'present'}));
    observe(this.recognizeReplayResults, expected);
  });
}
