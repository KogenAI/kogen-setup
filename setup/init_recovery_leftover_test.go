package setup

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/KogenAI/kogen-coordinator/project"
)

func TestInitRequireRecoveryLeftoverPaths(t *testing.T) {
	for _, tc := range []struct {
		name     string
		paths    []string
		mismatch bool
	}{
		{"all", []string{project.ConfigPath, project.ModelsPath, ".gitignore"}, false},
		{"subset", []string{project.ConfigPath, ".gitignore"}, false},
		{"outside", []string{project.ConfigPath, ".gitignore", "features/steps/README.md"}, true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			root := t.TempDir()
			err := initRequireRecovery(root, tc.paths)
			if tc.mismatch {
				if err == nil || !strings.Contains(err.Error(), "init_recovery_mismatch") {
					t.Fatalf("got %v", err)
				}
			} else if err != nil {
				t.Fatal(err)
			}
		})
	}
}

func TestInitRequireRecoveryGitignoreMismatch(t *testing.T) {
	for _, unlisted := range []bool{false, true} {
		t.Run(map[bool]string{false: "edited", true: "unlisted"}[unlisted], func(t *testing.T) {
			root := t.TempDir()
			if err := os.MkdirAll(filepath.Join(root, ".kogen/local"), 0755); err != nil {
				t.Fatal(err)
			}
			if err := os.WriteFile(filepath.Join(root, ".gitignore"), []byte("edited"), 0644); err != nil {
				t.Fatal(err)
			}
			files := map[string][]byte{project.ConfigPath: []byte("config")}
			if !unlisted {
				files[".gitignore"] = []byte("original")
			}
			data, err := json.Marshal(initRecovery{Files: files})
			if err != nil {
				t.Fatal(err)
			}
			if err := os.WriteFile(filepath.Join(root, initRecoveryPath), data, 0600); err != nil {
				t.Fatal(err)
			}
			if err := os.WriteFile(filepath.Join(root, project.ConfigPath), []byte("config"), 0644); err != nil {
				t.Fatal(err)
			}
			err = initRequireRecovery(root, []string{project.ConfigPath, ".gitignore"})
			if err == nil || !strings.Contains(err.Error(), "init_recovery_mismatch") {
				t.Fatalf("got %v", err)
			}
		})
	}
}
