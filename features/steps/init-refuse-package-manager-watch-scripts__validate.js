const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cp = require('node:child_process');

function observe(actual, expected) {
  assert.deepEqual(actual, expected, 'Validate problems differ');
}

if (process.argv[2] === '--observer') {
  const expected = ['check watch (npm run test:watch) does not exit on its own (watch or server mode); use a command that runs once'];
  const actual = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
  try {
    observe(actual, expected);
    console.log('accepted');
  } catch (err) {
    console.log('rejected');
    process.exitCode = 1;
  }
} else {
  const {Given, When, Then} = require('@cucumber/cucumber');
  let binary;
  Given('init-refuse-package-manager-watch-scripts: the Validate driver is built', {timeout: 110000}, function () {
    if (binary) return;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'init-refuse-package-manager-watch-scripts-'));
    process.on('exit', () => fs.rmSync(dir, {recursive: true, force: true}));
    const target = path.join(dir, 'validate');
    const result = cp.spawnSync('go', ['build', '-o', target, 'features/steps/init-refuse-package-manager-watch-scripts__driver/main.go'], {encoding: 'utf8', timeout: 100000});
    assert.equal(result.status, 0, `build Validate driver: ${result.error || ''}\n${result.stdout}\n${result.stderr}`);
    binary = target;
  });
  When('init-refuse-package-manager-watch-scripts: Validate the proposal:', {timeout: 15000}, function (text) {
    const result = cp.spawnSync(binary, [], {input: text, encoding: 'utf8', timeout: 10000});
    assert.equal(result.status, 0, `Validate ${text}: ${result.error || ''}\n${result.stdout}\n${result.stderr}`);
    this.initPkgWatchProblems = JSON.parse(result.stdout);
  });
  Then('init-refuse-package-manager-watch-scripts: problems equal:', function (text) {
    observe(this.initPkgWatchProblems, JSON.parse(text));
  });
  Then('init-refuse-package-manager-watch-scripts: no problem contains {string}', function (fragment) {
    const hits = this.initPkgWatchProblems.filter((p) => p.includes(fragment));
    assert.deepEqual(hits, [], `problems mention ${fragment}: ${JSON.stringify(this.initPkgWatchProblems)}`);
  });
}
