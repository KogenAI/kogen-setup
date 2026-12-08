const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), cp = require('node:child_process'), assert = require('node:assert/strict');
const {When, Then} = require('@cucumber/cucumber');

const TEST = 'TestInitFailureNamesUnexecutableProgramDriver';
const driver = `package setup

import (
	"encoding/json"
	"os"
	"testing"
)

func ${TEST}(t *testing.T) {
	var input struct {
		Proposal map[string]any
		Files    map[string]string
	}
	if err := json.Unmarshal([]byte(os.Getenv("UNEXECUTABLE_PROGRAM_INPUT")), &input); err != nil {
		t.Fatal(err)
	}
	f := initNewFx(t, true, initSubmit(input.Proposal))
	for p, c := range input.Files {
		f.write(p, c)
	}
	f.commitAll("fixture")
	exit, out, stderr, err := f.run("")
	if err != nil || exit != 0 {
		t.Fatalf("Init exit=%d err=%v stdout=%s stderr=%s", exit, err, out, stderr)
	}
	data, err := json.Marshal(map[string]any{"out": out, "stderr": stderr})
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(os.Getenv("UNEXECUTABLE_PROGRAM_RESULT"), data, 0o600); err != nil {
		t.Fatal(err)
	}
}
`;

// The entry of the "Left out:" line of Init's stdout that starts with "<name> (".
function entry(world, name) {
  const line = world.initOut.split('\n').find((l) => l.startsWith('Left out: '));
  assert.ok(line, `Init stdout has no "Left out:" line:\n${world.initOut}`);
  const found = line.slice('Left out: '.length).split('; ').find((e) => e.startsWith(name + ' ('));
  assert.ok(found, `no left-out entry for ${name} in: ${line}`);
  return found;
}

// The text after the command: "failed with status N" and whatever Init adds to it.
function afterCommand(text) {
  const i = text.indexOf(') failed with status ');
  assert.ok(i >= 0, `entry does not contain ") failed with status ": ${text}`);
  return text.slice(i + 2);
}

When('init-failure-names-unexecutable-program: Init runs with:', {timeout: 300000}, function(text) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'init-unexecutable-program-'));
  try {
    for (const name of ['go.mod', 'go.sum', 'setup']) fs.cpSync(path.join(process.cwd(), name), path.join(dir, name), {recursive: true});
    fs.writeFileSync(path.join(dir, 'setup/init_failure_names_unexecutable_program_driver_test.go'), driver);
    const result = path.join(dir, 'result.json');
    const args = ['test', './setup', '-run', `^${TEST}$`, '-count=1'];
    const run = cp.spawnSync('go', args, {cwd: dir, env: {...process.env, UNEXECUTABLE_PROGRAM_INPUT: text, UNEXECUTABLE_PROGRAM_RESULT: result}, encoding: 'utf8', timeout: 270000});
    assert.equal(run.status, 0, `go ${args.join(' ')} exited ${run.status}: ${run.stdout}\n${run.stderr}`);
    assert.ok(fs.existsSync(result), `${TEST} wrote no result (absent, skipped or ran zero times): ${run.stdout}`);
    this.initOut = JSON.parse(fs.readFileSync(result, 'utf8')).out;
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

Then('init-failure-names-unexecutable-program: the left-out entry for {string} contains {string}', function(name, want) {
  const e = entry(this, name);
  assert.ok(e.includes(want), `left-out entry ${JSON.stringify(e)} does not contain ${JSON.stringify(want)}`);
});

Then('init-failure-names-unexecutable-program: the left-out entry for {string} ends with {string}', function(name, want) {
  const e = entry(this, name);
  assert.ok(e.endsWith(want), `left-out entry ${JSON.stringify(e)} does not end with ${JSON.stringify(want)}`);
});

Then('init-failure-names-unexecutable-program: the left-out entry for {string} does not claim that any program could not be run', function(name) {
  const e = entry(this, name);
  assert.ok(!/could not be run|permission denied/i.test(afterCommand(e)), `left-out entry ${JSON.stringify(e)} claims a program could not be run`);
});

Then('init-failure-names-unexecutable-program: the left-out entry for {string} reads exactly {string}', function(name, want) {
  assert.equal(entry(this, name), want);
});
