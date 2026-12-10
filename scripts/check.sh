#!/bin/sh

output=$(mktemp) || exit 1
trap 'rm -f "$output"' 0
trap 'exit 1' HUP INT TERM

status=0
summary='check summary:'
for command do
	if sh -c "$command" >"$output" 2>&1; then
		result=PASS
	else
		result=FAIL
		status=1
		printf '== FAIL %s\n' "$command"
		cat "$output"
		printf '\n'
	fi
	summary="$summary
$result $command"
done

printf '%s\n' "$summary"
exit "$status"
