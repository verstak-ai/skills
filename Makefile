.PHONY: test-bench check-bb-plugin build validate check-bundles check-surface surface surface-asset check test hooks deps check-core check-api-paths lint format format-check typecheck build-js build-release check-js check-frozen pack-opencode

# Run the full CI gate locally: frontmatter contract + bundle sync + surface lint
# + the JS ladder (core boundary → lint → format → types → shipped outputs are a
# release build → the behavioural suites). Needs `make deps` once per clone.
# check-frozen joins once the first release has shipped the frozen outputs.
check: validate check-bundles check-surface check-core check-api-paths lint format-check typecheck check-js check-bb-plugin test test-bench

BB_PLUGIN := extensions/bb-verstak
check-bb-plugin:
	@node -e 'const p=require("./.bb/plugins.json").plugins.find((x)=>x.name==="verstak"); if(p?.source!=="./$(BB_PLUGIN)"||require("./$(BB_PLUGIN)/package.json").name!=="bb-plugin-verstak"){console.error("check-bb-plugin: .bb/plugins.json does not lead to the verstak plugin in $(BB_PLUGIN)");process.exit(1)}'
	@cd $(BB_PLUGIN) && npm ci --ignore-scripts --no-fund --no-audit
	@cd $(BB_PLUGIN) && npm run -s typecheck && npm test
	@if command -v bb >/dev/null 2>&1; then cd $(BB_PLUGIN) && bb plugin build; \
	else echo "bb unavailable, skipping plugin build"; fi

# The dev toolchain for js/ — typescript, esbuild, eslint, prettier, and the pi and
# OpenCode types the core is checked against. Nothing here ships: the outputs under
# skills/ and extensions/ are dependency-free single files. It lives in js/, never
# at the root: Claude Code runs `npm ci` on any plugin whose root carries a lockfile.
deps:
	@cd js && npm ci --no-fund --no-audit

# Validate every skill's frontmatter contract. Pure Node, no deps.
validate:
	@node scripts/validate-skills.mjs

# Verify the committed verstak.skill bundle matches skills/verstak/.
check-bundles:
	@bash scripts/check-bundles.sh

# Lint the corpus against the committed surface snapshot (offline, pure Node).
check-surface:
	@node scripts/check-surface.mjs

# The bridge core is the sibling delivery's, copied as is: it names no delivery
# (no Cyrillic, no product name, no L( — in text or path), and it matches the copy
# pinned in js/core.lock. Offline, pure Node.
check-core:
	@node scripts/check-core.mjs
	@node scripts/check-core-lock.mjs

# An api door's address lives only in the area modules of js/shared/api (offline, pure
# Node): a path of the api anywhere else in the shipped code fails.
check-api-paths:
	@node scripts/check-api-paths.mjs

# The EvoCode-Bench v2 runner's dry qualification (bench/evocode): mock models only, no paid calls.
test-bench:
	@node --test bench/evocode/tests/*.test.mjs
	@node bench/evocode/cli.mjs >/dev/null

# --- the JS ladder, over js/ (the single source of every shipped executable) ---
lint:
	@cd js && npm run -s lint

format:
	@cd js && npm run -s format

format-check:
	@cd js && npm run -s format:check

# Strict TypeScript over every source, the pi extension and the OpenCode plugin
# against their real types.
typecheck:
	@cd js && npm run -s typecheck

# The suites run against the dev build of js/ in dist/dev (js/tests/built.mjs),
# rebuilt first — the committed outputs are the release build. The shipped file
# claims Node 22 (it takes the global WebSocket); CI holds the run there.
# VERSTAK_BRIDGE_NO_UPDATE: under tests the bridge never aligns a real home and
# never asks for releases. VERSTAK_BRIDGE_NO_BROWSER, and `open`/`xdg-open` stubs first
# on PATH that record the call and fail the run: no bridge of the suite opens a sign-in
# page on the machine; reap-test-bridges then fails on any bridge left running.
# VERSTAK_ORCHESTRA_DEFAULT=0: this machine's bb or Orca must not switch a probe's daemon on
# (the orchestrator is on by default since 4.19.0; js/bridge/orchestra-default.ts).
# OPENCODE_CLIENT and BB_THREAD_ID are dropped: the harness run the suite is launched
# from is not the probes' own, and a bridge reads them as its seat's run.
test: build-js
	@stub=$$(mktemp -d); for b in open xdg-open; do \
	  printf '#!/bin/sh\necho "$$0 $$*" >> "%s/opened"\nexit 1\n' "$$stub" > "$$stub/$$b"; chmod +x "$$stub/$$b"; \
	done; \
	unset OPENCODE_CLIENT BB_THREAD_ID; \
	PATH="$$stub:$$PATH" VERSTAK_BRIDGE_NO_UPDATE=1 VERSTAK_BRIDGE_NO_BROWSER=1 VERSTAK_ORCHESTRA_DEFAULT=0 node --test --test-timeout=300000 js/tests/*.test.mjs; \
	s=$$?; node scripts/reap-test-bridges.mjs || s=1; \
	if [ -s "$$stub/opened" ]; then echo "make test: a browser was opened:" >&2; cat "$$stub/opened" >&2; s=1; fi; \
	rm -rf "$$stub"; exit $$s

# Build the shipped JS from js/ — the bridge (with daemon, watchdogs and doctor), the
# OpenCode plugin and the pi extension — as the dev build, into dist/dev (outside
# the index). Every install channel takes main, so the committed outputs are the
# release build, written by build-release (the release job, bundle-sync).
build-js:
	@node js/build.mjs

build-release:
	@VERSTAK_BUILD_CHANNEL=release node js/build.mjs
	@bash scripts/build-skills.sh

# The committed outputs are the release build: no dev mark, the bridge marked release,
# and every embedded VERSION equals the release-please stamp in js/delivery/version.ts;
# skills-manifest.json is skills/ as the release commits it (js/skills-manifest.mjs).
check-js:
	@node js/build.mjs --check

# The OpenCode npm archive over the committed (release) outputs: package/ with package.json,
# index.js and verstak-bridge.mjs, packed into dist/pack/verstak-opencode-<version>.tgz.
# The release job attaches it to the GitHub release and publishes it to npm.
pack-opencode:
	@node scripts/pack-opencode.mjs

# The lock on them: a branch other than the release job's leaves them as its base has them.
BASE ?= origin/main
check-frozen:
	@bash scripts/check-outputs-frozen.sh $(BASE)

# Refresh fixtures/surface.json from the asset nks-mcp tags on each release
# (verstak-v$(V) on the forge, read with fj): `make surface-asset V=0.121.0`.
FORGE ?= fj.lab.mirari.ru
surface-asset:
	@test -n "$(V)" || { echo "usage: make surface-asset V=<nks-mcp version>"; exit 2; }
	@d=$$(mktemp -d) && trap 'rm -rf "$$d"' EXIT && \
	  (cd "$$d" && fj -H $(FORGE) release asset download -r nks/nks-mcp verstak-v$(V) surface-verstak-en.json >/dev/null) && \
	  node scripts/export-surface.mjs --asset "$$d/surface-verstak-en.json"

# Fallback: refresh it from the live server (network + authorized grant).
surface:
	@node scripts/export-surface.mjs

# The dev build of the shipped JS, then the verstak.skill bundle and home/ from
# skills/verstak/ (the bundle carries the committed — release — outputs).
build: build-js
	@bash scripts/build-skills.sh

# Enable the repo's pre-commit hook (lint-staged, dev build, verstak.skill and home/).
hooks:
	@git config core.hooksPath .githooks
	@echo "core.hooksPath -> .githooks"
