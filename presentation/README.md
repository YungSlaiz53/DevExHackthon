# InvestIQ — Cardano DevX Hackathon Pitch Package

This directory contains the complete competition pitch presentation, 10-minute speaker script, judges Q&A preparation dossier, and editable source files for **InvestIQ**.

- **Live Application:** https://investiq1.ai.studio
- **Public GitHub Repository:** https://github.com/YungSlaiz53/DevExHackthon
- **Pitch Video:** https://youtu.be/Q06_nTOkpas
- **Builder Attribution:** InvestIQ Team (`GitHub: YungSlaiz53`)

---

## Deliverables Included

| File | Description | Format |
|------|-------------|--------|
| `InvestIQ_Hackathon_Pitch_Deck.pdf` | 10-slide 16:9 widescreen pitch deck aligned to the Cardano DevX Hackathon rubric and grounded strictly in implemented codebase features | 10-page PDF (13.33" × 7.5") |
| `InvestIQ_Presentation_Script.pdf` | Full word-for-word 10-minute speaker script (~9m 35s target), slide timing table, visual cues, and live Q&A demo reminders | 6-page Letter PDF |
| `InvestIQ_Judges_QA_Preparation.pdf` | 24 high-probability investor, technical, Cardano Plutus V3, AI safety, compliance, and roadmap Q&As backed by verified source paths | 5-page Letter PDF |

---

## Editable Sources & Rebuilding PDFs

All editable HTML/CSS/SVG documents and high-DPI captured screenshots live under `presentation/source/`:

- `source/pitch-deck.html` — 10-slide dark-gold HTML/CSS/SVG pitch deck
- `source/presentation-script.html` — Timed speaker script document
- `source/judges-qa.html` — 24-question judges Q&A preparation brief
- `source/assets/screenshots/` — Real `1440×900` dark-mode captures from the running InvestIQ app
- `source/build-pdfs.mjs` — Headless Chromium Playwright script that builds all three PDFs deterministically

### Regenerate All Three PDFs

Edit any `.html` file inside `presentation/source/` and run:

```bash
node presentation/source/build-pdfs.mjs
```

*(Uses Playwright Chromium headless shell; set `CHROMIUM_PATH=/path/to/chrome` if running in a different environment.)*

---

## Factual Scope Summary (Verified Against Codebase)

- **Active Today:** Plain-English dossiers for 10 major public companies, 19-asset multi-class discovery synced every 10s with live market quotes (Yahoo Finance + ADA/USD), 5-section server-side Gemini AI analyst, SSRF-hardened investment link & warning-sign verifier, 15+ CIP-30 wallet integration, strict `$0.00 / 0.00 ADA` account initialization, Admin portal (`/admin`), and two compiled Plutus V3 Aiken validators (`research_registry.ak` and `marketplace_escrow.ak`) wired to Demeter Preprod and Yaci DevKit.
- **Proposed / Roadmap (Explicitly Separated):** Commercial fee streams, interactive browser CIP-30 signing for registry anchoring & escrow settlement UI, Mainnet validator deployment (`validatorsDeployed: false` today), and live external regulated brokerage order execution (adapter scaffolded in `server/brokerage.ts`).

---

## Uploading to GitHub (`YungSlaiz53/DevExHackthon`)

This AI Studio workspace snapshot does not contain an active `.git` directory. To commit and push the `presentation/` folder from your local cloned repository:

```bash
# 1. Copy the presentation/ folder into your local clone of DevExHackthon
git status

# 2. Stage only the presentation package
git add presentation/

# 3. Verify tracked changes before committing
git diff --cached --stat

# 4. Commit and push to main
git commit -m "docs(pitch): add InvestIQ Cardano DevX Hackathon pitch deck, script, and Q&A package"
git push origin main
```
