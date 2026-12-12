use aiken/collection/list
use aiken/interval
use aiken/primitive/bytearray
use cardano/address.{Address, Credential}
use cardano/assets.{PolicyId, AssetName, from_lovelace, lovelace_of}
use cardano/transaction.{
  InlineDatum, Input, NoDatum, Output, OutputReference, Transaction, find_input,
  placeholder,
}
use contracts_library/authorization.{is_authorized}
use helpers.{
  interval_after_inclusive, mock_output_reference, test_buyer_address,
  test_buyer_cred, test_buyer_vkh, test_delivery_proof_hash, test_escrow_address,
  test_other_vkh, test_provider_address, test_provider_cred, test_provider_vkh,
  test_settings_policy, test_settings_token_name, test_sha256_hash, with_settings,
}
use protocol_settings

// InvestIQ Research Marketplace Escrow Validator
//
// Governs ADA payments between research buyers and analysts/providers:
// 1. Buyer locks ADA >= price_lovelace under validator control.
// 2. Provider records delivery attestation (`MarkDelivered`) with a 32-byte
//    SHA-256 proof hash before funds can be released.
// 3. Buyer approves & releases ADA to `provider_address` (`ApproveAndRelease`).
// 4. After `expiry_posix`, buyer can claim a full refund (`ClaimRefund`).
// 5. Enforces single-script-input per transaction to prevent double-satisfaction
//    and gates settlement/delivery on `contracts_library/settings` pause state.

pub type EscrowDatum {
  listing_id: ByteArray,
  report_sha256: ByteArray,
  buyer: Credential,
  provider: Credential,
  buyer_address: Address,
  provider_address: Address,
  price_lovelace: Int,
  expiry_posix: Int,
  delivered: Bool,
  delivery_proof_hash: Option<ByteArray>,
}

pub type EscrowAction {
  MarkDelivered { proof_hash: ByteArray }
  ApproveAndRelease
  ClaimRefund
}

fn paid_to_address(outputs: List<Output>, target: Address, min_lovelace: Int) -> Bool {
  let total =
    list.foldl(
      outputs,
      0,
      fn(out, acc) {
        if out.address == target {
          acc + lovelace_of(out.value)
        } else {
          acc
        }
      },
    )
  total >= min_lovelace
}

validator marketplace_escrow(
  settings_policy: PolicyId,
  settings_token_name: AssetName,
) {
  spend(
    datum_opt: Option<EscrowDatum>,
    rdmr: EscrowAction,
    own_ref: OutputReference,
    tx: Transaction,
  ) {
    let settings =
      protocol_settings.read(tx, settings_policy, settings_token_name)

    expect Some(datum) = datum_opt
    expect datum.price_lovelace > 0
    expect bytearray.length(datum.report_sha256) == 32
    expect Some(own_input) = find_input(tx.inputs, own_ref)

    let own_address = own_input.output.address
    let locked_lovelace = lovelace_of(own_input.output.value)

    // Double-satisfaction protection: only 1 escrow UTxO from this script
    // address may be spent in a single transaction.
    let script_inputs =
      list.filter(tx.inputs, fn(i) { i.output.address == own_address })
    expect list.length(script_inputs) == 1

    when rdmr is {
      MarkDelivered { proof_hash } -> {
        expect !settings.pause_protocol
        expect !datum.delivered
        expect bytearray.length(proof_hash) == 32
        expect
          is_authorized(datum.provider, tx.extra_signatories, tx.withdrawals)

        expect [cont_out] =
          list.filter(tx.outputs, fn(o) { o.address == own_address })
        expect InlineDatum(raw_next) = cont_out.datum
        expect next: EscrowDatum = raw_next

        and {
          lovelace_of(cont_out.value) >= locked_lovelace,
          next.listing_id == datum.listing_id,
          next.report_sha256 == datum.report_sha256,
          next.buyer == datum.buyer,
          next.provider == datum.provider,
          next.buyer_address == datum.buyer_address,
          next.provider_address == datum.provider_address,
          next.price_lovelace == datum.price_lovelace,
          next.expiry_posix == datum.expiry_posix,
          next.delivered == True,
          next.delivery_proof_hash == Some(proof_hash),
        }
      }

      ApproveAndRelease -> {
        expect !settings.pause_protocol
        expect datum.delivered == True
        expect is_authorized(datum.buyer, tx.extra_signatories, tx.withdrawals)

        // Prevent leaving residual escrow state behind (single settlement).
        let remaining_at_script =
          list.filter(tx.outputs, fn(o) { o.address == own_address })
        expect list.is_empty(remaining_at_script)

        paid_to_address(tx.outputs, datum.provider_address, datum.price_lovelace)
      }

      ClaimRefund -> {
        expect is_authorized(datum.buyer, tx.extra_signatories, tx.withdrawals)
        expect interval.is_entirely_after(tx.validity_range, datum.expiry_posix)

        let remaining_at_script =
          list.filter(tx.outputs, fn(o) { o.address == own_address })
        expect list.is_empty(remaining_at_script)

        paid_to_address(tx.outputs, datum.buyer_address, datum.price_lovelace)
      }
    }
  }

  else(_) {
    fail
  }
}

// --------------------------------- TESTS --------------------------------------

const test_expiry = 1_770_000_000_000

const test_price = 25_000_000

fn sample_escrow(delivered: Bool) -> EscrowDatum {
  EscrowDatum {
    listing_id: "listing-nvda-deep-dive",
    report_sha256: test_sha256_hash,
    buyer: test_buyer_cred(),
    provider: test_provider_cred(),
    buyer_address: test_buyer_address(),
    provider_address: test_provider_address(),
    price_lovelace: test_price,
    expiry_posix: test_expiry,
    delivered,
    delivery_proof_hash: if delivered {
      Some(test_delivery_proof_hash)
    } else {
      None
    },
  }
}

fn escrow_input(ref: OutputReference, datum: EscrowDatum) -> Input {
  let raw: Data = datum
  Input {
    output_reference: ref,
    output: Output {
      address: test_escrow_address(),
      value: from_lovelace(test_price),
      datum: InlineDatum(raw),
      reference_script: None,
    },
  }
}

fn payout_output(addr: Address, amount: Int) -> Output {
  Output {
    address: addr,
    value: from_lovelace(amount),
    datum: NoDatum,
    reference_script: None,
  }
}

test success_provider_marks_delivered() {
  let own_ref = mock_output_reference(0)
  let current = sample_escrow(False)
  let next_raw: Data = sample_escrow(True)
  let cont_out =
    Output {
      address: test_escrow_address(),
      value: from_lovelace(test_price),
      datum: InlineDatum(next_raw),
      reference_script: None,
    }
  let tx =
    Transaction {
      ..placeholder,
      inputs: [escrow_input(own_ref, current)],
      outputs: [cont_out],
      extra_signatories: [test_provider_vkh],
    }
      |> with_settings(False)
  marketplace_escrow.spend(
    test_settings_policy,
    test_settings_token_name,
    Some(current),
    MarkDelivered { proof_hash: test_delivery_proof_hash },
    own_ref,
    tx,
  )
}

test fail_non_provider_marks_delivered() fail {
  let own_ref = mock_output_reference(0)
  let current = sample_escrow(False)
  let next_raw: Data = sample_escrow(True)
  let cont_out =
    Output {
      address: test_escrow_address(),
      value: from_lovelace(test_price),
      datum: InlineDatum(next_raw),
      reference_script: None,
    }
  let tx =
    Transaction {
      ..placeholder,
      inputs: [escrow_input(own_ref, current)],
      outputs: [cont_out],
      extra_signatories: [test_other_vkh],
    }
      |> with_settings(False)
  marketplace_escrow.spend(
    test_settings_policy,
    test_settings_token_name,
    Some(current),
    MarkDelivered { proof_hash: test_delivery_proof_hash },
    own_ref,
    tx,
  )
}

test success_buyer_approves_and_releases() {
  let own_ref = mock_output_reference(0)
  let current = sample_escrow(True)
  let tx =
    Transaction {
      ..placeholder,
      inputs: [escrow_input(own_ref, current)],
      outputs: [payout_output(test_provider_address(), test_price)],
      extra_signatories: [test_buyer_vkh],
    }
      |> with_settings(False)
  marketplace_escrow.spend(
    test_settings_policy,
    test_settings_token_name,
    Some(current),
    ApproveAndRelease,
    own_ref,
    tx,
  )
}

test fail_release_before_delivery() fail {
  let own_ref = mock_output_reference(0)
  let current = sample_escrow(False)
  let tx =
    Transaction {
      ..placeholder,
      inputs: [escrow_input(own_ref, current)],
      outputs: [payout_output(test_provider_address(), test_price)],
      extra_signatories: [test_buyer_vkh],
    }
      |> with_settings(False)
  marketplace_escrow.spend(
    test_settings_policy,
    test_settings_token_name,
    Some(current),
    ApproveAndRelease,
    own_ref,
    tx,
  )
}

test fail_release_when_paused() fail {
  let own_ref = mock_output_reference(0)
  let current = sample_escrow(True)
  let tx =
    Transaction {
      ..placeholder,
      inputs: [escrow_input(own_ref, current)],
      outputs: [payout_output(test_provider_address(), test_price)],
      extra_signatories: [test_buyer_vkh],
    }
      |> with_settings(True)
  marketplace_escrow.spend(
    test_settings_policy,
    test_settings_token_name,
    Some(current),
    ApproveAndRelease,
    own_ref,
    tx,
  )
}

test fail_release_double_satisfaction() fail {
  let ref1 = mock_output_reference(0)
  let ref2 = mock_output_reference(1)
  let current = sample_escrow(True)
  let tx =
    Transaction {
      ..placeholder,
      inputs: [escrow_input(ref1, current), escrow_input(ref2, current)],
      outputs: [payout_output(test_provider_address(), test_price)],
      extra_signatories: [test_buyer_vkh],
    }
      |> with_settings(False)
  marketplace_escrow.spend(
    test_settings_policy,
    test_settings_token_name,
    Some(current),
    ApproveAndRelease,
    ref1,
    tx,
  )
}

test fail_release_underpaid_provider() fail {
  let own_ref = mock_output_reference(0)
  let current = sample_escrow(True)
  let tx =
    Transaction {
      ..placeholder,
      inputs: [escrow_input(own_ref, current)],
      outputs: [payout_output(test_provider_address(), test_price - 1_000_000)],
      extra_signatories: [test_buyer_vkh],
    }
      |> with_settings(False)
  marketplace_escrow.spend(
    test_settings_policy,
    test_settings_token_name,
    Some(current),
    ApproveAndRelease,
    own_ref,
    tx,
  )
}

test success_buyer_refund_after_expiry() {
  let own_ref = mock_output_reference(0)
  let current = sample_escrow(False)
  let tx =
    Transaction {
      ..placeholder,
      inputs: [escrow_input(own_ref, current)],
      outputs: [payout_output(test_buyer_address(), test_price)],
      extra_signatories: [test_buyer_vkh],
      validity_range: interval_after_inclusive(test_expiry + 1),
    }
      |> with_settings(False)
  marketplace_escrow.spend(
    test_settings_policy,
    test_settings_token_name,
    Some(current),
    ClaimRefund,
    own_ref,
    tx,
  )
}

test fail_refund_before_expiry() fail {
  let own_ref = mock_output_reference(0)
  let current = sample_escrow(False)
  let tx =
    Transaction {
      ..placeholder,
      inputs: [escrow_input(own_ref, current)],
      outputs: [payout_output(test_buyer_address(), test_price)],
      extra_signatories: [test_buyer_vkh],
      validity_range: interval_after_inclusive(test_expiry - 100),
    }
      |> with_settings(False)
  marketplace_escrow.spend(
    test_settings_policy,
    test_settings_token_name,
    Some(current),
    ClaimRefund,
    own_ref,
    tx,
  )
}

test fail_unauthorized_refund() fail {
  let own_ref = mock_output_reference(0)
  let current = sample_escrow(False)
  let tx =
    Transaction {
      ..placeholder,
      inputs: [escrow_input(own_ref, current)],
      outputs: [payout_output(test_buyer_address(), test_price)],
      extra_signatories: [test_other_vkh],
      validity_range: interval_after_inclusive(test_expiry + 1),
    }
      |> with_settings(False)
  marketplace_escrow.spend(
    test_settings_policy,
    test_settings_token_name,
    Some(current),
    ClaimRefund,
    own_ref,
    tx,
  )
}
