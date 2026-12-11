package setup

import (
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"github.com/KogenAI/kogen-coordinator/project"
)

func TestInitCommitsHandWrittenKogenConfigurationFiles(t *testing.T) {
	parallel(t)
	f := initNewFx(t, false)
	f.write("README.md", "fixture\n")
	f.commitAll("seed")
	head := f.head()
	config := "version: 1\ncommands:\n  setup: []\n  fix: []\n  checks:\n    - name: test\n      run: 'true'\n  acceptance:\n    run: 'true'\n    steps_dir: features/steps\nprotect: []\n"
	models := project.ModelsTemplate()
	f.write(project.ConfigPath, config)
	f.write(project.ModelsPath, models)
	f.write("other.txt", "staged work\n")
	f.git("add", "other.txt")
	staged := f.git("diff", "--cached", "--binary")
	f.mustRun()
	if f.head() == head || strings.TrimSpace(f.git("rev-parse", "HEAD^")) != head || f.subject() != "Add Kogen configuration" {
		t.Fatal("expected exactly one configuration commit")
	}
	if got := f.commitFiles(); !slices.Equal(got, []string{project.ModelsPath, project.ConfigPath}) {
		t.Fatalf("commit files: %v", got)
	}
	if f.read(project.ConfigPath) != config || f.read(project.ModelsPath) != models || f.git("diff", "--cached", "--binary") != staged || len(f.requests()) != 0 {
		t.Fatal("Init changed the input files, staged work, or requested discovery")
	}
	newHead := f.head()
	out, _ := f.mustRun()
	if !strings.Contains(out, "already initialized") || f.head() != newHead || f.git("diff", "--cached", "--binary") != staged || len(f.requests()) != 0 {
		t.Fatal("repeat Init did not report initialization without changes")
	}
}

func TestInitRefusesHandWrittenModelsSymlink(t *testing.T) {
	parallel(t)
	f := initNewFx(t, false)
	f.write("README.md", "fixture\n")
	f.commitAll("seed")
	head := f.head()
	f.write(project.ConfigPath, "version: 1\ncommands:\n  setup: []\n  fix: []\n  checks: []\n")
	f.write("lineup.yaml", project.ModelsTemplate())
	if err := os.Symlink(filepath.Join(f.repo, "lineup.yaml"), filepath.Join(f.repo, project.ModelsPath)); err != nil {
		t.Fatal(err)
	}
	f.wantError("environment", "symlink_target", 5)
	if f.head() != head || f.read("lineup.yaml") != project.ModelsTemplate() {
		t.Fatal("Init committed a models symlink or changed its target")
	}
}
