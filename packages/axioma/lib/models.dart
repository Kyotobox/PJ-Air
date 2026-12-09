/// models: Entry Point Granular para Modelos de Dominio e Ingestión Pure Dart (§39).
///
/// Expone modelos de entidades de activos, registros de fuentes de ingestión
/// y modelos de catálogo sin acoplamiento a frameworks de UI.
library;

export 'src/models/asset_entity.dart';
export 'src/models/ingestion_source_record.dart';
export 'src/models/catalog_ledger.dart';
export 'src/models/catalog_update_result.dart';
export 'src/models/catalog_part.dart';
export 'src/models/vehicle_entity.dart';
export 'src/models/part_category.dart';
export 'src/models/wholesaler_entity.dart';
export 'src/models/cross_fitment_dto.dart';
export 'src/models/fitment_entity.dart';

// Enums de Flujo Financiero
export 'src/shared/enums/cash_enums.dart';

// Modelos e Interfaces Canónicas
export 'src/shared/models/nexus_state.dart';
export 'src/interfaces/atomic_contract.dart';
export 'src/interfaces/product_essence.dart';
export 'src/interfaces/user_identity_essence.dart';
export 'src/interfaces/i_canonical_matcher.dart';

// Design Tokens y Contratos de UI Puros (§39)
export 'src/tokens/tokens.dart';
export 'src/ui/semantic_tokens.dart';
export 'src/ui/contrast_calculator.dart';
export 'src/ui/ui_exceptions.dart';

// Manifiestos y Perfiles de Búnker
export 'src/models/daemon_manifest.dart';
export 'src/models/daemon_composite_state.dart';
export 'src/models/fleet_alert_event.dart';
export 'src/models/bunker_profile_v2.dart';
export 'src/models/bunker_profile_legacy_adapter.dart';
