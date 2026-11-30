const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cp = require('node:child_process');
const {When, Then, After} = require('@cucumber/cucumber');

const TEST = 'TestInitInterruptsExitWithTheSignalsCode';
const EXISTING = ['SIGINT', 'SIGTERM', 'SIGHUP', 'during_the_model_request'];
const FILE = 'setup/init.go';
const NEEDLE_RESULT = '\tres, err := initVerify(ctx, s, in, repo, clone, tracked, candidates, detected.Runner)\n\tif err != nil {\n\t\treturn err\n\t}';
const RESULT_HEAD = '\tres, err := initVerify(ctx, s, in, repo, clone, tracked, candidates, detected.Runner)\n\tif err != nil {\n\t\tvar interrupted *sys.Interrupted\n\t\tif errors.As(err, &interrupted) {\n';
const RESULT_TAIL = '\t\t}\n\t\treturn err\n\t}';

// Each mutation is a plausible wrong production behavior for an interrupt that reaches Init
// while a verification command runs: [text in setup/init.go, replacement].
const MUTATIONS = {
  'reports the interrupt as a plain numeric exit': [
    '\tif r.TimedOut {\n\t\tr.Output = initTerminatedRE',
    '\tif err != nil {\n\t\treturn r, sys.Fail("environment", "interrupted", "the command was stopped", 143)\n\t}\n\tif r.TimedOut {\n\t\tr.Output = initTerminatedRE',
  ],
  'is interrupted before a verification command starts': [
    '\tenv := map[string]string{}\n\tfor k, v := range map[string]string{"KOGEN_NODE"',
    '\tif command != "" {\n\t\treturn sys.Result{}, &sys.Interrupted{Signal: "SIGTERM"}\n\t}\n\tenv := map[string]string{}\n\tfor k, v := range map[string]string{"KOGEN_NODE"',
  ],
  'stages a file when the interrupt arrives': [
    NEEDLE_RESULT,
    RESULT_HEAD + '\t\t\tos.WriteFile(filepath.Join(root, ".gitignore"), []byte("node_modules\\n"), 0o644)\n\t\t\tadd := exec.Command("git", "add", ".gitignore")\n\t\t\tadd.Dir, add.Env = root, s.Env\n\t\t\tadd.Run()\n' + RESULT_TAIL,
  ],
  'commits a configuration when the interrupt arrives': [
    NEEDLE_RESULT,
    RESULT_HEAD + '\t\t\tos.MkdirAll(filepath.Join(root, ".kogen"), 0o755)\n\t\t\tos.WriteFile(filepath.Join(root, project.ConfigPath), []byte(project.RenderConfig(&project.Config{})), 0o644)\n\t\t\tfor _, args := range [][]string{{"add", project.ConfigPath}, {"commit", "-qm", "Add Kogen configuration"}} {\n\t\t\t\tcmd := exec.Command("git", args...)\n\t\t\t\tcmd.Dir, cmd.Env = root, s.Env\n\t\t\t\tcmd.Run()\n\t\t\t}\n' + RESULT_TAIL,
  ],
};

function copyTree(src, dst) {
  fs.cpSync(src, dst, {recursive: true, filter: (p) => !['.git', 'node_modules'].includes(path.basename(p))});
}

function goTest(world, dir) {
  const args = ['test', '-count=1', '-v', '-run', `^${TEST}$`, './contract'];
  const run = cp.spawnSync('go', args, {cwd: dir, env: process.env, encoding: 'utf8', timeout: 100000});
  if (run.error) throw run.error;
  world.goTestRun = run;
  world.goTestOutput = `go ${args.join(' ')} (exit ${run.status}):\n${run.stdout}${run.stderr}`;
}

function subtests(output, verdict) {
  const re = new RegExp(`^\\s+--- ${verdict}: ${TEST}/(\\S+)`, 'gm');
  return [...output.matchAll(re)].map((m) => m[1]);
}

When('init-interrupt-during-command: the Init interrupt contract test runs against the unchanged production code', function() {
  this.scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'init-interrupt-'));
  const dir = path.join(this.scratch, 'tree');
  copyTree(process.cwd(), dir);
  goTest(this, dir);
});

When(/^init-interrupt-during-command: the Init interrupt contract test runs against production code that (.+)$/, function(name) {
  const mutation = MUTATIONS[name];
  assert.ok(mutation, `unknown mutation ${name}`);
  this.scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'init-interrupt-'));
  const dir = path.join(this.scratch, 'tree');
  copyTree(process.cwd(), dir);
  const file = path.join(dir, FILE);
  const original = fs.readFileSync(file, 'utf8');
  assert.ok(original.includes(mutation[0]), `${FILE} no longer contains the text this mutation replaces: ${mutation[0]}`);
  fs.writeFileSync(file, original.replace(mutation[0], mutation[1]));
  goTest(this, dir);
});

Then('init-interrupt-during-command: the test passes and at least 5 interrupt cases ran', function() {
  assert.equal(this.goTestRun.status, 0, this.goTestOutput);
  const passed = subtests(this.goTestRun.stdout, 'PASS');
  assert.ok(passed.length >= 5, `${passed.length} ${TEST} cases passed (${passed.join(', ')}), want at least 5: the four existing cases and one for a running verification command\n${this.goTestOutput}`);
});

Then('init-interrupt-during-command: no path other than contract\\/exit_test.go differs from HEAD in production or test code', function() {
  const st = cp.spawnSync('git', ['status', '--porcelain', '--untracked-files=all', '--', 'contract', 'setup', 'cmd', 'go.mod', 'go.sum'], {cwd: process.cwd(), encoding: 'utf8'});
  assert.equal(st.status, 0, st.stderr);
  const changed = st.stdout.split('\n').filter(Boolean).map((l) => l.slice(3));
  const outside = changed.filter((p) => p !== 'contract/exit_test.go');
  assert.deepEqual(outside, [], `changed paths outside the stated scope: ${outside.join(', ')}`);
});

Then('init-interrupt-during-command: a case other than the four existing ones fails', function() {
  assert.notEqual(this.goTestRun.status, 0, `the test accepted the wrong production code\n${this.goTestOutput}`);
  const failed = subtests(this.goTestRun.stdout, 'FAIL');
  const added = failed.filter((n) => !EXISTING.includes(n));
  assert.ok(added.length > 0, `no added case failed (failed cases: ${failed.join(', ') || 'none'}; build or setup problem?)\n${this.goTestOutput}`);
});

After(function() { if (this.scratch) fs.rmSync(this.scratch, {recursive: true, force: true}); });
