# SeeFood — Not Hotdog, Reborn

> The AI classifier Silicon Valley promised but never shipped.
> Drag in any image, get a verdict: **Hotdog** or **Not Hotdog**.

**Live demo:** _<TBD — paste Vercel URL here before 5pm>_
**Demo video:** _<TBD — 60s screen recording of the loop closing>_

---

## What this actually is

A tiny image classifier is the surface. The real submission is the **closed loop between AWS Kiro and Kane CLI**:

```
Kiro builds → save-hook → Kane runs canonical image tests → NDJSON
   ↑                                                              │
   └────────── Kiro reads failures, patches the prompt ←──────────┘
```

A misclassification never makes it past a save. The app verifies itself.

---

## The Loop (the part judges should look at)

1. **Kiro save-hook** fires on every save to `app/api/classify/route.ts`, the UI under `app/**`, or anything in `tests/images/`
2. **Kane CLI** drives the deployed app: uploads each image in `tests/images/`, reads the verdict on screen, asserts it against the filename label
3. **NDJSON failure report** streams to stdout (and `.testmuai/runs/<latest>/actions.ndjson`)
4. **Kiro reads the NDJSON**, identifies the misclassified image, edits the classifier prompt in `route.ts`
5. The save fires Kane again. Repeat until green.

> Watch this in `docs/loop.gif` (or live in the 5:15pm demo).

---

## Quick start

```bash
git clone https://github.com/tuguScript/seefood
cd seefood
npm install
cp .env.example .env.local        # paste ANTHROPIC_API_KEY
npm run dev                       # http://localhost:3000
```

The live URL above runs with no setup. The repo runs in one command.

---

## Run the verification loop yourself

Make sure Kane CLI is installed and signed in:

```bash
npm install -g @testmuai/kane-cli
kane-cli login --oauth
kane-cli whoami
```

Then, with the dev server running on `localhost:3000`:

```bash
# One-shot verification of every image in tests/images/
kane-cli testmd run tests/seefood_test.md --agent --headless

# Or trigger Kane on every save (Kiro hook does this automatically
# when you open ~/seefood/ in Kiro):
npm run dev   # then edit any file under app/** and save
```

Expected output (truncated NDJSON):

```ndjson
{"step":1,"status":"passed","remark":"Opened http://localhost:3000"}
{"step":2,"status":"passed","remark":"Uploaded hotdog_classic.jpg"}
{"step":3,"status":"passed","remark":"Got verdict 'Hotdog' as expected"}
{"step":4,"status":"passed","remark":"Uploaded not_hotdog_corndog.jpg"}
{"step":5,"status":"failed","remark":"Expected 'Not Hotdog', got 'Hotdog'"}
   → Kiro reads the failure, patches CLASSIFIER_PROMPT in route.ts
   → save triggers Kane again
{"step":5,"status":"passed","remark":"Got 'Not Hotdog' as expected"}
{"type":"run_end","status":"passed","duration":5.8,"summary":"8/8 green"}
```

---

## How we used AWS Kiro

### Mode — both, intentionally

**Spec mode for the bones, vibe mode for the loop.** The classifier route (`app/api/classify/route.ts`) was specced because the contract matters: image in → `{verdict, raw}` out. The UI was vibed because the only thing it needs to do is render the verdict in 100pt type. Spec mode shines exactly where Kane needs a stable seam to verify.

### Kiro features used

| Feature | File | What it does |
|---|---|---|
| **Hook** | `.kiro/hooks/kane-verify.kiro.hook` | Fires Kane on every save to `app/**` |
| **Steering** | `.kiro/steering/kane-cli-run.md` | Teaches Kiro how to invoke `kane-cli run` |
| **Steering** | `.kiro/steering/kane-cli-testmd.md` | Teaches Kiro how to use committable `_test.md` flows |
| **Power** | `.kiro/POWER.md` | The Kane CLI integration spec from the LambdaTest repo |

Net effect: **Kiro doesn't just write code, it asks Kane to verify it.**

### What Kiro generated

The classifier route + the closed-loop fix cycle.

- **Initial scaffold:** Kiro generated the Next.js route handler from a one-paragraph spec: *"POST /api/classify accepts a `multipart/form-data` image, calls Claude vision with a prompt, returns `{verdict, raw}` where verdict ∈ {Hotdog, Not Hotdog, Unknown}."*
- **The bigger win:** every time Kane catches a misclassification, **Kiro rewrites the classifier prompt in-place**. The "AI feature" is one English sentence in a `route.ts` file. Kiro keeps editing it. The git log of that file is our regression history.

### A moment Kiro nailed it

We described "the classifier must distinguish a hotdog from a corn dog" in the spec. Kane caught the corn dog being labeled Hotdog, dropped the NDJSON failure into Kiro, and Kiro rewrote the prompt:

```diff
- "Is this a hotdog? Reply with exactly one word: 'Hotdog' or 'Not Hotdog'."
+ "Is this a regular American hotdog (frankfurter in a bun)? Corn dogs,
+  sausages on sticks, and pigs-in-blankets do NOT count. Reply with
+  exactly one word: 'Hotdog' or 'Not Hotdog'."
```

We didn't touch the file. The save fired Kane again, green run. **Full traceability: spec → fix → verification.**

---

## How we used Kane CLI

### What Kane verifies

The entire **upload → classify → verdict** flow against a canonical image set.

Kane drives a real Chrome to `localhost:3000`, uploads each image in `tests/images/`, reads the verdict on screen, and asserts the verdict matches the label encoded in the filename:

```
tests/images/hotdog_*.jpg          → expected verdict: "Hotdog"
tests/images/not_hotdog_*.jpg      → expected verdict: "Not Hotdog"
```

The set includes deliberate edge cases — corn dog, sausage roll, leg — so the classifier prompt has to **earn** its green run.

### How Kane is wired in

**On save, via a Kiro hook, with the agent reading NDJSON.**

1. `.kiro/hooks/kane-verify.kiro.hook` watches any edit under `app/**`, `next.config.*`, `.env*`
2. On match, Kiro asks the agent to run `kane-cli testmd run tests/seefood_test.md --agent`
3. Kane emits one JSON event per step on stdout (NDJSON)
4. Kiro parses line-by-line, surfaces failed steps with the screenshot inline, and proposes a prompt patch back into `app/api/classify/route.ts`
5. The patch save re-triggers the hook → Kane re-runs → green

The loop closes without leaving the IDE.

### Proof — Kane catches, Kiro fixes

**Before the patch** (Kane catches the corn dog):
```ndjson
{"step":1,"status":"passed","remark":"Opened http://localhost:3000"}
{"step":2,"status":"passed","remark":"Uploaded not_hotdog_corndog.jpg"}
{"step":3,"status":"failed","remark":"Expected verdict 'Not Hotdog', got 'Hotdog'"}
{"type":"run_end","status":"failed","duration":6.2,
 "summary":"1/8 classifications wrong: corn dog mislabeled as Hotdog"}
```

**After Kiro patches the prompt:**
```ndjson
{"step":3,"status":"passed","remark":"Got 'Not Hotdog' as expected"}
{"type":"run_end","status":"passed","duration":5.8,
 "summary":"8/8 classifications correct"}
```

> _(Replace this block with the real terminal output from demo day. The failing screenshot is at `.testmuai/runs/<latest>/actions.ndjson` + the screenshot path Kane prints.)_

---

## Demo flow (3 minutes)

| t | What happens on screen |
|---|---|
| **0:00–0:20** | Open the live URL. Drop in `hotdog_classic.jpg`. Green "Hotdog" verdict. Drop in `not_hotdog_pizza.jpg`. Red "Not Hotdog." Establish the surface. |
| **0:20–0:50** | Open Kiro alongside. Open `app/api/classify/route.ts`. Show the one-line `CLASSIFIER_PROMPT`. This is the entire "AI feature." |
| **0:50–1:50** | **The loop.** Save the file (or introduce a deliberately bad prompt). Kiro's save-hook fires Kane. Kane drives Chrome through all 8 test images. NDJSON streams. Kane catches a misclassification. |
| **1:50–2:30** | Kiro reads the NDJSON failure. Edits the prompt in-place. Save fires Kane again. Green run. **Loop closed, zero human input.** |
| **2:30–3:00** | Show the git log of `route.ts`: every commit is a Kane-caught regression and a Kiro fix. Land the line: *"The prompt is a versioned, Kane-verified, Kiro-editable artifact."* |

---

## Project structure

```
seefood/
├── app/
│   ├── api/classify/route.ts   # the classifier — the file Kiro keeps patching
│   ├── page.tsx                # upload UI, verdict display
│   ├── layout.tsx
│   └── globals.css
├── .kiro/
│   ├── POWER.md                # Kane CLI integration spec
│   ├── hooks/
│   │   └── kane-verify.kiro.hook   # fires Kane on save
│   └── steering/
│       ├── kane-cli-run.md     # how Kiro invokes Kane
│       └── kane-cli-testmd.md  # how Kiro uses committable test files
├── tests/
│   ├── images/                 # canonical set: hotdog_*.jpg, not_hotdog_*.jpg
│   └── seefood_test.md         # Kane flow: upload each image, assert verdict
├── .env.example
├── package.json
└── README.md
```

---

## Tech stack

- **AWS Kiro** — spec-driven dev, save-hook that triggers verification
- **Kane CLI** — browser-driven verification, NDJSON output, video traces
- **Next.js 16 (Turbopack) + Tailwind 4** — single-page UI, one-command run
- **Anthropic Claude (vision API)** — the classifier (one prompt, swappable)
- **TypeScript** — end-to-end
- **Vercel** — one-command deploy

---

## Team

**Tuguldur Bayarnyam** — Software Engineer, Courie Inc. (solo)

Hacked at **Kane CLI Hack Day**, San Francisco, May 30 2026.

---

## What we'd do with more time

- **Kane flows generated _from_ the Kiro spec, one-to-one** — no hand-written `_test.md`; the spec compiles to a verification flow
- **Auto-PR mode** — when Kane catches a class of failure, Kiro opens a PR with the prompt fix instead of editing live (so the team reviews the regression history)
- **A leaderboard of which images break the classifier most often** — the hardest edge cases get pinned to a "hall of shame" gallery and are always re-run first
- **A `npx create-verified-app` template** that bakes Kiro Powers + Kane into a fresh Next.js project on day one

---

## Credits

> "Not Hotdog" — Jian-Yang, _Silicon Valley_ S4. SeeFood — Shazam for Food.

Powered by the **Kane CLI Kiro Power** from [LambdaTest/kane-cli](https://github.com/LambdaTest/kane-cli/tree/main/integrations/kiro-powers).
