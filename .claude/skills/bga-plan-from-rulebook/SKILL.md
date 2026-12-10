---
name: bga-plan-from-rulebook
description: Turn a game's rulebook (PDF / images) into misc/rulebook-raw.txt, a structured misc/rulebook.md and a phased implementation plan with acceptance criteria in CLAUDE.md. Use at the start of a new game (after bga-init-project), and when adding an expansion.
---

# Rulebook → rules summary → plan

Goal: one reliable rules reference the code and the `bga-rules-reviewer` subagent can be checked against, and a plan in small, playable steps.

## 1. Extract the raw text and page images

Ask the user for the rulebook if it isn't in the project (keep the source outside the repo or in `misc/`, which isn't deployed).

```bash
python3 -m venv misc/tools/.venv && misc/tools/.venv/bin/pip install pymupdf
misc/tools/.venv/bin/python - <<'EOF'
import pymupdf, pathlib
src = 'misc/rulebook.pdf'   # the user's file
out = pathlib.Path('misc/previews'); out.mkdir(parents=True, exist_ok=True)
doc = pymupdf.open(src)
with open('misc/rulebook-raw.txt', 'w') as f:
    for i, page in enumerate(doc, 1):
        f.write(f'\n===== page {i} =====\n' + page.get_text('text'))
        page.get_pixmap(dpi=110).save(out / f'rulebook-{i:02d}.jpg')
EOF
```

- `misc/tools/.venv/` is git-ignored; `misc/` is never deployed.
- Multi-column layouts interleave the text: read the page images (`misc/previews/rulebook-NN.jpg`) alongside the text, they are the truth.
- Expansions: `misc/rulebook-<set>.pdf` → `misc/rulebook-<set>-raw.txt`, `misc/previews/rulebook-<set>-NN.jpg`.

## 2. Write `misc/rulebook.md`

Structured, in the rulebook's order, short sentences, every number explicit. Cite pages (`(p.4)`). Template:

```markdown
# <Game> – Rules Reference

Source: <file> (raw: `rulebook-raw.txt`, pages: `previews/`). Designer · Publisher · players · duration.
Items marked **[VERIFY]** are inferred and must be checked against the page images / components.

## Components            (each kind with count, per-player counts, card/tile types with counts)
## Setup                 (numbered steps; per player count; first player; solo / variants)
## Goal
## Turn / Round structure (phases in order; who acts; simultaneous parts)
### <each action / phase> (preconditions, costs, effects, limits, "may" vs "must")
## Special rules          (running out of cards, ties during play, timing words: "immediately", "at any time")
## End of the game        (trigger, what happens after it)
## Scoring                (each category: formula, edge cases; the rulebook's examples verbatim)
## Tie breaker
## Solo mode / Variants / Expansions
## Card / tile reference  (per card: id, name, effect text; or point to a data file in misc/)
## Open questions         (ambiguities; each with options, for the user to decide)
```

- Don't paraphrase effects loosely: keep the rulebook's wording for effects and scoring.
- Component data that will become code (card list with costs / effects, tile layouts) goes into a data file in `misc/` (`misc/card-data.json`) so classes can be generated from it.
- Present the **Open questions** to the user (`AskQuestion`, one per decision) and record the answers in `CLAUDE.md` under `## Rules decisions` (BGA-specific choices: "at any time" → free action on own turn, automatic vs chosen, hidden info).

## 3. Write the plan in `CLAUDE.md`

Add a `## Plan` section: phases, each a playable increment on Studio, each with status (`[ ]` / `[~]` / `[x]`), scope, and acceptance criteria. Typical order (adapt to the game):

```markdown
## Plan

### P1 Components and setup [ ]
Scope: ItemManagers / counters for every component (skill bga-add-game-items), setup per player count and option, gamedatas, client rendering of the table (no interaction yet).
Done when:
- [ ] `tests/SetupRulesTest.php`: counts per player count / option match rulebook.md "Setup"
- [ ] A new Studio table shows the full setup for 1-4 players; reload keeps it; spectator sees no private data

### P2 Turn structure [ ]
Scope: game-flow states (bga-add-state), turn order, the first turn step as an Action replacing ExampleAction; `takeOneStep` updated.
Done when:
- [ ] engine.spec.ts passes (undo / restart / confirm / zombie to the end)

### P3..Pn One phase / action group each [ ]
Scope: actions + commands (bga-add-action, bga-add-command), free actions, the client UI.
Done when:
- [ ] every rule of rulebook.md "<section>" implemented; bga-rules-reviewer reports nothing wrong / missing for it
- [ ] pure rules covered by local tests; a debug helper reaches each situation
- [ ] Undo / zombie / reload checked (bga-code-reviewer clean)

### Pn+1 End of game and scoring [ ]
Done when:
- [ ] `tests/ScoringTest.php` with the rulebook's scoring examples; tie breaker; score sheet; stats per category

### Pn+2 Solo / variants / expansions [ ]
### Pn+3 Polish and release [ ]  (skill bga-release-checklist)
```

- Steps are small enough to finish and verify in one session; split a phase when a step needs more than ~5 new classes.
- Acceptance criteria are checkable (a test, a spec, a reviewer result, a Studio observation), not "works".
- Keep it current: mark `[~]` when starting, `[x]` with a one-line "Done:" note (decisions, debug helpers added) when verified. History of finished steps can be condensed later; git keeps the detail.

## 4. Hand-off

Tell the user: the rulebook summary, the open questions and their recorded answers, and the plan; ask for approval of the plan before starting P1.
