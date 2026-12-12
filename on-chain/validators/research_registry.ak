use aiken/collection/dict
use aiken/collection/list
use aiken/primitive/bytearray
use cardano/address.{Address, Credential, Script}
use cardano/assets.{AssetName, PolicyId, add, from_asset, from_lovelace, quantity_of}
use cardano/transaction.{
  InlineDatum, Input, Output, OutputReference, Transaction, find_input, placeholder,
}
use contracts_library/authorization.{is_authorized}
use helpers.{
  mock_input, mock_output_reference, test_author_cred, test_author_vkh,
  test_other_vkh, test_policy_id, test_registry_address, test_settings_policy,
  test_settings_token_name, test_sha256_hash, test_token_name, with_settings,
}
use protocol_settings

// InvestIQ Research Verification Validator
//
// Anchors canonical 32-byte SHA-256 report fingerprints on Cardano using:
// 1. One-shot commitment token minting (unique seed UTxO prevents duplicate certs).
// 2. Pluggable authorization via `contracts_library/authorization` (supports
//    both VerificationKey signatures and Script withdraw-0).
// 3. Protocol pause gating via `contracts_library/settings`.
// 4. Immutable SHA-256 fingerprint preservation for independent verification.

pub type CommitmentDatum {
  report_id: ByteArray,
  sha256_hash: ByteArray,
  ticker: ByteArray,
  author: Credential,
  anchored_at_posix: Int,
  revoked: Bool,
}

pub type MintAction {
  Anchor
  Burn
}

pub type SpendAction {
  Revoke
  Close
}

validator research_registry(
  token_name: AssetName,
  seed_utxo: OutputReference,
  settings_policy: PolicyId,
  settings_token_name: AssetName,
) {
  mint(rdmr: MintAction, policy_id: PolicyId, tx: Transaction) {
    let settings =
      protocol_settings.read(tx, settings_policy, settings_token_name)
    expect !settings.pause_protocol

    let Transaction { inputs, outputs, mint, extra_signatories, withdrawals, .. } =
      tx

    expect [Pair(asset_name, amount)] =
      mint
        |> assets.tokens(policy_id)
        |> dict.to_pairs()

    when rdmr is {
      Anchor -> {
        expect Some(_seed) =
          list.find(inputs, fn(i) { i.output_reference == seed_utxo })
        expect amount == 1 && asset_name == token_name

        // Require the minted commitment NFT to land at this validator's script
        // address with a valid 32-byte SHA-256 CommitmentDatum and authorized author.
        let own_script_addr = Address {
          payment_credential: Script(policy_id),
          stake_credential: None,
        }
        expect [commitment_out] =
          list.filter(
            outputs,
            fn(o) {
              o.address == own_script_addr && quantity_of(
                o.value,
                policy_id,
                token_name,
              ) == 1
            },
          )
        expect InlineDatum(raw_datum) = commitment_out.datum
        expect datum: CommitmentDatum = raw_datum

        and {
          bytearray.length(datum.report_id) > 0,
          bytearray.length(datum.sha256_hash) == 32,
          bytearray.length(datum.ticker) > 0,
          !datum.revoked,
          is_authorized(datum.author, extra_signatories, withdrawals),
        }
      }

      Burn -> amount == -1 && asset_name == token_name
    }
  }

  spend(
    datum_opt: Option<CommitmentDatum>,
    rdmr: SpendAction,
    own_ref: OutputReference,
    tx: Transaction,
  ) {
    let settings =
      protocol_settings.read(tx, settings_policy, settings_token_name)
    expect !settings.pause_protocol

    expect Some(datum) = datum_opt
    expect Some(own_input) = find_input(tx.inputs, own_ref)
    let own_address = own_input.output.address
    expect Script(own_policy) = own_address.payment_credential

    // Double-satisfaction guard: only one commitment UTxO from this script per tx.
    let own_inputs =
      list.filter(tx.inputs, fn(i) { i.output.address == own_address })
    expect list.length(own_inputs) == 1

    expect is_authorized(datum.author, tx.extra_signatories, tx.withdrawals)

    when rdmr is {
      Revoke -> {
        expect !datum.revoked
        expect [cont_out] =
          list.filter(
            tx.outputs,
            fn(o) {
              o.address == own_address && quantity_of(
                o.value,
                own_policy,
                token_name,
              ) == 1
            },
          )
        expect InlineDatum(raw_next) = cont_out.datum
        expect next_datum: CommitmentDatum = raw_next
        // Fingerprint and metadata stay immutable; only `revoked` flips to True.
        and {
          next_datum.report_id == datum.report_id,
          next_datum.sha256_hash == datum.sha256_hash,
          next_datum.ticker == datum.ticker,
          next_datum.author == datum.author,
          next_datum.anchored_at_posix == datum.anchored_at_posix,
          next_datum.revoked == True,
        }
      }

      Close -> {
        expect [Pair(asset_name, amount)] =
          tx.mint
            |> assets.tokens(own_policy)
            |> dict.to_pairs()
        amount == -1 && asset_name == token_name
      }
    }
  }

  else(_) {
    fail
  }
}

// --------------------------------- TESTS --------------------------------------

fn sample_commitment(sha256_hash: ByteArray, revoked: Bool) -> CommitmentDatum {
  CommitmentDatum {
    report_id: "rep-nvda-q4",
    sha256_hash,
    ticker: "NVDA",
    author: test_author_cred(),
    anchored_at_posix: 1_765_000_000_000,
    revoked,
  }
}

fn commitment_output(datum: CommitmentDatum) -> Output {
  let raw: Data = datum
  Output {
    address: test_registry_address(),
    value: from_lovelace(2_000_000)
      |> add(test_policy_id, test_token_name, 1),
    datum: InlineDatum(raw),
    reference_script: None,
  }
}

test success_anchor_valid_sha256_commitment() {
  let seed = mock_output_reference(0)
  let datum = sample_commitment(test_sha256_hash, False)
  let tx =
    Transaction {
      ..placeholder,
      inputs: [mock_input(seed)],
      outputs: [commitment_output(datum)],
      mint: from_asset(test_policy_id, test_token_name, 1),
      extra_signatories: [test_author_vkh],
    }
      |> with_settings(False)
  research_registry.mint(
    test_token_name,
    seed,
    test_settings_policy,
    test_settings_token_name,
    Anchor,
    test_policy_id,
    tx,
  )
}

test fail_anchor_invalid_sha256_length() fail {
  let seed = mock_output_reference(0)
  let bad_datum = sample_commitment(#"deadbeef", False)
  let tx =
    Transaction {
      ..placeholder,
      inputs: [mock_input(seed)],
      outputs: [commitment_output(bad_datum)],
      mint: from_asset(test_policy_id, test_token_name, 1),
      extra_signatories: [test_author_vkh],
    }
      |> with_settings(False)
  research_registry.mint(
    test_token_name,
    seed,
    test_settings_policy,
    test_settings_token_name,
    Anchor,
    test_policy_id,
    tx,
  )
}

test fail_anchor_unauthorized_author() fail {
  let seed = mock_output_reference(0)
  let datum = sample_commitment(test_sha256_hash, False)
  let tx =
    Transaction {
      ..placeholder,
      inputs: [mock_input(seed)],
      outputs: [commitment_output(datum)],
      mint: from_asset(test_policy_id, test_token_name, 1),
      extra_signatories: [test_other_vkh],
    }
      |> with_settings(False)
  research_registry.mint(
    test_token_name,
    seed,
    test_settings_policy,
    test_settings_token_name,
    Anchor,
    test_policy_id,
    tx,
  )
}

test fail_anchor_when_protocol_paused() fail {
  let seed = mock_output_reference(0)
  let datum = sample_commitment(test_sha256_hash, False)
  let tx =
    Transaction {
      ..placeholder,
      inputs: [mock_input(seed)],
      outputs: [commitment_output(datum)],
      mint: from_asset(test_policy_id, test_token_name, 1),
      extra_signatories: [test_author_vkh],
    }
      |> with_settings(True)
  research_registry.mint(
    test_token_name,
    seed,
    test_settings_policy,
    test_settings_token_name,
    Anchor,
    test_policy_id,
    tx,
  )
}

test success_authorized_revoke_preserves_hash() {
  let own_ref = mock_output_reference(1)
  let current = sample_commitment(test_sha256_hash, False)
  let revoked = sample_commitment(test_sha256_hash, True)
  let own_in =
    Input {
      output_reference: own_ref,
      output: commitment_output(current),
    }
  let tx =
    Transaction {
      ..placeholder,
      inputs: [own_in],
      outputs: [commitment_output(revoked)],
      extra_signatories: [test_author_vkh],
    }
      |> with_settings(False)
  research_registry.spend(
    test_token_name,
    mock_output_reference(0),
    test_settings_policy,
    test_settings_token_name,
    Some(current),
    Revoke,
    own_ref,
    tx,
  )
}

test fail_revoke_tampering_hash() fail {
  let own_ref = mock_output_reference(1)
  let current = sample_commitment(test_sha256_hash, False)
  let tampered =
    sample_commitment(
      #"1111111111111111111111111111111111111111111111111111111111111111",
      True,
    )
  let own_in =
    Input {
      output_reference: own_ref,
      output: commitment_output(current),
    }
  let tx =
    Transaction {
      ..placeholder,
      inputs: [own_in],
      outputs: [commitment_output(tampered)],
      extra_signatories: [test_author_vkh],
    }
      |> with_settings(False)
  research_registry.spend(
    test_token_name,
    mock_output_reference(0),
    test_settings_policy,
    test_settings_token_name,
    Some(current),
    Revoke,
    own_ref,
    tx,
  )
}
