package setup

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"slices"

	"github.com/KogenAI/kogen-coordinator/git"
	"github.com/KogenAI/kogen-coordinator/project"
	"github.com/KogenAI/kogen-loop/sys"
)

const initRecoveryPath = ".kogen/local/init-recovery.json"

// The record is captured before Git runs hooks, never from their output.
// Byte slices keep the exact file contents (including non-UTF-8 bytes) in JSON.
type initRecovery struct {
	Files map[string][]byte `json:"files"`
}

func initRecordRecovery(repo *git.Repo, paths []string) error {
	dirty, err := repo.ChangedPaths(paths...)
	if err != nil {
		return err
	}
	record := initRecovery{Files: make(map[string][]byte, len(dirty))}
	for _, p := range dirty {
		content, err := os.ReadFile(filepath.Join(repo.Dir, p))
		if err != nil {
			return err
		}
		record.Files[p] = content
	}
	if err := initRefuseSymlinks(repo.Dir, []string{initRecoveryPath}); err != nil {
		return err
	}
	data, err := json.Marshal(record)
	if err != nil {
		return err
	}
	file := filepath.Join(repo.Dir, initRecoveryPath)
	if err := os.MkdirAll(filepath.Dir(file), 0o755); err != nil {
		return err
	}
	return os.WriteFile(file, data, 0o600)
}

func initRequireRecovery(root string, dirty []string) error {
	refuse := func() error {
		return sys.Fail("environment", "init_recovery_mismatch", "cannot retry Init: failed-Init recovery is missing or does not match the uncommitted setup paths and contents; leave these edits aside before running Init again", 5)
	}
	file := filepath.Join(root, initRecoveryPath)
	data, err := os.ReadFile(file)
	if os.IsNotExist(err) {
		if _, statErr := os.Lstat(file); os.IsNotExist(statErr) {
			for _, p := range dirty {
				if p != project.ConfigPath && p != project.ModelsPath && p != ".gitignore" {
					return refuse()
				}
			}
			return initRefuseSymlinks(root, dirty)
		}
	}
	if err != nil {
		return refuse()
	}
	var record initRecovery
	if json.Unmarshal(data, &record) != nil || len(record.Files) != len(dirty) {
		return refuse()
	}
	if err := initRefuseSymlinks(root, dirty); err != nil {
		return err
	}
	for p, want := range record.Files {
		if !slices.Contains(dirty, p) {
			return refuse()
		}
		content, err := os.ReadFile(filepath.Join(root, p))
		if err != nil || !bytes.Equal(content, want) {
			return refuse()
		}
	}
	return nil
}
