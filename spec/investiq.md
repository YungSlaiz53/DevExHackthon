# InvestIQ Protocol Specification

## Overview

InvestIQ combines two Plutus V3 smart contracts built with Aiken and `contracts-library` (`contracts-library-aiken v0.1.0` + `@contracts-library/meshjs 0.2.0`):

1. **`research_registry`** — Anchors canonical 32-byte SHA-256 investment research report fingerprints on Cardano via a one-shot commitment token and immutable inline `CommitmentDatum`.
2. **`marketplace_escrow`** — Locks buyer ADA payments under validator control for premium research listings, enforces provider delivery attestation (`MarkDelivered`) before settlement, supports buyer approval (`ApproveAndRelease`), and allows buyer refunds after `expiry_posix` (`ClaimRefund`).

Both validators compose:
- **`contracts_library/authorization`** (`is_authorized`) for pluggable `VerificationKey` and `Script` (withdraw-0) credentials.
- **`contracts_library/settings`** (`protocol_settings.read`) for protocol-wide pause governance (`pause_protocol`).

## Validators

### `research_registry` (Mint + Spend)
- Parameters: `(token_name, seed_utxo, settings_policy, settings_token_name)`
- Datum (`CommitmentDatum`): `report_id`, `sha256_hash` (strictly 32 bytes), `ticker`, `author` (`Credential`), `anchored_at_posix`, `revoked`.
- Invariants:
  - One-shot seed UTxO guarantees commitment uniqueness.
  - `sha256_hash` is strictly 32 bytes and cannot be altered during `Revoke`.
  - Only `author` credential may anchor or revoke/close.

### `marketplace_escrow` (Spend)
- Parameters: `(settings_policy, settings_token_name)`
- Datum (`EscrowDatum`): `listing_id`, `report_sha256`, `buyer`, `provider`, `buyer_address`, `provider_address`, `price_lovelace`, `expiry_posix`, `delivered`, `delivery_proof_hash`.
- Invariants:
  - `ApproveAndRelease` requires `delivered == True`, `buyer` authorization, full payout `>= price_lovelace` to `provider_address`, and no leftover script output.
  - `ClaimRefund` requires `buyer` authorization and `tx.validity_range` strictly after `expiry_posix`.
  - Double-satisfaction protection: at most one input from the escrow script address per transaction.
