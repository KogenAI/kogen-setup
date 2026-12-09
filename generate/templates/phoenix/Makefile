.PHONY: check
.NOTPARALLEL:
check:
	mix format --check-formatted
	MIX_ENV=test mix compile --warnings-as-errors
	@if grep -Eq ':credo([^[:alnum:]_]|$$)' mix.exs; then mix credo --strict; fi
	mix test
