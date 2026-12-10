const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cp = require('node:child_process');
const assert = require('node:assert/strict');
const {Given, When, Then} = require('@cucumber/cucumber');

const REPO = process.cwd();
const SUMMARY = 'check summary:';

const STUBS = {
  gofmt: '#!/bin/sh\necho "gofmt $*" >> "$SKA_LOG"\nif [ -n "$SKA_GOFMT_OUT" ]; then echo "$SKA_GOFMT_OUT"; fi\n',
  go: '#!/bin/sh\necho "go $* GOFLAGS=$GOFLAGS" >> "$SKA_LOG"\ncase " $SKA_GO_FAIL " in\n  *" $1 "*) echo "$1-out"; echo "$1-err" >&2; echo "$1-end"; exit 3;;\nesac\n',
};

function lines(text) {
  return text.split('\n').map(line => line.trimEnd()).filter(line => line.trim() !== '');
}

function makeEnv(extra) {
  const env = {...process.env, ...extra};
  delete env.MAKEFLAGS;
  delete env.MAKELEVEL;
  delete env.MFLAGS;
  return env;
}

// Runs make with stdout and stderr on one file descriptor so their order is kept.
function run(world, args, cwd, env) {
  const file = path.join(world.ska.dir, 'combined.out');
  const fd = fs.openSync(file, 'w');
  let r;
  try {
    r = cp.spawnSync('make', args, {cwd, env, stdio: ['ignore', fd, fd], timeout: 60000});
  } finally {
    fs.closeSync(fd);
  }
  world.ska.status = r.status;
  world.ska.signal = r.signal;
  world.ska.error = r.error ? String(r.error) : '';
  world.ska.output = fs.readFileSync(file, 'utf8');
}

function describe(s) {
  return `exit ${s.status} (signal ${s.signal}${s.error ? ', ' + s.error : ''})\ncombined output:\n${s.output}`;
}

Given('kogen-setup-check-all-failures: a scratch directory with the repository Makefile, its scripts folder and stub gofmt and go programs', function () {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ska-'));
  const bin = path.join(dir, 'bin');
  fs.mkdirSync(bin);
  for (const [name, body] of Object.entries(STUBS)) fs.writeFileSync(path.join(bin, name), body, {mode: 0o755});
  if (fs.existsSync(path.join(REPO, 'Makefile'))) fs.copyFileSync(path.join(REPO, 'Makefile'), path.join(dir, 'Makefile'));
  if (fs.existsSync(path.join(REPO, 'scripts'))) fs.cpSync(path.join(REPO, 'scripts'), path.join(dir, 'scripts'), {recursive: true});
  this.ska = {dir, bin, log: path.join(dir, 'stub.log'), gofmtOut: '', goFail: '', status: null, signal: null, error: '', output: ''};
});

Given('kogen-setup-check-all-failures: the stub gofmt lists no files', function () {
  this.ska.gofmtOut = '';
});

Given('kogen-setup-check-all-failures: the stub gofmt lists an unformatted file', function () {
  this.ska.gofmtOut = 'unformatted.go';
});

Given('kogen-setup-check-all-failures: the stub go fails on its vet and test subcommands', function () {
  this.ska.goFail = 'vet test';
});

When('kogen-setup-check-all-failures: I run make check in the scratch directory', function () {
  const s = this.ska;
  run(this, ['check'], s.dir, makeEnv({
    PATH: `${s.bin}${path.delimiter}${process.env.PATH}`,
    SKA_LOG: s.log,
    SKA_GOFMT_OUT: s.gofmtOut,
    SKA_GO_FAIL: s.goFail,
    GOFLAGS: '',
  }));
});

Then('kogen-setup-check-all-failures: it exits zero', function () {
  assert.equal(this.ska.status, 0, describe(this.ska));
});

Then('kogen-setup-check-all-failures: it exits non-zero', function () {
  const s = this.ska;
  assert.ok(s.status !== null && s.status !== 0, `expected a non-zero exit\n${describe(s)}`);
});

Then('kogen-setup-check-all-failures: the summary block lists exactly:', function (expected) {
  const s = this.ska;
  const all = lines(s.output);
  const at = all.indexOf(SUMMARY);
  assert.ok(at >= 0, `no line "${SUMMARY}"\n${describe(s)}`);
  const block = [];
  for (let i = at + 1; i < all.length && /^(PASS|FAIL) /.test(all[i]); i++) block.push(all[i]);
  assert.deepStrictEqual(block, lines(expected), `lines of the summary block\n${describe(s)}`);
});

Then('kogen-setup-check-all-failures: under the line {string} and above the summary the output shows exactly:', function (header, expected) {
  const s = this.ska;
  const all = lines(s.output);
  const summaryAt = all.indexOf(SUMMARY);
  const at = all.indexOf(header);
  assert.ok(summaryAt >= 0, `no line "${SUMMARY}"\n${describe(s)}`);
  assert.ok(at >= 0, `no line "${header}"\n${describe(s)}`);
  assert.ok(at < summaryAt, `"${header}" is not above the summary\n${describe(s)}`);
  const block = [];
  for (let i = at + 1; i < summaryAt && !all[i].startsWith('== FAIL '); i++) block.push(all[i]);
  assert.deepStrictEqual(block, lines(expected), `lines under "${header}"\n${describe(s)}`);
});

Then('kogen-setup-check-all-failures: the stub programs ran exactly:', function (expected) {
  const s = this.ska;
  const logged = fs.existsSync(s.log) ? lines(fs.readFileSync(s.log, 'utf8')) : [];
  assert.deepStrictEqual(logged, lines(expected), `stub programs run by make check\n${describe(s)}`);
});
