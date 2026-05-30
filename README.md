# SeeFood — Not Hotdog, Reborn

> The AI classifier Silicon Valley promised but never shipped.
> Drag in any image, get a verdict: **Hotdog** or **Not Hotdog**.

**Live demo:** _<TBD — paste Vercel URL here before 5pm>_
**Demo video:** _<TBD — 60s screen recording of the loop closing>_

---

## What this actually is

A tiny image classifier is the surface. The real submission is the **closed loop between AWS Kiro and Kane CLI**:

```
Kiro builds → save hook → Kane runs canonical image tests → NDJSON results
   ↑                                                                 │
   └─────────── Kiro reads failures, patches the classifier ←────────┘
```

A misclassification never makes it past a save. The app verifies itself.

---

## The Loop (the part judges should look at)

1. **Kiro save hook** fires on every save to `app/api/classify/route.ts` or `tests/images/`
2. **Kane CLI** drives the deployed app: uploads each image in `tests/images/`, reads the verdict, asserts against the filename label
3. **NDJSON failure report** is written to `.kane/last-run.ndjson`
4. **Kiro reads the NDJSON**, identifies misclassifications, edits the classifier prompt
5. Save fires Kane again. Repeat until green.

> Watch this in `docs/loop.gif` (or live in the demo).

---

## Quick start

```bash
git clone <repo>
cd seefood
npm install
cp .env.example .env.local   # paste ANTHROPIC_API_KEY
npm run dev                  # http://localhost:3000
```

Judges: the live URL above runs without setup. The repo runs in one command.

---

## Run the verification loop yourself

```bash
# One-shot verification
npx kane run tests/seefood.kane.yaml

# Live loop (Kiro hook + Kane on save)
npm run loop
```

Expected output:
```
✓ hotdog.jpg            → hotdog        (green)
✓ corndog.jpg           → not_hotdog    (green)
✗ leg.jpg               → hotdog        (FAIL — see .kane/last-run.ndjson)
  → Kiro patching prompt...
  → re-running Kane...
✓ leg.jpg               → not_hotdog    (green)
```

---

## Project structure

```
seefood/
├── app/                       # Next.js app (upload + result UI)
│   └── api/classify/route.ts  # the classifier — the file Kiro keeps patching
├── tests/
│   ├── images/                # canonical test set (hotdog_*.jpg, not_hotdog_*.jpg)
│   └── seefood.kane.yaml      # Kane flow: upload each image, assert verdict
├── .kiro/
│   ├── specs/                 # Kiro spec: "given image X, classify as Y"
│   └── hooks/
│       └── on-save.yaml       # the hook that fires Kane on save
└── .kane/
    └── last-run.ndjson        # most recent Kane verification output
```

---

## Tech stack

- **AWS Kiro** — spec-driven dev, save hook that triggers verification
- **Kane CLI** — browser-driven verification + NDJSON output
- **Next.js 15 + Tailwind** — single-page UI, one-command run
- **Anthropic Claude (vision)** — classifier (one-prompt; swappable)
- **Vercel** — one-command deploy

---

## Team

- **Tuguldur Bayarnyam** — _<role>_
- **<friend's name>** — _<role>_

Hacked at **Kane CLI Hack Day**, San Francisco, May 30 2026.

---

## What we'd do with more time

- Kane flows generated *from* the Kiro spec, one-to-one
- A leaderboard of which images break the classifier most often
- Auto-PR: when Kane catches a class of failure, Kiro opens a PR with the prompt fix instead of editing live

---

## Credits

> "Not Hotdog" — Jian-Yang, _Silicon Valley_ S4. SeeFood — Shazam for Food.
