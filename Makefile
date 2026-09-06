# Local build and test. The canonical runner is npm; this Makefile is thin
# orchestration so the delivery gate has one name across the fleet.

.PHONY: gate test hooks

# The delivery gate: what scripts/hooks/pre-push must see green before a push
# to master is allowed, and what CI runs on master and on inbound PRs.
gate: test

test:
	npm test

# Once per clone. A relative core.hooksPath resolves against the worktree the
# push runs from, so one setting covers every `git worktree`.
hooks:
	git config core.hooksPath scripts/hooks
	@echo "core.hooksPath=$$(git config core.hooksPath)"
