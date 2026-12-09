package generate

import (
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"github.com/KogenAI/kogen-loop/sys"
)

func TestGenerate(t *testing.T) {
	for _, credo := range []bool{false, true} {
		t.Run(map[bool]string{false: "without credo", true: "with credo"}[credo], func(t *testing.T) {
			s, log := fixture(t)
			if credo {
				s.Env = append(s.Env, "CREDO=1")
			}
			exit, path, err := Generate(s, "elixir-phoenix-liveview", "my_app", "target")
			if err != nil || exit != 0 {
				t.Fatalf("Generate: %d %v", exit, err)
			}
			want := "phx.new my_app --database postgres --install\nphx.gen.auth Accounts User users\nanswer=y\ndeps.get\nformat --check-formatted\ncompile --warnings-as-errors\n"
			if credo {
				want += "credo --strict\n"
			}
			want += "test\n"
			data, err := os.ReadFile(log)
			if err != nil || string(data) != want {
				t.Fatalf("commands: %q, %v; want %q", data, err, want)
			}
			for _, env := range []string{"dev", "test"} {
				data, err := os.ReadFile(filepath.Join(path, "config", env+".exs"))
				if err != nil {
					t.Fatal(err)
				}
				for _, part := range []string{`System.get_env("PGHOST", "localhost")`, `String.to_integer(System.get_env("PGPORT", "5432"))`} {
					if !strings.Contains(string(data), part) {
						t.Errorf("config lacks %s: %s", part, data)
					}
				}
			}
			cmd := exec.Command("git", "rev-list", "--count", "HEAD")
			cmd.Dir = path
			if out, err := cmd.CombinedOutput(); err != nil || string(out) != "1\n" {
				t.Fatalf("commits: %s %v", out, err)
			}
		})
	}
}

func TestRefusals(t *testing.T) {
	for _, tc := range []struct {
		name, stack, app string
		nonempty         bool
	}{
		{"stack", "other", "app", false},
		{"name", "elixir-phoenix-liveview", "Bad; name", false},
		{"nonempty", "elixir-phoenix-liveview", "app", true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			s, log := fixture(t)
			target := filepath.Join(s.Cwd, "target")
			if tc.nonempty {
				if err := os.Mkdir(target, 0o755); err != nil {
					t.Fatal(err)
				}
				if err := os.WriteFile(filepath.Join(target, "keep"), []byte("keep"), 0o644); err != nil {
					t.Fatal(err)
				}
			}
			exit, path, err := Generate(s, tc.stack, tc.app, target)
			if exit != 2 || path != "" || err == nil {
				t.Fatalf("result: %d %q %v", exit, path, err)
			}
			if _, err := os.Stat(log); !os.IsNotExist(err) {
				t.Fatalf("command ran: %v", err)
			}
			if !tc.nonempty {
				if _, err := os.Stat(target); !os.IsNotExist(err) {
					t.Fatalf("target created: %v", err)
				}
			}
		})
	}
}

func TestMissingConfigLineFailsBeforeChecks(t *testing.T) {
	s, log := fixture(t)
	s.Env = append(s.Env, "NO_HOST=1")
	exit, _, err := Generate(s, "elixir-phoenix-liveview", "app", "target")
	if exit != 1 || err == nil || !strings.Contains(err.Error(), "hostname") {
		t.Fatalf("result: %d %v", exit, err)
	}
	data, _ := os.ReadFile(log)
	if strings.Contains(string(data), "format") {
		t.Fatal("checks ran after invalid config")
	}
	if _, err := os.Stat(filepath.Join(s.Cwd, "target", "app", ".git")); !os.IsNotExist(err) {
		t.Fatal("git initialized")
	}
}

func fixture(t *testing.T) (*sys.Session, string) {
	t.Helper()
	root := t.TempDir()
	bin := filepath.Join(root, "bin")
	if err := os.Mkdir(bin, 0o755); err != nil {
		t.Fatal(err)
	}
	script := `#!/bin/sh
printf '%s\n' "$*" >> "$LOG"
case "$1" in
phx.new)
 mkdir -p "$2/config"
 echo '[]' > "$2/mix.exs"
 if [ -n "$CREDO" ]; then echo '{:credo, "~> 1.7"}' >> "$2/mix.exs"; fi
 for env in dev test; do
  if [ -n "$NO_HOST" ]; then echo '  hostname: "localhost_extra",'; else echo '  hostname: "localhost",'; fi > "$2/config/$env.exs"
 done
 ;;
phx.gen.auth)
 read -r answer
 echo "answer=$answer" >> "$LOG"
 ;;
esac
`
	if err := os.WriteFile(filepath.Join(bin, "mix"), []byte(script), 0o755); err != nil {
		t.Fatal(err)
	}
	log := filepath.Join(root, "commands")
	env := append(os.Environ(), "PATH="+bin+":"+os.Getenv("PATH"), "LOG="+log,
		"GIT_AUTHOR_NAME=Test", "GIT_AUTHOR_EMAIL=test@example.com", "GIT_COMMITTER_NAME=Test", "GIT_COMMITTER_EMAIL=test@example.com")
	s := sys.NewWith(env, root)
	s.Stdout, s.Stderr = io.Discard, io.Discard
	return s, log
}

func TestGenerateIgnoresInheritedGitRepository(t *testing.T) {
	s, _ := fixture(t)
	other := filepath.Join(s.Cwd, "other")
	if err := os.Mkdir(other, 0755); err != nil {
		t.Fatal(err)
	}
	cmd := exec.Command("git", "init", other)
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("git init: %s %v", out, err)
	}
	s.Env = append(s.Env, "GIT_DIR="+filepath.Join(other, ".git"), "GIT_WORK_TREE="+other)
	exit, path, err := Generate(s, "elixir-phoenix-liveview", "app", "target")
	if exit != 0 || err != nil {
		t.Fatalf("Generate: %d %v", exit, err)
	}
	cmd = exec.Command("git", "-C", path, "rev-list", "--count", "HEAD")
	if out, err := cmd.CombinedOutput(); err != nil || string(out) != "1\n" {
		t.Fatalf("generated commit: %s %v", out, err)
	}
	cmd = exec.Command("git", "-C", other, "rev-parse", "--verify", "HEAD")
	if out, err := cmd.CombinedOutput(); err == nil {
		t.Fatalf("unexpected commit in other repository: %s", out)
	}
}
