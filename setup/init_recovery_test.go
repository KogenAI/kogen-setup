package setup

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/KogenAI/kogen-coordinator/project"
)

func TestInitRefusesChangedFailedOutput(t *testing.T) {
	parallel(t)
	for _, changed := range []string{project.ConfigPath, project.ModelsPath, ".gitignore", initStepsReadmePath, "removed path", "removed all output", "added path", "hook edit"} {
		t.Run(changed, func(t *testing.T) {
			parallel(t)
			f := initNewFx(t, true, initNothing())
			f.write("README.md", "fixture\n")
			// A pre-existing, clean setup path must not be added to recovery later.
			if changed == "added path" {
				f.write(project.ModelsPath, project.ModelsTemplate())
			}
			f.commitAll("seed")
			hooks := strings.TrimSpace(f.git("config", "core.hooksPath"))
			hook := "#!/bin/sh\n"
			if changed == "hook edit" {
				hook += "echo '# hook edit' >> .kogen/project.yaml\n"
			}
			hook += "exit 1\n"
			if err := os.WriteFile(filepath.Join(hooks, "pre-commit"), []byte(hook), 0o755); err != nil {
				t.Fatal(err)
			}
			f.wantError("environment", "commit_failed", 3)
			if err := os.Remove(filepath.Join(hooks, "pre-commit")); err != nil {
				t.Fatal(err)
			}
			switch changed {
			case "removed path":
				if err := os.Remove(filepath.Join(f.repo, initStepsReadmePath)); err != nil {
					t.Fatal(err)
				}
			case "removed all output":
				for _, p := range []string{project.ConfigPath, project.ModelsPath, ".gitignore", initStepsReadmePath} {
					if err := os.Remove(filepath.Join(f.repo, p)); err != nil {
						t.Fatal(err)
					}
				}
			case "added path":
				f.write(project.ModelsPath, f.read(project.ModelsPath)+"# local edit\n")
			case "hook edit":
				// The failed hook's bytes must not have become the recovery baseline.
			default:
				f.write(changed, f.read(changed)+"# local edit\n")
			}
			f.write("other.txt", "unrelated staged work\n")
			f.git("add", "other.txt")
			head, status, staged := f.head(), f.dirtyPaths(), f.git("diff", "--cached", "--binary")
			files := map[string]string{}
			for _, p := range []string{project.ConfigPath, project.ModelsPath, ".gitignore", initStepsReadmePath} {
				if f.exists(p) {
					files[p] = f.read(p)
				}
			}
			requests := len(f.requests())
			f.wantError("environment", "init_recovery_mismatch", 5)
			if f.head() != head || f.dirtyPaths() != status || f.git("diff", "--cached", "--binary") != staged || len(f.requests()) != requests {
				t.Fatal("refusal changed repository state or requested discovery")
			}
			for p, want := range files {
				if f.read(p) != want {
					t.Fatalf("refusal rewrote %s", p)
				}
			}
			if changed == "removed path" && f.exists(initStepsReadmePath) {
				t.Fatal("refusal recreated removed output")
			}
		})
	}
}
