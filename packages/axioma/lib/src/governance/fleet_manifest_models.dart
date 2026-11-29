/// fleet_manifest_models.dart — Modelos y Contratos Inmutables del Manifiesto Federado (§4, §6, §39, §48).
///
/// Sustrato normativo canónico para la gobernanza tripartita (Kernel, Smart, Automa).
/// Tipa de forma semántica jurisdicciones, nodos declarados y catálogo de invariantes I1..I5.
library;

import 'dart:convert';
import 'package:yaml/yaml.dart';

/// Clasificación ortogonal y semántica de rutas en la flota.
enum JurisdictionClass {
  source('SOURCE'),
  generated('GENERATED'),
  ephemeral('EPHEMERAL'),
  storage('STORAGE'),
  unclassified('UNCLASSIFIED');

  final String value;
  const JurisdictionClass(this.value);

  static JurisdictionClass fromString(String? raw) {
    if (raw == null) return JurisdictionClass.unclassified;
    final String upper = raw.trim().toUpperCase();
    for (final JurisdictionClass c in JurisdictionClass.values) {
      if (c.value == upper) return c;
    }
    return JurisdictionClass.unclassified;
  }
}

/// Excepción arrojada ante violaciones estructurales del Manifiesto Federado.
class ManifestModelException implements Exception {
  final String message;
  final dynamic details;

  const ManifestModelException(this.message, [this.details]);

  @override
  String toString() => details != null
      ? 'ManifestModelException: $message (Detalles: $details)'
      : 'ManifestModelException: $message';
}

/// Declaración de nodo en la topología federada tripartita.
class NodeDeclaration {
  final String axis;
  final String bunkerType;
  final List<String> jurisdiction;

  const NodeDeclaration({
    required this.axis,
    required this.bunkerType,
    this.jurisdiction = const <String>[],
  });

  factory NodeDeclaration.fromJson(Map<String, dynamic> json) {
    final String? axis = json['axis'] as String?;
    final String? bunkerType = json['bunker_type'] as String?;
    if (axis == null || axis.isEmpty) {
      throw const ManifestModelException(
        "Campo 'axis' obligatorio en NodeDeclaration",
      );
    }
    if (bunkerType == null || bunkerType.isEmpty) {
      throw const ManifestModelException(
        "Campo 'bunker_type' obligatorio en NodeDeclaration",
      );
    }

    final List<dynamic>? jurList = json['jurisdiction'] as List<dynamic>?;
    final List<String> jur = jurList != null
        ? jurList.map((dynamic e) => e.toString()).toList()
        : <String>[];

    return NodeDeclaration(
      axis: axis,
      bunkerType: bunkerType,
      jurisdiction: List<String>.unmodifiable(jur),
    );
  }

  Map<String, dynamic> toJson() => <String, dynamic>{
    'axis': axis,
    'bunker_type': bunkerType,
    if (jurisdiction.isNotEmpty) 'jurisdiction': jurisdiction,
  };
}

/// Regla semántica de jurisdicción de rutas y ciclo de vida de archivos.
class JurisdictionRule {
  final String prefix;
  final String owner;
  final JurisdictionClass classification;
  final bool expectedDirty;
  final String severity;
  final String? generator;
  final String? baseline;
  final int? ttlHours;
  final String? pruner;
  final String? ttlField;
  final String? reaper;

  const JurisdictionRule({
    required this.prefix,
    required this.owner,
    required this.classification,
    this.expectedDirty = false,
    this.severity = 'MEDIUM',
    this.generator,
    this.baseline,
    this.ttlHours,
    this.pruner,
    this.ttlField,
    this.reaper,
  });

  factory JurisdictionRule.fromJson(Map<String, dynamic> json) {
    final String? prefix = json['prefix'] as String?;
    final String? owner = json['owner'] as String?;
    if (prefix == null || prefix.isEmpty) {
      throw const ManifestModelException(
        "Campo 'prefix' obligatorio en JurisdictionRule",
      );
    }
    if (owner == null || owner.isEmpty) {
      throw const ManifestModelException(
        "Campo 'owner' obligatorio en JurisdictionRule",
      );
    }

    final String? classStr =
        (json['class'] ?? json['classification']) as String?;
    final JurisdictionClass classification = JurisdictionClass.fromString(
      classStr,
    );

    final bool expectedDirty = json['expected_dirty'] == true;
    final String severity =
        (json['severity'] as String?)?.toUpperCase() ?? 'MEDIUM';

    return JurisdictionRule(
      prefix: prefix,
      owner: owner,
      classification: classification,
      expectedDirty: expectedDirty,
      severity: severity,
      generator: json['generator'] as String?,
      baseline: json['baseline'] as String?,
      ttlHours: json['ttl_hours'] as int?,
      pruner: json['pruner'] as String?,
      ttlField: json['ttl_field'] as String?,
      reaper: json['reaper'] as String?,
    );
  }

  Map<String, dynamic> toJson() => <String, dynamic>{
    'prefix': prefix,
    'owner': owner,
    'class': classification.value,
    'expected_dirty': expectedDirty,
    'severity': severity,
    if (generator != null) 'generator': generator,
    if (baseline != null) 'baseline': baseline,
    if (ttlHours != null) 'ttl_hours': ttlHours,
    if (pruner != null) 'pruner': pruner,
    if (ttlField != null) 'ttl_field': ttlField,
    if (reaper != null) 'reaper': reaper,
  };
}

/// Manifiesto Federado de Gobernanza Tripartita (§1, §4, §39, §48).
class FleetManifest {
  final String version;
  final String governanceSpec;
  final String topology;
  final Map<String, NodeDeclaration> nodes;
  final List<JurisdictionRule> jurisdictions;
  final List<String> allowedTaskTypes;
  final Map<String, String> invariants;
  final Map<String, dynamic> rawMap;

  const FleetManifest({
    required this.version,
    required this.governanceSpec,
    required this.topology,
    required this.nodes,
    required this.jurisdictions,
    required this.allowedTaskTypes,
    required this.invariants,
    required this.rawMap,
  });

  /// Parsea el manifiesto desde una cadena YAML o JSON.
  factory FleetManifest.fromSource(String source) {
    if (source.trim().isEmpty) {
      throw const ManifestModelException(
        'El contenido del manifiesto no puede estar vacío',
      );
    }

    dynamic decoded;
    try {
      decoded = loadYaml(source);
    } catch (_) {
      try {
        decoded = jsonDecode(source);
      } catch (e) {
        throw ManifestModelException(
          'Formato de manifiesto inválido (no es YAML ni JSON)',
          e,
        );
      }
    }

    final dynamic converted = _deepConvertYamlMap(decoded);
    if (converted is! Map<String, dynamic>) {
      throw const ManifestModelException(
        'El manifiesto debe ser un mapa/objeto raíz',
      );
    }
    return FleetManifest.fromMap(converted);
  }

  /// Construye el manifiesto validando sus claves obligatorias y estructura nuclear.
  factory FleetManifest.fromMap(Map<String, dynamic> map) {
    final List<String> requiredKeys = <String>[
      'version',
      'governance_spec',
      'invariants',
      'jurisdictions',
    ];
    for (final String key in requiredKeys) {
      if (!map.containsKey(key)) {
        throw ManifestModelException(
          "Clave obligatoria '$key' ausente en el manifiesto federado",
        );
      }
    }

    final String version = map['version']?.toString() ?? '';
    final String governanceSpec = map['governance_spec']?.toString() ?? '';
    final String topology =
        map['topology']?.toString() ?? 'FEDERATED_TRIPARTITE';

    // Invariantes I1..I5
    final dynamic invRaw = map['invariants'];
    if (invRaw is! Map) {
      throw const ManifestModelException(
        "El bloque 'invariants' debe ser un objeto/mapa",
      );
    }
    final Map<String, String> invariants = <String, String>{};
    for (final dynamic entry in invRaw.entries) {
      invariants[entry.key.toString()] = entry.value.toString();
    }
    if (invariants.length < 5) {
      throw const ManifestModelException(
        "El bloque 'invariants' debe contener al menos los 5 invariantes nucleares (I1..I5)",
      );
    }

    // Nodos
    final Map<String, NodeDeclaration> nodes = <String, NodeDeclaration>{};
    final dynamic nodesRaw = map['nodes'];
    if (nodesRaw is Map) {
      for (final dynamic entry in nodesRaw.entries) {
        if (entry.value is Map) {
          nodes[entry.key.toString()] = NodeDeclaration.fromJson(
            Map<String, dynamic>.from(entry.value as Map),
          );
        }
      }
    }

    // Jurisdicciones
    final dynamic jurRaw = map['jurisdictions'];
    if (jurRaw is! List) {
      throw const ManifestModelException(
        "El bloque 'jurisdictions' debe ser una lista",
      );
    }
    final List<JurisdictionRule> jurisdictions = <JurisdictionRule>[];
    for (final dynamic item in jurRaw) {
      if (item is Map) {
        jurisdictions.add(
          JurisdictionRule.fromJson(Map<String, dynamic>.from(item)),
        );
      }
    }

    // Vocabulario
    final List<String> allowedTaskTypes = <String>[];
    final dynamic vocabRaw = map['vocabulary'];
    if (vocabRaw is Map && vocabRaw['allowed_task_types'] is List) {
      for (final dynamic t in vocabRaw['allowed_task_types'] as List) {
        allowedTaskTypes.add(t.toString());
      }
    }

    return FleetManifest(
      version: version,
      governanceSpec: governanceSpec,
      topology: topology,
      nodes: Map<String, NodeDeclaration>.unmodifiable(nodes),
      jurisdictions: List<JurisdictionRule>.unmodifiable(jurisdictions),
      allowedTaskTypes: List<String>.unmodifiable(allowedTaskTypes),
      invariants: Map<String, String>.unmodifiable(invariants),
      rawMap: Map<String, dynamic>.unmodifiable(map),
    );
  }

  Map<String, dynamic> toJson() => rawMap;

  static dynamic _deepConvertYamlMap(dynamic yamlObj) {
    if (yamlObj is YamlMap || yamlObj is Map) {
      final Map<String, dynamic> res = <String, dynamic>{};
      final Map map = yamlObj as Map;
      for (final dynamic entry in map.entries) {
        res[entry.key.toString()] = _deepConvertYamlMap(entry.value);
      }
      return res;
    } else if (yamlObj is YamlList || yamlObj is List) {
      final List list = yamlObj as List;
      return list.map(_deepConvertYamlMap).toList();
    }
    return yamlObj;
  }
}
