# Entropy audit — marcelocantos.github.io

Date: 2026-08-22
Mode: full (entropy + explicit hygiene validation)
Auditor: entropy-audit owner (this repository only)

## Executive summary

- **Snapshot:** `/Users/marcelo/work/github.com/marcelocantos/marcelocantos.github.io`
  - Branch: `master` (tracks `origin/master`)
  - HEAD: `a9bf5e0dc8331bb17c965f20802f57ed47216578` (`a9bf5e0 Test oriented cross product flips under LHS`)
  - Initial dirty state: **clean** (`git status --porcelain=v1 -b` showed only `## master...origin/master`)
  - Date: 2026-08-22
- **Scope:** the whole repository (~2k lines: static GitHub Pages demos, shared Three.js shell, Python CLI, Node unit tests). No `AGENTS.md` / `CLAUDE.md` in-repo.
- **Exclusions:** `.git/`; audit-created `scripts/__pycache__/` (global-gitignored; not source). No vendored, generated-but-uncommitted, or fixture trees exist.
- **Headline mechanism:** a small, directional content-vs-shell architecture is sound, but **identity and runtime are copied** (demo metadata in two modules, Three.js import maps per HTML file) while **the owner-visible WebGL path has no standing oracle** — Pages deploys `master` with no CI, and unit tests cover only `shared/math.js`.
- **Highest-consequence findings:** ENT-001 (no shipped-path gate for shell/layout/release), ENT-002 (catalog vs live copy already disagree), ENT-003 (unhashed CDN Three.js replicated per demo).
- **Unverified residue:** headed browser/layout behaviour; whether jsDelivr `three@0.172.0` has known CVEs; GitHub Dependabot/code-scanning APIs were unauthorized (403/404), so scanner posture is unknown beyond “not configured in-repo.”

## Scope and exclusions

**In scope (read and/or executed):**

| Path | Role |
|---|---|
| `index.html` | Committed catalog (CLI-generated) |
| `demos/*/meta.json`, `content.js`, `index.html` | Two live demos |
| `shared/{math,shapes,shell}.js`, `shared/shell.css` | Shell / math / drawing |
| `scripts/demos` | Stage + publish CLI |
| `tests/math.test.mjs`, `package.json`, `README.md`, `.nojekyll` | Tests and docs |
| GitHub Pages settings, workflows API, license, branch protection | SDLC |

**Excluded / absent:**

- No `node_modules/`, lockfile, or npm dependencies (Three.js is CDN).
- No `.github/workflows/` in git; GitHub-hosted `pages-build-deployment` is platform-owned.
- No `docs/audits/` prior reports (this is the first).
- Language companions: JavaScript/HTML/CSS (web), Python CLI. No Go/C++/Rust/SQL. `bash.md` not applicable (CLI is Python). Read `web-development.md`, `journeys.md`, `python.md` before judging those surfaces.

## Commands run

| Command | Version / notes | Exit | Shipped vs auxiliary | Result / limitation |
|---|---|---|---|---|
| `git rev-parse --abbrev-ref HEAD` | git | 0 | provenance | `master` |
| `git rev-parse HEAD` | git | 0 | provenance | `a9bf5e0dc8331bb17c965f20802f57ed47216578` |
| `git status --porcelain=v1 -b` | git | 0 | provenance | clean, `## master...origin/master` |
| `git log --stat --format='%h %ad %s' --date=short` | git | 0 | history | 11 commits; architecture landed in `#3`; layout/`|a×b|` defects in later commits |
| `node --version` | Node | 0 | tool | `v26.7.0` |
| `npm --version` | npm | 0 | tool | `11.19.0` |
| `python3 --version` | CPython | 0 | tool | `Python 3.13.0` (`/Users/marcelo/.py/bin/python3`) |
| `node --test tests/**/*.test.mjs` | Node test runner | 0 | **shipped path** (`tests/` import `../shared/math.js`) | 15 pass, 0 fail, ~50ms |
| `npm test` | package.json `test` | 0 | **shipped path** | same 15/15 |
| `python3 -m py_compile scripts/demos` | CPython 3.13.0 | 0 | auxiliary syntax | created ignored `__pycache__`; did not execute CLI |
| `python3 scripts/demos --help` | CLI | 0 | **shipped path** | subcommands: serve, list, new, catalog, publish |
| `python3 scripts/demos list` | CLI | 0 | **shipped path** | `coordinate-systems`, `cross-product` |
| `python3 scripts/demos publish cross-product --dry-run` | CLI | 0 | **shipped path** (no git write) | would stage `demos/cross-product/` + `index.html` |
| `python3 scripts/demos publish no-such-demo --dry-run` | CLI | 1 | **shipped path** | `no demo directory: …/demos/no-such-demo` |
| `gh repo view --json …` | gh | 0 | remote metadata | public; `licenseInfo: null`; default branch `master` |
| `gh api repos/marcelocantos/marcelocantos.github.io/pages` | gh | 0 | **shipped deploy** | `status: built`, `source.branch: master`, `path: /`, `https_enforced: true`, `build_type: legacy` |
| `gh api …/actions/workflows` | gh | 0 | deploy | only `dynamic/pages/pages-build-deployment` (GitHub Pages, not a test gate) |
| `gh api …/branches/master/protection` | gh | 0 (HTTP 404 body) | governance | `Branch not protected` |
| `gh api …/vulnerability-alerts` | gh | 1 | security | “Vulnerability alerts are disabled” |
| `gh api …/dependabot/alerts` | gh | 1 | security | 403; Dependabot alerts disabled / missing `admin:repo_hook` |
| `gh api …/code-scanning/alerts` | gh | 1 | security | 404 `no analysis found` |
| `gh issue list --limit 10` | gh | 0 | governance | empty |
| HTTPS GET `https://marcelocantos.github.io/` | live Pages | 200 | **shipped path** | catalog copy matches `meta.json`, not `content.js` `meta` |
| HTTPS GET demo index HTML | live Pages | 200 | **shipped path** (no JS) | titles are static `<title>` only; import maps present; **did not execute modules** |
| `~/.claude/skills/hygiene/hygiene_check.py` | hygiene skill | 1 | auxiliary | `FileNotFoundError: …/hygiene.yaml` — posture undeclared |

**Not run (residue):** headed Playwright / layout measurement; `scripts/demos catalog` (would rewrite `index.html`); `scripts/demos serve` + interaction; clone detector (none configured; repo too small for a new install).

## Observed architecture

```
Browser (GitHub Pages, master/)
  index.html  ←  scripts/demos write_catalog()  ←  demos/*/meta.json
  demos/<slug>/index.html  --importmap three@0.172.0 jsDelivr-->
       → shared/shell.js.boot()
            → fetch meta.json  (fallback)
            → import content.js  (preferred meta + mount)
            → shared/math.js   (pure; Node-tested)
            → shared/shapes.js (Three.js arrows; content-only import)
Python CLI  scripts/demos  {serve, new, list, catalog, publish [--push]}
Node tests  tests/math.test.mjs  →  shared/math.js
```

**Entry points**

- Runtime: each demo’s `index.html` calls `boot({ contentUrl, metaUrl })`.
- Catalog: committed root `index.html`.
- Local stage: `python3 scripts/demos serve` (`ThreadingHTTPServer` on `127.0.0.1`).
- Publish: `python3 scripts/demos publish` (`git add` scoped paths, commit, optional `git push origin HEAD`).
- Tests: `npm test` / `node --test tests/**/*.test.mjs`.

**Directional dependencies (observed)**

- `demos/*/content.js` → `shared/math.js`, `shared/shapes.js`, `three` (import map).
- `shared/shell.js` → `shared/math.js`, `three`; **dynamically imports** content (content must not import shell).
- `shared/shapes.js` → `shared/math.js` + `three`.
- `shared/math.js` has **no DOM / Three.js** (comment and imports agree).
- CLI knows `demos/`, `shared/`, `index.html`; does not import JS modules.

**Declared vs observed**

| Rule | Status |
|---|---|
| `shared/` is chrome; `demos/<slug>/` is content-only (`README.md` layout table) | **Agrees** with file layout and `/demo` skill |
| Catalog regenerated from `demos/*/meta.json` | **Enforced** by `write_catalog()` on `new` / `catalog` / `publish` |
| Shell prefers `content.js` `export const meta` over `meta.json` | **Observed**, **undeclared** in README — contradicts catalog’s `meta.json` authority |
| Split demos use per-panel local rotation groups (`shell.js` comment) | **Contradicted**: one shared `yaw`/`pitch`/`target`/`radius` for all panels |
| Orbit zoom exists (`applyCamera` comment) | **Contradicted**: no wheel/zoom handler; `radius` only grows via `Math.max` |
| Content-only publish unless `--with-shared` | **Agrees** (`publish` dry-run staged `demos/cross-product/` + `index.html` only) |

**Public surfaces:** `https://marcelocantos.github.io/` and `/demos/<slug>/`; jsDelivr `three` module; CLI `publish --push` (Ship plane).

**Cross-cutting:** orbit/pan/handles in `shell.js`; handedness in `math.js` + cross-product content; layout CSS in `shell.css`.

**Enforcement today:** Node unit tests for `math.js` only, run locally. No ArchUnit-style import rules, no CI, no branch protection.

## Dimension vector

No baseline prior audit. “Change from baseline” is n/a.

| Dimension | State | Evidence summary | Change from baseline |
|---|---|---|---|
| Architecture topology | healthy | Clear shared/content/CLI/test split; dependencies point inward to `math.js`; two demos mount through one `boot()` | n/a |
| Redundancy / sources of truth | concern | `meta.json` vs `content.js` `meta` vs HTML `<title>` vs catalog already disagree (ENT-002); Three.js URL copied in three HTML sources (ENT-003); `INDEX_TEMPLATE` vs committed `index.html` | n/a |
| Change amplification | concern | Handedness toggle touched content + `meta.json` + catalog + `math.js` + CSS; a Three.js bump must edit every demo HTML plus the CLI template | n/a |
| Local code quality | healthy | Linear, small modules; math is testable; a few stale comments, one dead badge, one inverted completeness predicate | n/a |
| Correctness / verification | concern | 15/15 math tests green on shipped imports; **no** shell/shapes/CLI/browser oracle; Pages has no test job; historical panel-fill and arrow-length bugs | n/a |
| Security / dependencies | concern | Runtime is jsDelivr `three@0.172.0` with **no SRI**; no lockfile; Dependabot/vuln alerts disabled; `innerHTML` is first-party constants; catalog escapes text | n/a |
| Build / release / operations | concern | Legacy Pages from unprotected `master/`; `publish --push` is the release; CLI completeness check is wrong; no CI | n/a |
| Documentation / governance | concern | README matches layout and CLI; no LICENSE (`licenseInfo: null`); no `hygiene.yaml`; no in-repo `AGENTS.md`; `/demo` skill lives outside the repo | n/a |

## Findings

### ENT-001: Owner-visible shell has no standing oracle; Pages ships `master` untested

- **Priority:** P1
- **Dimensions:** Correctness / verification; Build / release / operations
- **Status:** observed fact (gates absent); inference (this is why layout/geometry bugs were found by hand)
- **Evidence:**
  - `package.json:5-7` defines only `test` (Node) and `demos` (Python). No lint, no browser target.
  - `tests/math.test.mjs:6-20` imports **only** `../shared/math.js`. No import of `shell.js`, `shapes.js`, `content.js`, or `scripts/demos`.
  - `npm test` / `node --test tests/**/*.test.mjs` → 15 pass (Node v26.7.0). Auxiliary, not the Pages path.
  - `gh api …/actions/workflows` → sole workflow is GitHub’s `pages-build-deployment`. No `.github/workflows/` in git.
  - Pages: `source.branch: master`, `path: /`, `build_type: legacy`. Branch protection 404.
  - History of owner-visible defects in the untested shell:
    - `0d32385` Fit triad framing to panel aspect ratio
    - `fe80bcc` Fix demo panel fill so WebGL buffer matches layout (`shared/shell.css`, `shared/shell.js`)
    - `e46afe5` Fix cross-product arrow lengths (`shared/shapes.js`, `shared/math.js`, content)
  - `window.__crossProductState` / `__crossProductSetAB` / `__crossProductSetHandedness` (`demos/cross-product/content.js:168-184`) are browser hooks with **no consumer** in `tests/`.
- **Mechanism:** The product is WebGL layout + pointer interaction. The only automated net decides pure vector algebra. A CSS/JS framing regression (the class already seen in `#4`) can merge and Pages-build while `npm test` stays green. `publish --push` then updates origin without that local test even being required.
- **Blast radius:** both live demos, every future demo using `boot()`, and every Pages deploy from `master`.
- **Counterevidence checked:** Math tests **do** import the shipped module (not a fork). `web-development.md` / `journeys.md` would require a real render for layout; none exists — that absence is the finding, not a skipped check claimed green. Repo size does not create a CI job.
- **Smallest coherent remediation:** one GitHub Actions workflow on `master`/`push`/`pull_request` running `npm test`; add one thin Playwright (or Pages-smoke) journey: HTTP-serve a demo, assert canvas box equals panel box and no page error. Optionally drive `__crossProductSetHandedness('lhs')` and assert `axb` polarity.
- **Verification:** CI red if `tests/` fail; Playwright red if canvas/`#panels` layout regresses to the `#4` failure mode.
- **Ratchet candidate:** CI job `test.yml#test`; later a `hygiene.yaml` `ci_job` + `command: npm test` (do not add until adopted).

### ENT-002: Demo identity has four writers; catalog and live copy have already drifted

- **Priority:** P2
- **Dimensions:** Redundancy / sources of truth; Change amplification; Documentation / governance
- **Status:** observed fact
- **Evidence:**

  Shell prefers content module over `meta.json`:

```44:52:shared/shell.js
  const contentMod = await import(contentUrl);
  const contentMeta = contentMod.meta || {};
  const title = contentMeta.title || meta.title || "Demo";
  const description = contentMeta.description || meta.description || "";
  const layout = contentMeta.layout || meta.layout || "single";
  const footerHint =
    contentMeta.footer ||
    meta.footer ||
    "Drag: rotate · Shift+drag: pan · Handles: drag endpoints";
```

  Catalog reads **only** `meta.json` (`scripts/demos:146-163`, `list_demos` at `127-143`).

  Cross-product, already divergent:

  | Field | `demos/cross-product/content.js:15-21` | `demos/cross-product/meta.json:1-7` | `demos/cross-product/index.html:5` | live catalog (`index.html:45-48`) |
  |---|---|---|---|---|
  | title | Cross product: a×b and b×a | same | `Cross product` | catalog uses meta.json title |
  | description | mentions orange/cyan, reverse direction | shorter; no colours | n/a | **meta.json text** (confirmed live GET `/`) |
  | footer | Handles + buttons | no handedness buttons | n/a | n/a |

  Coordinate-systems: `content.js:9-12` description includes “RHS toward you… LHS away”; `meta.json:4` omits that; footers differ (`content.js:12` vs `meta.json:6`).

  `1dd3c62` (handedness toggle) had to edit `content.js` **and** `meta.json` **and** `index.html` together — and still left description/footer out of sync.

- **Mechanism:** One domain fact (title/description/layout/footer) lives in JS, JSON, demo HTML, and generated catalog. Shell and catalog pick different winners, so the home page and the demo page can legally disagree. The next copy edit is a four-file shotgun unless the author remembers `publish` (which refreshes catalog from JSON, not from `content.js`).
- **Blast radius:** catalog UX, `<title>` before JS, `document.title` after boot, CLI `list` output, any agent following README (“content = meta.json + content.js”) vs shell precedence.
- **Counterevidence checked:** README lists both files as content but does not name an owner. `write_catalog` HTML-escapes (`scripts/demos:166-172`) — that is not a merge of the two metas. Directory name overrides `meta.slug` (`scripts/demos:141`) — slug is coherent; prose fields are not.
- **Smallest coherent remediation:** pick one owner. Recommended: `meta.json` for catalog-facing fields; `content.js` `meta` only if JSON is missing (or drop JSON and have `catalog` parse `export const meta` / a tiny sidecar). Delete duplicate strings from the other file. Make `publish` fail if they differ.
- **Verification:** a test or CLI check that for every `demos/*/`, `meta.json.{title,description,layout,footer}` equals `content.js` `export const meta` (or that one file is absent).
- **Ratchet candidate:** `python3 scripts/demos catalog --check` (new, after implementation) or a Node test walking `demos/`.

### ENT-003: Three.js runtime is an unhashed jsDelivr import map copied per demo

- **Priority:** P2
- **Dimensions:** Security / dependencies; Change amplification
- **Status:** observed fact
- **Evidence:**
  - `demos/coordinate-systems/index.html:8-13`
  - `demos/cross-product/index.html:8-13`
  - `scripts/demos:79-84` (`DEMO_INDEX` template)
  - Identical pin: `https://cdn.jsdelivr.net/npm/three@0.172.0/build/three.module.js`
  - Grep `integrity=`: **no matches**
  - `package.json` has **no** `dependencies` / lockfile
  - Live demo HTML (GET without JS) still serves that import map
  - Dependabot/vulnerability alerts: disabled
- **Mechanism:** The entire 3D runtime is a third-party URL. A jsDelivr or npm-tag compromise executes in visitors’ browsers (WebGL + full page). A version bump must be repeated in every existing `index.html` **and** the scaffold template or new demos silently stay on the old pin. There is no SRI so a bit-flip/CDN mix-up is not detectable.
- **Blast radius:** all demos, all visitors, all future `demos new` scaffolds.
- **Counterevidence checked:** Version **is** pinned (`0.172.0`, not `@latest`) — that is real mitigation, not SRI. Vendoring Three.js would also work but is not present. Import maps cannot currently carry `integrity` in all browsers; the alternative is a single shared bootstrap HTML or a hashed self-host.
- **Smallest coherent remediation:** one shared bootstrap (`shared/boot.html` or `shared/importmap.js` inlined by CLI `new`/`catalog` so existing demos are regenerated) **or** vendor `three.module.js` under `shared/vendor/` with a checksum asserted in CI.
- **Verification:** grep the repo for jsDelivr / `three@` and assert a single allowed URL (or a single vendored path); optional SHA-256 of the vendored file.
- **Ratchet candidate:** CI step `rg` with allowlist, or `file:` hygiene evidence on the vendor copy.

### ENT-004: Publish CLI is the release path and does not enforce the completeness rule it documents

- **Priority:** P2
- **Dimensions:** Build / release / operations; Correctness / verification
- **Status:** observed fact (predicate); inference (would publish a half-demo)
- **Evidence:**

```254:255:scripts/demos
    if not (demo_dir / "content.js").is_file() and not (demo_dir / "index.html").is_file():
        die(f"demo incomplete: need content.js and index.html under {demo_dir}")
```

  De Morgan: the process dies only when **both** files are missing. Message says **and**. `publish --dry-run` for a complete demo exits 0 and prints scoped paths; missing directory exits 1. **No tests** exist for `scripts/demos`. `publish --push` runs `git push origin HEAD` (`scripts/demos:307-312`) onto unprotected `master`, which **is** production Pages.
- **Mechanism:** An incomplete slug (e.g. `meta.json` + directory only, or HTML without `content.js`) still refreshes the catalog and can commit/push. Catalog `list_demos` includes any subdirectory (`scripts/demos:131-143`). Visitors then get a 404-ish boot (`content.js` import failure) linked from the home page.
- **Blast radius:** next `publish` of a broken scaffold; catalog integrity; `master` history (`publish` commits without going through a PR — allowed by this repo’s personal-site workflow, but untested).
- **Counterevidence checked:** `new` writes all three files (`scripts/demos:229-235`). Dry-run does not git-write. Completeness is not validated by GitHub Pages (legacy static build).
- **Smallest coherent remediation:** `if not content.is_file() or not html.is_file(): die(...)`. Add a CLI test (temp dir) for the missing-file case. Keep `--push` explicit.
- **Verification:** `publish --dry-run` of a dir lacking `content.js` exits 1; CI runs that test.
- **Ratchet candidate:** `command:` evidence in hygiene once tests exist; until then a unit test file under `tests/` or `scripts/`.

### ENT-005: Shared camera radius ratchets up; zoom comment is false

- **Priority:** P3
- **Dimensions:** Local code quality; Correctness / verification
- **Status:** inference (code path; **not** measured in a real browser this audit)
- **Evidence:**
  - `shared/shell.js:76-80` shared `yaw`/`pitch`/`target`/`radius = 6` for all panels (including split).
  - `shared/shell.js:164-172`: `dist = framingDistance(...)`; `radius = Math.max(radius, dist * 0.85)` with comment “Prefer orbit radius when user has zoomed via orbit”.
  - Grep `wheel|zoom` in `shared/`, `demos/`, `scripts/`: **only that comment**.
  - Split layout is used (`demos/coordinate-systems/content.js:11`, `meta.json:5`). Narrow aspect raises `framingDistance` (`shared/math.js:195-198`); `Math.max` never shrinks `radius` on rotate back to landscape.
- **Mechanism:** A plausible resize (split panels, mobile `@media` in `shell.css:140-147`) permanently pulls the camera back for the session. Comment documents a zoom feature that is not implemented, so a later author will not “fix” the ratchet thinking it preserves user zoom.
- **Blast radius:** split demo framing; any future zoom control.
- **Counterevidence checked:** `framingDistance` is unit-tested **not at all** (not in `math.test.mjs` imports). Did **not** run a headed resize (web-development rule: layout claims need a real render — this finding is therefore P3 inference, not a certified visual bug).
- **Smallest coherent remediation:** store a userScale separately from framing baseline; recompute `radius = clamp(framing * userScale)` on resize. Delete the zoom comment or add wheel zoom that sets `userScale`.
- **Verification:** unit test `framingDistance` + a shell-level test that shrinking aspect then restoring it restores radius (needs extracting the radius policy from DOM).
- **Ratchet candidate:** unit tests on `framingDistance` / extracted `nextRadius()`; Playwright resize only if ENT-001’s journey exists.

### ENT-006: Public Pages repo has no license and no declared hygiene/governance floor

- **Priority:** P3
- **Dimensions:** Documentation / governance; Security / dependencies
- **Status:** observed fact
- **Evidence:**
  - `gh repo view` → `licenseInfo: null`; no `LICENSE*` file in the tree.
  - No `hygiene.yaml`, `.gitignore`, `AGENTS.md`, `CODEOWNERS`, `.github/workflows`.
  - README is accurate for layout, CLI, and test command; points at out-of-repo `~/.claude/skills/demo/SKILL.md`.
- **Mechanism:** Visitors and forks get no reuse terms (default copyright). Fleet hygiene cannot drift-detect this repo. Accidental `git add .` can stage Python `__pycache__` (produced by running the CLI) because nothing in-repo ignores it (a global ignore currently saved this audit).
- **Blast radius:** legal reuse of demos; fleet “which repos lack X?”; dirty publish working trees.
- **Counterevidence checked:** `.nojekyll` is present (Pages hygiene for a non-Jekyll site). README exists and matches the tree. Personal site — license may be an accepted gap (owner residue).
- **Smallest coherent remediation:** add a LICENSE the owner chooses; add `.gitignore` with `__pycache__/`. Hygiene.yaml only if the fleet wants this repo on the matrix (do not invent one in this audit).
- **Verification:** `gh repo view --json licenseInfo` non-null; `hygiene_check.py` pass after a real declaration.
- **Ratchet candidate:** `file: LICENSE`; `file: .gitignore` with `__pycache__` match.

### ENT-007: Dead split-demo residue (unused badge, stale orbit comment)

- **Priority:** P3
- **Dimensions:** Local code quality
- **Status:** observed fact
- **Evidence:**
  - `demos/coordinate-systems/content.js:75-77` creates `badge` and returns `{ root, badge }`; `mount` (`80-104`) never uses `lhs.badge` / `rhs.badge` and builds different badge DOM at `91-99`.
  - `shared/shell.js:76`: “Split demos use per-panel local rotation groups” — `makePanel` (`347-382`) adds a single `root` Group; orbit state is shared (`77-80`, `272-276`).
- **Mechanism:** The next split-demo author will follow the comment and look for per-panel yaw that does not exist; `badge` is copy-paste surface.
- **Blast radius:** coordinate-systems + future split demos.
- **Counterevidence checked:** Shared orbit for LHS vs RHS comparison is a **reasonable** product choice; the defect is the comment, not necessarily the sharing. Empty `dispose() {}` (`101-103`) is harmless.
- **Smallest coherent remediation:** drop unused `badge` from `makeTriad`; rewrite the comment to “split panels share one orbit so both handedness views match.”
- **Verification:** grep `badge` return unused; comment review.
- **Ratchet candidate:** none (too small); optional lint unused vars if a JS linter is adopted.

## Redundancy and competing-source-of-truth inventory

| Fact | Writers | Winner today | Drift? |
|---|---|---|---|
| Demo title/description/layout/footer | `content.js` `meta`, `meta.json`, demo `<title>`, catalog `index.html` | Shell: content.js; catalog: meta.json | **Yes** (ENT-002) |
| Catalog HTML/CSS | `INDEX_TEMPLATE` in `scripts/demos:26-69` vs committed `index.html` | Last `write_catalog()` | In sync at this snapshot; will diverge if either is edited by hand |
| Demo HTML bootstrap | `DEMO_INDEX` vs each `demos/*/index.html` | `new` copies template; existing files are frozen | Three.js URL currently equal (ENT-003) |
| Three.js version | two demo HTML files + CLI template | none (copy) | not yet |
| Cross product / orbit math | `shared/math.js` only | single | no |
| Arrow metrics | `math.js` `arrowMetrics`; `shapes.js` re-exports | `math.js` | no |
| Shell CSS tokens vs catalog CSS | `shared/shell.css` vs inline catalog `<style>` | independent on purpose | same palette by convention, not linked |
| Agent content contract | README + out-of-repo `/demo` skill + CLI templates | skill for agents | not compared byte-for-byte this audit |

**Deliberate duplication (keep):** catalog CSS vs shell CSS (different pages). `orientedCrossProduct` wrapping `crossProduct` (handedness is a real variation). Per-demo `content.js` (different scenes).

## Healthy structure worth retaining

- **Content vs shell split** (`README.md` layout table; `9c555e7`): demos do not reimplement orbit/pan/handles. `boot()` is the single runtime entry.
- **`shared/math.js` is DOM-free** (`shared/math.js:1-3`) and tests import the **shipped** file (`tests/math.test.mjs:6-20`). That is the right oracle shape for geometry.
- **Content-scoped publish** (`publish --dry-run` listed `demos/cross-product/` + `index.html` only) resists mixing shell work into a content commit unless `--with-shared`.
- **Catalog escaping** (`scripts/demos:166-172`) and shell `textContent` for title/description (`shared/shell.js:67-69`) — untrusted-looking strings from JSON are not dropped into HTML as markup.
- **Pinned Three.js major.minor.patch** (not `@latest`).
- **`.nojekyll`** present; Pages HTTPS enforced.
- **Handle API** (`registerHandle` in `shell.js:105-133`) plus `dragPointInScreenPlane` tests (`math.test.mjs:143-190`) cover the interaction math even though the DOM path is untested.
- **Small surface:** two demos, one CLI, one test file. Do not introduce a framework to “clean” this.

## Hygiene posture

`hygiene.yaml` **does not exist**. Explicit validator run:

```
$ /Users/marcelo/.claude/skills/hygiene/hygiene_check.py
FileNotFoundError: [Errno 2] No such file or directory:
  /Users/marcelo/work/github.com/marcelocantos/marcelocantos.github.io/hygiene.yaml
exit 1
```

**Hygiene posture not declared.** No per-dimension held tiers, floors, drift, or planned/skipped gaps. This audit did **not** initialize `hygiene.yaml`.

Overlap with entropy: ENT-001/003/006 are the items a later declaration would encode (`npm test` CI, dependency pin/SRI, LICENSE). They remain entropy findings until hygiene exists.

## Oracle coverage and residue

| Property | Decided by | Result |
|---|---|---|
| RHS/LHS cross product polarity and `|a×b|` area | shipped `node --test` on `shared/math.js` | green (15/15) |
| Arrow tip length = vector length (`arrowMetrics`) | same | green |
| Orbit/pan deltas and screen-plane drag math | same | green |
| `parallelogramPositions` vertex order | same | green |
| `shapes.js` geometry rebuild / visible arrow | nothing | residue |
| WebGL buffer matches panel box (bug `#4`) | nothing automated; CSS+JS only | residue (journeys.md class) |
| Handle drag / orbit / `R` reset in a browser | nothing | residue |
| CLI `new`/`catalog`/`publish` predicates | nothing (manual dry-run this audit) | residue |
| Catalog HTML matches `meta.json` | `write_catalog` on publish; no check mode | residue |
| `content.js` meta vs `meta.json` | nothing | ENT-002 |
| Pages HTML is served | live GET `/` and demo indexes | 200; JS not executed |
| Three.js bytes match a hash | nothing | ENT-003 |
| Secrets in repo | none observed; no scanner | accepted low risk (static site) |
| License | none | ENT-006 |
| Hygiene floors | undeclared | this section |

**Failed/skipped checks:** hygiene_check (no yaml); Dependabot/code-scanning APIs unauthorized; no headed layout measurement (explicitly not guessed from CSS).

**Owner residue (intent only — not mechanical work handed back):**

1. Should `meta.json` or `content.js` `meta` be the catalog/live owner?
2. Vendor Three.js vs keep CDN with a single bootstrap?
3. SPDX license for a public Pages site?
4. Is a Playwright journey worth it at two demos, or is CI-on-`npm-test` enough until the next layout incident?
5. Should `publish --push` remain the Ship path, or always local-commit and push by hand?

## Remediation sequence

1. **Oracle seam:** GitHub Actions running `npm test` on push/PR; keep Pages deploy as today. (ENT-001)
2. **One metadata owner** + fail `publish`/`catalog` on mismatch; regenerate `index.html`. (ENT-002)
3. **Fix publish completeness** (`or` not `and`) and add a CLI test. (ENT-004)
4. **Single Three.js bootstrap or vendor + checksum**; stop copying import maps. (ENT-003)
5. **Thin browser smoke** on `cross-product` and `coordinate-systems` (canvas box, no pageerror). Only after (1) so it has a place to run. (ENT-001, optionally ENT-005)
6. **Extract radius policy** if the smoke shows the ratchet; otherwise leave until a zoom feature exists. (ENT-005)
7. **LICENSE + `.gitignore`** if the owner wants them; delete dead `badge` / fix the split-orbit comment as drive-by. (ENT-006, ENT-007)
8. **Declare `hygiene.yaml`** only after (1) and (7) exist, with floors that match reality (likely correctness T1, others T0). Do not ratchet in this commit.
9. Re-run this audit against the same finding IDs.

No architectural rewrite is required. Do not collapse `math.js` into content, and do not add a bundler unless vendoring Three.js needs one — ES modules on Pages are the product.
