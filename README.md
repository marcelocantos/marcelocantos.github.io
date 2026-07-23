# marcelocantos.github.io

Static interactive demos on [GitHub Pages](https://marcelocantos.github.io/).

## Layout

| Path | Role |
|------|------|
| `shared/` | Shell chrome: Three.js bootstrap, orbit/pan, endpoint handles, math helpers |
| `demos/<slug>/` | Content only: `meta.json`, `content.js`, thin `index.html` |
| `scripts/demos` | CLI: local stage + content publish |
| `tests/` | Unit tests for pure math / interaction helpers |

## CLI

```bash
python3 scripts/demos serve --demo cross-product --open   # local stage (HTTP required)
python3 scripts/demos new my-demo --title "My demo"
python3 scripts/demos publish my-demo --dry-run
python3 scripts/demos publish my-demo --push -m "Publish my-demo"
python3 scripts/demos list
```

Agent skill: `/demo` (see `~/.claude/skills/demo/SKILL.md`).

## Shell interactions

- **Drag** — orbit rotate  
- **Shift+drag** — pan  
- **R** — reset view  
- **Handles** — content registers endpoints; drag moves them in a screen-parallel plane  

## Tests

```bash
node --test tests/**/*.test.mjs
```

## Live demos

- https://marcelocantos.github.io/demos/coordinate-systems/
- https://marcelocantos.github.io/demos/cross-product/
