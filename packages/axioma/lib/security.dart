/// security: Entry Point Granular para Criptografía, Firmas, Key Pools y Resiliencia (§39, §45).
///
/// Expone verificación PTG/EdDSA, serialización JCS, pools de llaves LLM,
/// circuit breaker global y guardias de recursos Pure Dart.
library;

export 'src/shared/models/signature_model.dart';
export 'src/crypto/ptg_token_verifier.dart';
export 'src/crypto/canonical_jcs.dart';
export 'src/crypto/webhook_hmac_verifier.dart';
export 'src/shared/key_pool_base.dart';
export 'src/shared/gemini_key_pool.dart';
export 'src/shared/claude_key_pool.dart';
export 'src/shared/global_circuit_breaker.dart';
export 'src/shared/resource_guard.dart';
export 'src/shared/isolate_throttle.dart';
export 'src/security/security_exceptions.dart';
export 'src/security/webhook_signature_validator.dart';
export 'src/security/prompt_sanitizer.dart';
