# InvestIQ — DevExHackthon

**Submitted Repository:** https://github.com/YungSlaiz53/DevExHackthon  
**Event:** Cardano DevX Hackathon 2026 (`# DevExHackthon` / DevEx Hackathon)

InvestIQ is an institutional-grade investment research, cryptographic verification, and premium research marketplace built on Cardano using the official [`cardano-init`](https://github.com/input-output-hk/cardano-init) monorepo and IOG's [`contracts-library`](https://github.com/input-output-hk/contracts-library).

## Architecture

```text
investiq/
├── Justfile                    # Task orchestration (cardano-init)
├── AGENTS.md                   # Guidance for AI coding agents (CLAUDE.md imports it)
├── on-chain/                   # Aiken Plutus V3 validators (research_registry & marketplace_escrow)
├── off-chain/                  # MeshJS TypeScript tx builders + @contracts-library/meshjs
├── devnet/                     # Yaci DevKit local devnet & integration smoke test
├── blueprint/                  # CIP-57 Plutus blueprint (plutus.json)
├── spec/                       # Protocol specification in Markdown
├── src/                        # React + TypeScript + Vite frontend (12 pages)
├── server/                     # Node.js + TypeScript Express API routes
├── server.ts                   # Port 3000 entrypoint (Vite dev middleware + API)
├── .env.example                # Demeter Preprod & AI Studio env template
└── README.md
```

## Quick Start

```bash
# Cardano protocol tasks (via cardano-init Justfile)
just build          # Build Aiken validators -> blueprint/plutus.json -> off-chain MeshJS lib
just test           # Run Aiken validator tests, MeshJS unit tests, and Yaci smoke check
just clean          # Clean Cardano build artifacts

# Full-stack InvestIQ web application (port 3000)
npm install
npm run dev         # Starts Express API + Vite React TypeScript dashboard on 0.0.0.0:3000
```

## On-Chain: Aiken + `contracts-library-aiken`

- `on-chain/validators/research_registry.ak`: Canonical SHA-256 report fingerprint commitments, pluggable `contracts_library/authorization` (`VerificationKey` or `Script` withdraw-0), one-shot commitment NFT minting, and `contracts-library` Settings protocol pause checks.
- `on-chain/validators/marketplace_escrow.ak`: Research marketplace ADA escrow locking, provider delivery attestation, buyer approval & single-settlement release, post-expiry buyer refund, and double-satisfaction protection.

```bash
just build-on-chain
just test-on-chain
```

## Off-Chain: MeshJS + `@contracts-library/meshjs`

```bash
just build-off-chain
just test-off-chain
```

## Cardano Infrastructure (Demeter Preprod & Yaci DevKit)

Provisioned Demeter Preprod ports (configure actual URLs and credentials in `.env` / environment secrets — never commit secrets):

- **Blockfrost:** `preprodblockfrost-lmkx44` (`BLOCKFROST_API_URL`, `BLOCKFROST_PROJECT_ID`)
- **Ogmios:** `preprodogmios-1qhlr4` (`OGMIOS_URL`)
- **Kupo:** `preprodkupo-wnl1o2` (`KUPO_URL`)
- **Submit API:** `preprodsubmitapi-xqw6e8` (`SUBMIT_API_URL`)

For local devnet testing via Yaci DevKit (`just -f devnet/Justfile dev`), `devnet` writes `INDEXER_URL` into `.env` automatically and `just test-integration` probes the local indexer.
