const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cp = require('node:child_process');

function includes(actual, expected) {
  assert.ok(Array.isArray(actual) && actual.includes(expected), `problems do not include ${JSON.stringify(expected)}: ${JSON.stringify(actual)}`);
}

if (process.argv[2] === '--observer') {
  const expected = 'check a (python3 -m http.server 8000) does not exit on its own (watch or server mode); use a command that runs once';
  const actual = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
  try {
    includes(actual, expected);
    console.log('accepted');
  } catch (err) {
    console.log('rejected');
    process.exitCode = 1;
  }
} else {
  const {Given, When, Then} = require('@cucumber/cucumber');
  let binary;
  Given('init-refuse-python-and-php-dev-servers: the Validate driver is built', {timeout: 110000}, function () {
    if (binary) return;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'init-refuse-python-and-php-dev-servers-'));
    process.on('exit', () => fs.rmSync(dir, {recursive: true, force: true}));
    const target = path.join(dir, 'validate');
    const result = cp.spawnSync('go', ['build', '-o', target, 'features/steps/init-refuse-python-and-php-dev-servers__driver/main.go'], {encoding: 'utf8', timeout: 100000});
    assert.equal(result.status, 0, `build Validate driver: ${result.error || ''}\n${result.stdout}\n${result.stderr}`);
    binary = target;
  });
  When('init-refuse-python-and-php-dev-servers: Validate the proposal:', {timeout: 15000}, function (text) {
    const result = cp.spawnSync(binary, [], {input: text, encoding: 'utf8', timeout: 10000});
    assert.equal(result.status, 0, `Validate ${text}: ${result.error || ''}\n${result.stdout}\n${result.stderr}`);
    this.devServerProblems = JSON.parse(result.stdout);
  });
  Then('init-refuse-python-and-php-dev-servers: problems include:', function (text) {
    includes(this.devServerProblems, JSON.parse(text));
  });
  Then('init-refuse-python-and-php-dev-servers: no problem contains {string}', function (fragment) {
    const hits = this.devServerProblems.filter((p) => p.includes(fragment));
    assert.deepEqual(hits, [], `problems mention ${fragment}: ${JSON.stringify(this.devServerProblems)}`);
  });
}
