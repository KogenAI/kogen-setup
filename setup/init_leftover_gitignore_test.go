package setup

import (
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"

	"github.com/KogenAI/kogen-coordinator/project"
)

func TestInitLeftoverGitignoreWithoutRecovery(t *testing.T) {
	for _, symlink := range []bool{false, true} {
		t.Run(map[bool]string{false: "commit", true: "symlink"}[symlink], func(t *testing.T) {
			f := initNewFx(t, false)
			f.write("README.md", "seed\n")
			f.commitAll("seed")
			f.write(project.ConfigPath, "version: 1\ncommands:\n  setup: []\n  fix: []\n  checks:\n    - name: test\n      run: 'true'\n  acceptance:\n    run: 'x'\n    steps_dir: features/steps\nprotect: []\n")
			f.write(project.ModelsPath, project.ModelsTemplate())
			if symlink {
				outside := filepath.Join(t.TempDir(), "outside")
				if err := os.WriteFile(outside, []byte("outside\n"), 0644); err != nil {
					t.Fatal(err)
				}
				if err := os.Symlink(outside, filepath.Join(f.repo, ".gitignore")); err != nil {
					t.Fatal(err)
				}
				head, status := f.head(), f.dirtyPaths()
				f.wantError("environment", "symlink_target", 5)
				content, err := os.ReadFile(outside)
				if err != nil || string(content) != "outside\n" || f.head() != head || f.dirtyPaths() != status {
					t.Fatal("symlink refusal changed state")
				}
				if target, err := os.Readlink(filepath.Join(f.repo, ".gitignore")); err != nil || target != outside {
					t.Fatal("symlink changed")
				}
				return
			}
			f.write(".gitignore", "build/\n")
			files := map[string]string{}
			for _, p := range []string{project.ConfigPath, project.ModelsPath, ".gitignore"} {
				files[p] = f.read(p)
			}
			f.write("other.txt", "staged\n")
			f.git("add", "other.txt")
			staged, head := f.git("diff", "--cached", "--binary"), f.head()
			f.mustRun()
			if strings.TrimSpace(f.git("rev-parse", "HEAD^")) != head || !reflect.DeepEqual(f.commitFiles(), []string{".gitignore", project.ModelsPath, project.ConfigPath}) {
				t.Fatalf("unexpected commit %v", f.commitFiles())
			}
			for p, want := range files {
				if f.read(p) != want || f.git("show", "HEAD:"+p) != want {
					t.Fatalf("changed %s", p)
				}
			}
			if f.git("diff", "--cached", "--binary") != staged || len(f.requests()) != 0 {
				t.Fatal("staged work changed or discovery requested")
			}
		})
	}
}
