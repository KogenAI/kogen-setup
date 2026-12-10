'use strict';
const {Given, When, Then, AfterAll} = require('@cucumber/cucumber');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cp = require('node:child_process');
const assert = require('node:assert/strict');

const root = process.cwd();
let dir;
let exe;

function build() {
  if (exe) return;
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'restore-committed-'));
  fs.cpSync(root, dir, {recursive: true, filter: p => !['.git', '.kogen', 'node_modules'].includes(path.basename(p))});
  fs.copyFileSync(
    path.join(root, 'features/steps/restore-committed-verification-inputs__driver/export_test.go'),
    path.join(dir, 'setup/export_acceptance_test.go'));
  const target = path.join(dir, 'export.test');
  const r = cp.spawnSync('go', ['test', '-tags=exportacceptance', '-c', '-o', target, './setup'], {cwd: dir, encoding: 'utf8', timeout: 100000});
  assert.equal(r.status, 0, `go test -c ./setup (export acceptance driver): ${r.error || ''}\n${r.stdout}\n${r.stderr}`);
  exe = target;
}

function command(name, args) {
  const r = cp.spawnSync(name, args, {cwd: root, encoding: 'utf8', timeout: 100000, maxBuffer: 16 * 1024 * 1024});
  return {status: r.status, out: `${r.error || ''}${r.stdout || ''}${r.stderr || ''}`};
}

Given('restore-committed-verification-inputs: the kogen-setup checkout', function () {
  assert.ok(fs.existsSync(path.join(root, 'go.mod')), `go.mod missing in ${root}`);
});

When('restore-committed-verification-inputs: init runs on a repository whose tracked export-ignored files have uncommitted edits', {timeout: 115000}, function () {
  build();
  const r = cp.spawnSync(exe, ['-test.run=^TestExportIgnoredAcceptance$', '-test.v'], {
    cwd: path.join(dir, 'setup'), env: {...process.env, EXPORT_ACCEPTANCE: '1'}, encoding: 'utf8', timeout: 100000, input: ''});
  assert.equal(r.status, 0, `TestExportIgnoredAcceptance driver: ${r.error || ''}\n${r.stdout}\n${r.stderr}`);
  const m = (r.stdout || '').match(/^EXPORT_RESULT=(.*)$/m);
  assert.ok(m, `TestExportIgnoredAcceptance emitted no result: ${r.stdout}${r.stderr}`);
  this.result = JSON.parse(m[1]);
});

Then('restore-committed-verification-inputs: init keeps the check that reads the committed bytes of every edited export-ignored file', function () {
  const r = this.result;
  assert.equal(r.exit, 0, `init exited ${r.exit}: ${r.error}\n${r.output}`);
  assert.ok(r.output.includes('Checks: export-ignored\n'), `the check reading the committed bytes of the export-ignored files did not pass on the verification copy:\n${r.output}`);
  assert.ok(!r.output.includes('Left out:'), `init left a check out:\n${r.output}`);
  assert.ok(r.kept, 'the written configuration does not keep the check export-ignored');
});

Then('restore-committed-verification-inputs: the uncommitted edits are still in the working tree', function () {
  assert.equal(this.result.inputOnDisk, 'edited\n');
  assert.equal(this.result.bulkEditedOnDisk, 800);
});

Then('restore-committed-verification-inputs: gofmt lists no file', function () {
  const r = command('gofmt', ['-l', '.']);
  assert.equal(r.status, 0, `gofmt -l .: ${r.out}`);
  assert.equal(r.out.trim(), '', `gofmt -l . listed files:\n${r.out}`);
});

Then('restore-committed-verification-inputs: go build passes', {timeout: 115000}, function () {
  const r = command('go', ['build', './...']);
  assert.equal(r.status, 0, `go build ./... exited ${r.status}:\n${r.out}`);
});

Then('restore-committed-verification-inputs: go vet passes', {timeout: 115000}, function () {
  const r = command('go', ['vet', './...']);
  assert.equal(r.status, 0, `go vet ./... exited ${r.status}:\n${r.out}`);
});

Then('restore-committed-verification-inputs: the existing tests of the committed copy pass', {timeout: 115000}, function () {
  const names = ['TestInitRunsEveryProjectCommandOnACopyOfTheCommittedTree', 'TestInitCheckCleanupRestoresTheCopy', 'TestInitGitCopyHeadMatchesCommittedTree'];
  const filter = `^(${names.join('|')})$`;
  const r = command('go', ['test', './setup', '-run', filter, '-count=1', '-v']);
  assert.equal(r.status, 0, `go test ./setup -run ${filter} exited ${r.status}:\n${r.out.slice(-3000)}`);
  for (const name of names) {
    assert.ok(r.out.includes(`--- PASS: ${name} `), `${name} did not pass in go test ./setup -run ${filter}:\n${r.out.slice(-3000)}`);
  }
});

AfterAll(function () {
  if (dir) fs.rmSync(dir, {recursive: true, force: true});
});
