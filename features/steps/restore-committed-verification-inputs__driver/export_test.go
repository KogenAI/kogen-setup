//go:build exportacceptance

package setup

import (
	"encoding/json"
	"fmt"
	"os"
	"strings"
	"testing"
)

// TestExportIgnoredAcceptance runs Init on a repository whose tracked files are marked
// export-ignore and have uncommitted edits, then prints one EXPORT_RESULT line.
func TestExportIgnoredAcceptance(t *testing.T) {
	if os.Getenv("EXPORT_ACCEPTANCE") != "1" {
		return
	}
	const bulk = 800
	check := `test "$(cat ignored-input.txt)" = committed && test "$(ls bulk | wc -l)" = 800 && test -z "$(grep -L '^committed$' bulk/*.txt)"`
	f := initNewFx(t, true, initSubmit(map[string]any{"setup": []any{}, "fix": []any{}, "checks": initCheckList("export-ignored", check), "protect": []any{}}), initNothing())
	f.write(".gitattributes", "ignored-input.txt export-ignore\nbulk/** export-ignore\n")
	f.write("ignored-input.txt", "committed\n")
	for i := 0; i < bulk; i++ {
		f.write(fmt.Sprintf("bulk/restore-committed-verification-input-%04d.txt", i), "committed\n")
	}
	f.commitAll("fixture")
	f.write("ignored-input.txt", "edited\n")
	for i := 0; i < bulk; i++ {
		f.write(fmt.Sprintf("bulk/restore-committed-verification-input-%04d.txt", i), "edited\n")
	}
	exit, out, errs, err := f.run("")
	detail := ""
	if err != nil {
		detail = err.Error()
	}
	cfg, _ := os.ReadFile(f.repo + "/.kogen/project.yaml")
	edited := 0
	for i := 0; i < bulk; i++ {
		if f.read(fmt.Sprintf("bulk/restore-committed-verification-input-%04d.txt", i)) == "edited\n" {
			edited++
		}
	}
	b, _ := json.Marshal(map[string]any{
		"exit": exit, "error": detail, "output": out + errs,
		"kept":        strings.Contains(string(cfg), "export-ignored"),
		"inputOnDisk": f.read("ignored-input.txt"), "bulkEditedOnDisk": edited,
	})
	fmt.Println("EXPORT_RESULT=" + string(b))
}
