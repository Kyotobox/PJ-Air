/// governance_manifest_service.dart — Sustrato Normativo y Handshake Tripartito en Pure Dart (§4, §6, §39, §48).
///
/// Implementa el servicio de admisión de nodos federados y clasificación de rutas:
/// 1. Cálculo criptográfico de digest D* e invariantes I* usando JCS RFC 8785.
/// 2. Protocolo de Handshake Tripartito (ACTIVE, DEGRADED, REJECT).
/// 3. Tipado semántico de árbol de directorios (SOURCE, GENERATED, EPHEMERAL, STORAGE).
library;

import 'dart:io';
import '../crypto/canonical_jcs.dart';
import 'fleet_manifest_models.dart';

const String currentSchemaVersion = '3.4.0';
const String currentGovernanceSpec = 'G-SPEC-7';

/// Veredicto de admisión de un nodo en la tripartita federada.
enum AdmissionVerdict {
  active('ACTIVE'),
  degraded('DEGRADED'),
  reject('REJECT');

  final String value;
  const AdmissionVerdict(this.value);

  @override
  String toString() => value;
}

/// Modo operativo autorizado según el veredicto de admisión.
enum AdmissionMode {
  readWrite('READ_WRITE'),
  readOnly('READ_ONLY'),
  none('NONE');

  final String value;
  const AdmissionMode(this.value);

  @override
  String toString() => value;
}

/// Resultado estructurado del Handshake de Admisión Tripartita.
class AdmissionHandshakeResult {
  final AdmissionVerdict verdict;
  final AdmissionMode mode;
  final String reason;
  final String nodeId;

  const AdmissionHandshakeResult({
    required this.verdict,
    required this.mode,
    required this.reason,
    required this.nodeId,
  });

  Map<String, dynamic> toJson() => <String, dynamic>{
    'verdict': verdict.value,
    'mode': mode.value,
    'reason': reason,
    'node_id': nodeId,
  };

  @override
  String toString() =>
      'AdmissionHandshakeResult(verdict: ${verdict.value}, mode: ${mode.value}, reason: $reason, node_id: $nodeId)';
}

/// Resultado de la clasificación semántica de una ruta según el manifiesto.
class PathClassificationResult {
  final bool matched;
  final String path;
  final String owner;
  final String classification;
  final bool expectedDirty;
  final String severity;
  final int? ttlHours;
  final String? pruner;
  final String? ttlField;
  final String? reaper;

  const PathClassificationResult({
    required this.matched,
    required this.path,
    required this.owner,
    required this.classification,
    required this.expectedDirty,
    required this.severity,
    this.ttlHours,
    this.pruner,
    this.ttlField,
    this.reaper,
  });

  Map<String, dynamic> toJson() => <String, dynamic>{
    'matched': matched,
    'path': path,
    'owner': owner,
    'class': classification,
    'expected_dirty': expectedDirty,
    'severity': severity,
    if (ttlHours != null) 'ttl_hours': ttlHours,
    if (pruner != null) 'pruner': pruner,
    if (ttlField != null) 'ttl_field': ttlField,
    if (reaper != null) 'reaper': reaper,
  };

  @override
  String toString() =>
      'PathClassificationResult(matched: $matched, path: $path, owner: $owner, class: $classification, expectedDirty: $expectedDirty)';
}

/// Servicio canónico de gestión del sustrato normativo y admisión federada.
class GovernanceManifestService {
  final FleetManifest manifest;
  late final String canonicalJson;
  late final String manifestDigest;
  late final String invariantsHash;

  GovernanceManifestService({
    FleetManifest? manifest,
    String? manifestPath,
    Map<String, dynamic>? rawData,
  }) : manifest = _resolveManifest(manifest, manifestPath, rawData) {
    canonicalJson = canonicalJcs(this.manifest.rawMap);
    manifestDigest = 'sha256:${computeSha256(canonicalJson)}';
    invariantsHash =
        'sha256:${computeSha256(canonicalJcs(this.manifest.invariants))}';
  }

  static FleetManifest _resolveManifest(
    FleetManifest? manifest,
    String? manifestPath,
    Map<String, dynamic>? rawData,
  ) {
    if (manifest != null) return manifest;
    if (rawData != null) return FleetManifest.fromMap(rawData);
    if (manifestPath != null) {
      final File file = File(manifestPath);
      if (!file.existsSync()) {
        throw ManifestModelException(
          'Manifiesto no encontrado en: $manifestPath',
        );
      }
      return FleetManifest.fromSource(file.readAsStringSync());
    }
    throw const ManifestModelException(
      'Debe proveerse manifest, manifestPath o rawData',
    );
  }

  /// Evalúa el handshake de admisión de un nodo en la tripartita (Kernel, Smart, Automa).
  AdmissionHandshakeResult evaluateAdmissionHandshake({
    required String nodeId,
    required String incomingManifestDigest,
    required String schemaVersion,
    required String incomingInvariantsHash,
  }) {
    if (nodeId.trim().isEmpty) {
      throw const ManifestModelException(
        'node_id no puede ser nulo o vacío en handshake de admisión.',
      );
    }

    // 1. Validación de esquema e invariantes nucleares (rechazo fail-closed)
    if (schemaVersion != manifest.version) {
      return AdmissionHandshakeResult(
        verdict: AdmissionVerdict.reject,
        mode: AdmissionMode.none,
        reason: 'SCHEMA_MISMATCH: $schemaVersion != ${manifest.version}',
        nodeId: nodeId,
      );
    }

    if (incomingInvariantsHash != invariantsHash) {
      return AdmissionHandshakeResult(
        verdict: AdmissionVerdict.reject,
        mode: AdmissionMode.none,
        reason: 'INVARIANTS_MISMATCH',
        nodeId: nodeId,
      );
    }

    // 2. Validación de Digest canónico (D*)
    if (incomingManifestDigest != manifestDigest) {
      return AdmissionHandshakeResult(
        verdict: AdmissionVerdict.degraded,
        mode: AdmissionMode.readOnly,
        reason: 'MANIFEST_DIGEST_DRIFT',
        nodeId: nodeId,
      );
    }

    // 3. Admisión plena (3/3 coincidentes)
    return AdmissionHandshakeResult(
      verdict: AdmissionVerdict.active,
      mode: AdmissionMode.readWrite,
      reason: 'EXACT_PARITY_VERIFIED',
      nodeId: nodeId,
    );
  }

  /// Tipado semántico de árbol: clasifica una ruta en su dueño, clase, expectativa y severidad.
  PathClassificationResult classifyPath(String targetPath) {
    final String normalized = targetPath.replaceAll(r'\', '/');

    JurisdictionRule? matchedRule;
    int longestPrefixLen = -1;

    for (final JurisdictionRule rule in manifest.jurisdictions) {
      final String prefix = rule.prefix.replaceAll(r'\', '/');
      if (normalized.startsWith(prefix) && prefix.length > longestPrefixLen) {
        longestPrefixLen = prefix.length;
        matchedRule = rule;
      }
    }

    if (matchedRule != null) {
      return PathClassificationResult(
        matched: true,
        path: normalized,
        owner: matchedRule.owner,
        classification: matchedRule.classification.value,
        expectedDirty: matchedRule.expectedDirty,
        severity: matchedRule.severity,
        ttlHours: matchedRule.ttlHours,
        pruner: matchedRule.pruner,
        ttlField: matchedRule.ttlField,
        reaper: matchedRule.reaper,
      );
    }

    return PathClassificationResult(
      matched: false,
      path: normalized,
      owner: 'UNKNOWN',
      classification: JurisdictionClass.source.value,
      expectedDirty: false,
      severity: 'HIGH',
    );
  }
}
