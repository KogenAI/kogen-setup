package generate

import (
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestNamedValidationAndFailure(t *testing.T) {
	for _, tc := range []struct {
		name, key, value, reason string
		ran                      bool
	}{
		{"blank", "build", "  ", "build", false},
		{"placeholder", "run", "echo {{other}}", "{{other}}", false},
		{"failure", "build", "exit 7", "build", true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			s, log := fixture(t)
			commands := map[string]string{
				"create": `mkdir {{app}}; echo create >> "$LOG"`,
				"build":  `echo build >> "$LOG"`,
				"test":   `echo test >> "$LOG"`,
				"run":    `echo run >> "$LOG"`,
			}
			commands[tc.key] = tc.value
			prefix := menu(t, func(w http.ResponseWriter, r *http.Request) {
				json.NewEncoder(w).Encode(map[string]any{"starting_points": []any{map[string]any{"commands": commands}}})
			})
			exit, path, err := Generate(s, "rust-cli", "app", "target", prefix)
			if exit != 1 || path != "" || err == nil || !strings.Contains(err.Error(), tc.reason) {
				t.Fatalf("result: %d %q %v", exit, path, err)
			}
			if tc.ran {
				data, err := os.ReadFile(log)
				if err != nil || string(data) != "create\n" {
					t.Fatalf("commands: %q %v", data, err)
				}
			} else {
				if _, err := os.Stat(log); !os.IsNotExist(err) {
					t.Fatalf("command ran: %v", err)
				}
				if _, err := os.Stat(filepath.Join(s.Cwd, "target")); !os.IsNotExist(err) {
					t.Fatalf("target created: %v", err)
				}
			}
		})
	}
}
