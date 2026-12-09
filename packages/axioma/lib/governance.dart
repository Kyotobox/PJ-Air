/// governance: Entry Point Granular para Gobernanza, Auditoría CAR/PPM, Telemetría MCCV y Despacho (§39, §48).
///
/// Expone motores de gobernanza, telemetría de odómetro, verificación de manifiestos,
/// batching dinámico y utilidades de pruebas Pure Dart sin depender del barrel monolítico.
library;

// Versión y Guardias de Plataforma
export 'src/axiom_version.dart';
export 'src/platform_guard.dart';
export 'src/shared/utils/forensic_utils.dart';
export 'src/shared/models/nexus_state.dart';
export 'src/storage/test_database_factory.dart';

// Factoría, Despacho y Predicción
export 'src/factory/dynamic_task_batcher.dart';
export 'src/spc/ppm_prediction_engine.dart';

// Causal Analysis & Resolution (CAR)
export 'src/car/ast_variance_stabilizer.dart';
export 'src/car/quarantine_lifecycle_evaluator.dart';
export 'src/car/ast_signature_extractor.dart';
export 'src/car/car_engine.dart';
export 'src/car/user_signal_car_connector.dart';

// Esquemas y Contratos de Control
export 'src/schema/control_registry.dart';
export 'src/schema/data_contract.dart';
export 'src/schema/llm_pool_contract.dart';

// Análisis Estático y RepoMap
export 'src/neural/ast_feature_extractor.dart';
export 'src/neural/repomap_generator.dart';
export 'src/analysis/product_leak_linter.dart';

// Compuertas de Gobernanza y Telemetría MCCV v3
export 'src/governance/bunker_profile.dart'
    show LocalFirstContract, LocalFirstNonReplicationException;
export 'src/governance/sprint_sequence_validator.dart';
export 'src/governance/takeover_rebound_gate.dart';
export 'src/governance/upstream_pointer.dart';
export 'src/governance/bunker_skill_filter.dart';
export 'src/governance/atomic_task_bifurcator.dart';
export 'src/governance/governance_reconciler.dart';
export 'src/governance/deferred_trigger.dart';
export 'src/governance/ontological_scope_gate.dart';
export 'src/governance/cross_node_policy_gate.dart';
export 'src/governance/backlog_validator.dart';
export 'src/governance/validation_codes.dart';
export 'src/governance/ast_validator.dart';
export 'src/governance/governance_exceptions.dart';
export 'src/governance/directive_classifier.dart';
export 'src/governance/counterweight_gate.dart';
export 'src/governance/rules_budget_validator.dart';
export 'src/governance/satellite_vaccine_models.dart';
export 'src/governance/fleet_sanitizer_models.dart';
export 'src/governance/transcript_integrity_gate.dart';
export 'src/governance/fiduciary_valuation_models.dart';
export 'src/governance/odometer_exceptions.dart';
export 'src/governance/token_telemetry_extractor.dart';
export 'src/governance/model_capability_profile.dart';
export 'src/governance/mccv_v3_calculator.dart';
export 'src/governance/kernel_version_guard.dart';
export 'src/governance/sprint_promotion_engine.dart';
export 'src/governance/fleet_manifest_models.dart';
export 'src/governance/governance_manifest_service.dart';
export 'src/portal/fleet_dropzone_router.dart';
