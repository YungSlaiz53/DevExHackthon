use aiken/interval.{Interval, IntervalBound, IntervalBoundType}
use cardano/address.{Address, Credential, Script, VerificationKey}
use cardano/assets.{add, from_lovelace, zero}
use cardano/transaction.{
  InlineDatum, Input, NoDatum, Output, OutputReference, Transaction,
}
use contracts_library/settings/types.{SettingsDatum}
use protocol_settings.{ProtocolSettings}

pub const test_token_name = "INVESTIQ_CERT"

pub const test_policy_id =
  #"00000000000000000000000000000000000000000000000000000000"

pub const test_escrow_hash =
  #"22222222222222222222222222222222222222222222222222222222"

pub const test_settings_policy =
  #"11111111111111111111111111111111111111111111111111111111"

pub const test_settings_token_name = "settings"

pub const test_author_vkh =
  #"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"

pub const test_buyer_vkh =
  #"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"

pub const test_provider_vkh =
  #"cccccccccccccccccccccccccccccccccccccccccccccccccccccccc"

pub const test_other_vkh =
  #"dddddddddddddddddddddddddddddddddddddddddddddddddddddddd"

pub const test_sha256_hash =
  #"9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08"

pub const test_delivery_proof_hash =
  #"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"

pub fn test_author_cred() -> Credential {
  VerificationKey(test_author_vkh)
}

pub fn test_buyer_cred() -> Credential {
  VerificationKey(test_buyer_vkh)
}

pub fn test_provider_cred() -> Credential {
  VerificationKey(test_provider_vkh)
}

pub fn test_buyer_address() -> Address {
  address.from_verification_key(test_buyer_vkh)
}

pub fn test_provider_address() -> Address {
  address.from_verification_key(test_provider_vkh)
}

pub fn test_registry_address() -> Address {
  Address {
    payment_credential: Script(test_policy_id),
    stake_credential: None,
  }
}

pub fn test_escrow_address() -> Address {
  Address {
    payment_credential: Script(test_escrow_hash),
    stake_credential: None,
  }
}

pub fn mock_output_reference(index: Int) -> OutputReference {
  OutputReference {
    transaction_id: #"0000000000000000000000000000000000000000000000000000000000000000",
    output_index: index,
  }
}

pub fn mock_input(output_reference: OutputReference) -> Input {
  Input {
    output_reference,
    output: Output {
      address: address.from_verification_key(test_author_vkh),
      value: zero,
      datum: NoDatum,
      reference_script: None,
    },
  }
}

/// The Settings UTxO as a reference input: the settings NFT plus ADA, with
/// `pause_protocol` as the current value.
pub fn mock_settings_input(pause_protocol: Bool) -> Input {
  let current: Data = ProtocolSettings { pause_protocol }
  Input {
    output_reference: mock_output_reference(9),
    output: Output {
      address: address.from_script(test_settings_policy),
      value: from_lovelace(2_000_000)
        |> add(test_settings_policy, test_settings_token_name, 1),
      datum: InlineDatum(
        SettingsDatum { current, next: None, next_apply: None },
      ),
      reference_script: None,
    },
  }
}

/// A transaction carrying the Settings UTxO as a reference input.
pub fn with_settings(tx: Transaction, pause_protocol: Bool) -> Transaction {
  Transaction { ..tx, reference_inputs: [mock_settings_input(pause_protocol)] }
}

pub fn interval_after_inclusive(point: Int) -> Interval {
  Interval {
    lower_bound: IntervalBound {
      bound_type: IntervalBoundType.Finite(point),
      is_inclusive: True,
    },
    upper_bound: IntervalBound {
      bound_type: IntervalBoundType.PositiveInfinity,
      is_inclusive: True,
    },
  }
}
