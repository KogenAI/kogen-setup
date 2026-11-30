const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cp = require('node:child_process');
const P = 'quint-spec-replay-setup: ';
const TEST = 'TestQuintSpecReplayDriver';
const REPLAY_COMMAND = 'npm run replay';
const ESTABLISHED_REPLAY_COMMAND = 'npm run paths:check';

function observe(a, e) {
  assert.equal(a.exit, e.exit, `Init exit code; error ${a.error}; stderr ${a.stderr}`);
  if (e.requests !== undefined) assert.equal(a.requests, e.requests, 'model requests');
  const lines = a.stdout.split('\n');
  for (const part of e.stdoutContains || []) assert.ok(a.stdout.includes(part), `stdout lacks ${JSON.stringify(part)}: ${a.stdout}`);
  for (const group of e.lines || []) {
    const ok = lines.some(l => group.every(g => [].concat(g).some(alt => l.toLowerCase().includes(alt.toLowerCase()))));
    assert.ok(ok, `no stdout line mentions all of ${JSON.stringify(group)}: ${a.stdout}`);
  }
  for (const group of e.checkRuns || []) {
    assert.ok(a.checkRuns.some(r => group.every(p => r.includes(p))), `no configured check runs ${JSON.stringify(group)}: ${JSON.stringify(a.checkRuns)}`);
  }
  for (const p of e.noCheckRunWith || []) {
    assert.ok(!a.checkRuns.some(r => r.includes(p)), `a configured check runs ${p}: ${JSON.stringify(a.checkRuns)}`);
  }
  if (e.stepsDir !== undefined) assert.equal(a.stepsDir, e.stepsDir, 'acceptance steps directory');
  if (e.noQualified) {
    assert.ok(!/\bqualified\b/i.test(a.stdout.replace(/not qualified/gi, '')), `stdout reports qualified: ${a.stdout}`);
  }
  if (e.preserved) {
    for (const p of Object.keys(a.input)) assert.equal(a.files[p], a.input[p], `${p} was changed or removed by Init`);
  }
  for (const p of e.absent || []) assert.equal(a.exists[p], false, `${p} exists after Init`);
  if (e.commitFiles !== undefined) assert.deepStrictEqual(a.commitFiles, e.commitFiles, 'files of the Init commit');
  if (e.headUnchanged !== undefined) assert.equal(a.headUnchanged, e.headUnchanged, 'HEAD unchanged');
  if (e.statusClean) assert.equal(a.status, '', 'git status after Init');
}

const COUNTER = 'class Counter { constructor() { this.n = 0; } inc() { return ++this.n; } reset() { this.n = 0; return this.n; } }\nmodule.exports = {Counter};\n';
const REPLAY = [
  "const fs = require('node:fs');",
  "const path = require('node:path');",
  "const {Counter} = require('../src/counter.js');",
  "const paths = JSON.parse(fs.readFileSync(path.join(__dirname, 'paths.json'), 'utf8'));",
  "for (const name of ['inc-twice-then-reset']) {",
  "  if (!paths.some(p => p.name === name)) { console.error('omitted required path ' + name); process.exit(1); }",
  "}",
  "for (const p of paths) {",
  "  const c = new Counter();",
  "  const got = p.steps.map(s => c[s]());",
  "  if (JSON.stringify(got) !== JSON.stringify(p.expect)) { console.error('replay of ' + p.name + ' gave ' + JSON.stringify(got)); process.exit(1); }",
  "}",
  "console.log('replayed ' + paths.length + ' path(s)');",
  ''].join('\n');
const MODEL = 'module counter {\n  var n: int\n  action init = n\' = 0\n  action inc = n\' = n + 1\n  action reset = n\' = 0\n  action step = any { inc, reset }\n  val NonNegative = n >= 0\n}\n';
function fixture(name) {
  const files = {
    'README.md': '# Counter\n\nNavigation prose lives in spec/README.md.\n',
    'package.json': JSON.stringify({name: 'fixture', scripts: {test: 'node test.js', replay: 'node spec/replay.js'}}) + '\n',
    'test.js': 'process.exit(0);\n',
    'src/counter.js': COUNTER,
    'spec/README.md': '# Counter spec\n\nShort prose for navigation. Examples are in behavior.feature, the state model is model.qnt and the replay command replays its required paths.\n',
    'spec/behavior.feature': 'Feature: Counter\n  Scenario: Reset\n    When the counter is incremented twice\n    And the counter is reset\n    Then the counter is 0\n',
    'spec/steps/counter.js': "const {Given, When, Then} = require('@cucumber/cucumber');\nWhen('the counter is reset', function () {});\n",
    'spec/model.qnt': MODEL,
    'spec/paths.json': JSON.stringify([{name: 'inc-twice-then-reset', steps: ['inc', 'inc', 'reset'], expect: [1, 2, 0]}]) + '\n',
    'spec/replay.js': REPLAY,
  };
  const out = {files, noQuint: false, replay: REPLAY_COMMAND};
  switch (name) {
    case 'fresh': break;
    case 'fresh-no-replay':
      files['package.json'] = JSON.stringify({name: 'fixture', scripts: {test: 'node test.js'}}) + '\n';
      delete files['spec/replay.js']; delete files['spec/paths.json'];
      break;
    case 'fresh-no-quint-tool': out.noQuint = true; break;
    case 'fresh-bad-replay': files['src/counter.js'] = COUNTER.replace('reset() { this.n = 0; return this.n; }', 'reset() { return this.n; }'); break;
    case 'established':
      files['package.json'] = JSON.stringify({name: 'fixture', scripts: {test: 'node test.js', 'paths:check': 'node spec/replay.js'}}) + '\n';
      files['.kogen/project.yaml'] = "version: 1\ncommands:\n  setup: []\n  checks:\n    - name: unit\n      run: 'npm run test'\n  acceptance:\n    run: 'echo accepted'\n    steps_dir: 'spec/steps'\n";
      out.replay = ESTABLISHED_REPLAY_COMMAND;
      break;
    default: throw new Error('unknown fixture ' + name);
  }
  return out;
}

const driver = `package setup

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"

	"github.com/KogenAI/kogen-coordinator/project"
)

func ${TEST}(t *testing.T) {
	var in struct {
		Files   map[string]string
		NoQuint bool
		Exists  []string
	}
	if err := json.Unmarshal([]byte(os.Getenv("SPEC_REPLAY_INPUT")), &in); err != nil {
		t.Fatal(err)
	}
	f := initNewFx(t, true, initNothing())
	f.program("npm", "case \\"$*\\" in\\n  \\"ci --no-audit --no-fund\\") exit 0;;\\n  \\"run test\\") exec node test.js;;\\n  \\"run replay\\") exec node spec/replay.js;;\\n  \\"run paths:check\\") exec node spec/replay.js;;\\nesac\\nexit 3")
	f.program("node", "case \\"$1\\" in\\n  \\"$KOGEN_QUINT\\"|test.js|spec/replay.js) exec \\"$REAL_NODE\\" \\"$@\\";;\\nesac\\n[ -n \\"$KOGEN_ACCEPTANCE_REPORT\\" ] && echo '{}' > \\"$KOGEN_ACCEPTANCE_REPORT\\"\\nexit 0")
	f.env = append(f.env, "REAL_NODE="+os.Getenv("KOGEN_NODE"))
	if !in.NoQuint {
		f.tools.Quint = os.Getenv("KOGEN_QUINT")
	}
	for p, c := range in.Files {
		f.write(p, c)
	}
	f.commitAll("fixture")
	head := f.head()
	exit, out, stderr, err := f.run("")
	errText := ""
	if err != nil {
		errText = err.Error()
	}
	res := map[string]any{"exit": exit, "error": errText, "stdout": out, "stderr": stderr, "requests": len(f.requests()),
		"headUnchanged": f.head() == head, "status": f.dirtyPaths(), "input": in.Files, "checkRuns": []string{}, "stepsDir": "", "commitFiles": []string{}}
	files := map[string]any{}
	for p := range in.Files {
		if b, rerr := os.ReadFile(filepath.Join(f.repo, p)); rerr == nil {
			files[p] = string(b)
		} else {
			files[p] = nil
		}
	}
	res["files"] = files
	exists := map[string]bool{}
	for _, p := range in.Exists {
		exists[p] = f.exists(p)
	}
	res["exists"] = exists
	if f.head() != head {
		res["commitFiles"] = f.commitFiles()
	}
	if cfg, cerr := project.LoadConfig(f.repo); cerr == nil {
		runs := []string{}
		for _, c := range cfg.Checks {
			runs = append(runs, c.Run)
		}
		res["checkRuns"] = runs
		if cfg.Acceptance != nil {
			res["stepsDir"] = cfg.Acceptance.StepsDir
		}
	}
	data, err := json.Marshal(res)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(os.Getenv("SPEC_REPLAY_RESULT"), data, 0o600); err != nil {
		t.Fatal(err)
	}
}
`;

if (require.main === module) {
  const [flag, actualFile, expectedFile] = process.argv.slice(2);
  assert.equal(flag, '--observer', 'usage: --observer <actual.json> <expected.json>');
  const actual = JSON.parse(fs.readFileSync(actualFile, 'utf8'));
  const expected = JSON.parse(fs.readFileSync(expectedFile, 'utf8'));
  const rejects = a => { try { observe(a, expected); return false; } catch (err) { if (err.code !== 'ERR_ASSERTION') throw err; return true; } };
  if (Array.isArray(actual)) {
    if (actual.every(rejects)) { console.log('rejected'); process.exitCode = 1; } else console.log('accepted');
  } else if (rejects(actual)) { console.log('rejected'); process.exitCode = 1; } else console.log('accepted');
} else {
  const {Given, When, Then} = require('@cucumber/cucumber');
  let binary, workdir;
  Given(P + 'the Init driver is built against the real setup package', {timeout: 115000}, function () {
    assert.ok(process.env.KOGEN_NODE && process.env.KOGEN_QUINT, 'KOGEN_NODE and KOGEN_QUINT must be set for the Quint typecheck');
    if (binary) return;
    workdir = fs.mkdtempSync(path.join(os.tmpdir(), 'quint-spec-replay-setup-'));
    process.on('exit', () => fs.rmSync(workdir, {recursive: true, force: true}));
    for (const name of ['go.mod', 'go.sum', 'setup']) fs.cpSync(path.join(process.cwd(), name), path.join(workdir, name), {recursive: true});
    fs.writeFileSync(path.join(workdir, 'setup', 'quint_spec_replay_driver_test.go'), driver);
    const target = path.join(workdir, 'driver.test');
    const build = cp.spawnSync('go', ['test', '-c', '-o', target, './setup'], {cwd: workdir, encoding: 'utf8', timeout: 110000});
    assert.equal(build.status, 0, `go test -c ./setup failed with status ${build.status}: ${build.stdout}\n${build.stderr}`);
    binary = target;
  });
  When(P + 'Init runs on the {string} fixture', {timeout: 100000}, function (name) {
    const fx = fixture(name);
    const input = {Files: fx.files, NoQuint: fx.noQuint, Exists: ['features', 'features/steps/README.md']};
    const result = path.join(workdir, `result-${name}.json`);
    const run = cp.spawnSync(binary, ['-test.run', `^${TEST}$`, '-test.count=1'], {
      cwd: path.join(workdir, 'setup'), encoding: 'utf8', timeout: 90000,
      env: {...process.env, SPEC_REPLAY_INPUT: JSON.stringify(input), SPEC_REPLAY_RESULT: result},
    });
    assert.equal(run.status, 0, `${TEST} (${name}) outcome ${run.status}: ${run.stdout}\n${run.stderr}`);
    assert.ok(fs.existsSync(result), `${TEST} (${name}) wrote no result; it was absent, skipped or ran zero times: ${run.stdout}`);
    this.specReplay = JSON.parse(fs.readFileSync(result, 'utf8'));
    this.specReplayCommand = fx.replay;
  });
  Then(P + 'the Init results match:', function (text) {
    observe(this.specReplay, JSON.parse(text.split('$REPLAY').join(this.specReplayCommand)));
  });
}
