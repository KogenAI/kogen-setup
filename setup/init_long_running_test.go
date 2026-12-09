package setup

import (
	"encoding/json"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
)

func TestInitValidateLongRunning(t *testing.T) {
	for _, command := range []string{"kubectl port-forward svc/db 5432:5432", "kubectl logs -f web", "kubectl logs web --follow", "docker logs web -f", "docker logs --follow web", "journalctl -u app -f", "journalctl --follow -u app", "watch ls", "cd ops && kubectl logs -f web", "cd ops && watch ls", "echo ready; docker logs web --follow", "false || journalctl -u app -f", "echo ready | kubectl port-forward svc/db 5432:5432", `nodemon --exec "npm test"`, "ptw", "watchexec -e go -- go test", "cargo watch -x test", "vitest watch", "npx vitest watch", "echo ready && npx vitest watch", "echo ready; ptw", "false || cargo watch -x test", "echo ready | watchexec", "jest --watchAll", "npx jest --watch", "vitest -w", "mocha --watch", "tsc --watch", "mix test --watch", "mix test.watch", "mix phx.server", "npm start", "npm run dev", "npm run serve", "yarn start", "yarn dev", "pnpm dev", "rails server", "rails s", "flask run", "python -m http.server", "python3 -m http.server", "python manage.py runserver", "python3 manage.py runserver", "php artisan serve", "php -S localhost:8000", "cd public && php -S localhost:8000", "echo ready; python3 -m http.server", "false || python manage.py runserver", "echo ready | php artisan serve", "docker compose up", "docker-compose up", "tail -f log.txt", "sleep 61", "sleep 2m", "sleep 1h", "sleep 1d", "echo ok; npm start", "echo ok && npm start", "false || npm start", "npm start | cat", "next dev", "ng serve", "webpack serve --mode development", "vite dev", "vite serve", "vite preview", "cd web && vite preview", "echo ready | next dev", "nuxt dev", "astro dev", "gatsby develop --host", "hugo server -D", "hugo serve", "jekyll serve", "ember serve", "remix dev", "cd site && hugo server -D", "uvicorn app:app --port 8000", "gunicorn app.wsgi", "hypercorn app:app", "daphne app.asgi:application", "fastapi dev main.py", "fastapi run main.py", "python -m uvicorn app:app", "python3 -m uvicorn app:app", "python -m flask run", "python3 -m flask run", "cd api && hypercorn app:app", "echo ready; gunicorn app.wsgi", "false || fastapi run main.py", "echo ready | uvicorn app:app"} {
		t.Run(command, func(t *testing.T) {
			_, problems := Validate(map[string]any{"checks": initCheckList("a", command)}, InitContext{})
			want := "check a (" + command + ") does not exit on its own (watch or server mode); use a command that runs once"
			if !slicesContain(problems, want) {
				t.Fatalf("problems: %q", problems)
			}
		})
	}
	for _, command := range []string{"kubectl get pods", "kubectl logs web", "docker logs web", "journalctl -n 5", "echo watch", "cargo test", "python manage.py test", "python3 manage.py test", "php artisan test", "php -l index.php", "echo php -S", "echo watchexec", "npx vitest run", "npm run build", "docker compose up -d", "docker-compose up --detach", "sleep 59", "sleep 60", "sleep 1m", "jest --watchman", "echo npm run dev", "echo jest --watch", "cat | npm start", "prettier --watch .", "next build", "ng build", "ng test", "webpack --mode production", "vite build", "echo next dev", "nuxt build", "astro build", "gatsby build", "hugo --minify", "jekyll build", "ember test", "remix build", "echo nuxt dev", "pytest", "python -m pytest", "echo uvicorn app:app", "pip show gunicorn"} {
		t.Run(command, func(t *testing.T) {
			_, problems := Validate(map[string]any{"checks": initCheckList("a", command)}, InitContext{})
			for _, p := range problems {
				if strings.Contains(p, "does not exit on its own") {
					t.Fatalf("problems: %q", problems)
				}
			}
		})
	}
	for _, command := range []string{"tsc --watch", "npx jest --watch", "npm run dev", "mix phx.server", "echo ok && npm start", "sleep 2m"} {
		t.Run("fix "+command, func(t *testing.T) {
			_, problems := Validate(map[string]any{"fix": []any{command, "prettier --write ."}}, InitContext{})
			want := []string{"fix command " + command + " does not exit on its own (watch or server mode); use a command that runs once"}
			if command == "npx jest --watch" {
				want = append([]string{"fix command " + command + " runs tests or linting; put it in checks"}, want...)
			}
			if !reflect.DeepEqual(problems, want) {
				t.Fatalf("problems: %q", problems)
			}
		})
	}
	for _, role := range []string{"setup", "fix"} {
		for _, command := range []string{"kubectl port-forward svc/db 5432:5432", "kubectl logs -f web", "kubectl logs web --follow", "docker logs web -f", "docker logs --follow web", "journalctl -u app -f", "journalctl --follow -u app", "watch ls", "cd ops && kubectl logs -f web", "cd ops && watch ls", "echo ready; docker logs web --follow", "false || journalctl -u app -f", "echo ready | kubectl port-forward svc/db 5432:5432", `nodemon --exec "npm test"`, "ptw", "watchexec -e go -- go test", "cargo watch -x test", "vitest watch", "npx vitest watch", "echo ready && npx vitest watch", "python3 -m http.server", "python manage.py runserver", "python3 manage.py runserver", "php artisan serve", "php -S localhost:8000", "cd public && php -S localhost:8000", "next dev", "ng serve", "webpack serve --mode development", "vite dev", "vite serve", "vite preview", "cd web && vite preview", "nuxt dev", "astro dev", "gatsby develop", "hugo server", "hugo serve", "jekyll serve", "ember serve", "remix dev", "cd site && hugo server -D", "uvicorn app:app --port 8000", "gunicorn app.wsgi", "hypercorn app:app", "daphne app.asgi:application", "fastapi dev main.py", "fastapi run main.py", "python -m uvicorn app:app", "python3 -m uvicorn app:app", "python -m flask run", "python3 -m flask run", "cd api && hypercorn app:app", "echo ready; gunicorn app.wsgi", "false || fastapi run main.py", "echo ready | uvicorn app:app"} {
			t.Run(role+" "+command, func(t *testing.T) {
				_, problems := Validate(map[string]any{role: []any{command}}, InitContext{})
				want := role + " command " + command + " does not exit on its own (watch or server mode); use a command that runs once"
				if !slicesContain(problems, want) {
					t.Fatalf("problems: %q", problems)
				}
			})
		}
	}
	_, problems := Validate(map[string]any{"fix": []any{"prettier --write .", "prettier --watch ."}, "setup": []any{"prettier --watch ."}}, InitContext{})
	if len(problems) != 0 {
		t.Fatalf("problems: %q", problems)
	}
	_, problems = Validate(map[string]any{"setup": []any{"npm run dev", "npm ci", "docker compose up -d"}, "fix": []any{"npm run dev"}}, InitContext{})
	want := []string{
		"setup command npm run dev does not exit on its own (watch or server mode); use a command that runs once",
		"fix command npm run dev does not exit on its own (watch or server mode); use a command that runs once",
	}
	if !reflect.DeepEqual(problems, want) {
		t.Fatalf("problems: %q", problems)
	}
}

func slicesContain(list []string, value string) bool {
	for _, s := range list {
		if s == value {
			return true
		}
	}
	return false
}

func TestInitCorrectsLongRunningBeforeVerification(t *testing.T) {
	marker := filepath.Join(t.TempDir(), "ran")
	command := "npm run dev; touch " + marker
	f := initNewFx(t, true, initSubmit(map[string]any{"checks": initCheckList("a", command)}), initNothing())
	f.write("README.md", "notes\n")
	f.commitAll("notes")
	exit, _, _, err := f.run("")
	if err != nil || exit != 0 {
		t.Fatalf("exit %d, error %v", exit, err)
	}
	requests := f.requests()
	if len(requests) != 2 {
		t.Fatalf("requests: %d", len(requests))
	}
	body, _ := json.Marshal(requests[1])
	if !strings.Contains(string(body), "check a ("+command+") does not exit on its own") {
		t.Fatalf("correction: %s", body)
	}
	if checks := f.config().Checks; len(checks) != 0 {
		t.Fatalf("checks: %v", checks)
	}
	if _, err := os.Stat(marker); !os.IsNotExist(err) {
		t.Fatalf("marker stat: %v", err)
	}
}

func TestInitCorrectsLongRunningFixBeforeVerification(t *testing.T) {
	marker := filepath.Join(t.TempDir(), "ran")
	watch := "tsc --watch; touch " + marker
	checks := initCheckList("readme", "grep -qx '# notes' README.md")
	f := initNewFx(t, true,
		initSubmit(map[string]any{"fix": []any{watch}, "checks": checks}),
		initSubmit(map[string]any{"fix": []any{"prettier --write ."}, "checks": checks}))
	f.write("README.md", "# notes\n")
	f.commitAll("notes")
	f.program("prettier", "exit 0")
	exit, _, _, err := f.run("")
	if err != nil || exit != 0 {
		t.Fatalf("exit %d, error %v", exit, err)
	}
	requests := f.requests()
	if len(requests) != 2 {
		t.Fatalf("requests: %d", len(requests))
	}
	body, _ := json.Marshal(requests[1])
	if !strings.Contains(string(body), "fix command "+watch+" does not exit on its own") {
		t.Fatalf("correction: %s", body)
	}
	if fix := f.config().Fix; !reflect.DeepEqual(fix, []string{"prettier --write ."}) {
		t.Fatalf("fix: %v", fix)
	}
	if _, err := os.Stat(marker); !os.IsNotExist(err) {
		t.Fatalf("marker stat: %v", err)
	}
}
