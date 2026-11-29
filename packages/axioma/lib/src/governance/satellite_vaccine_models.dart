/// satellite_vaccine_models.dart — Modelos y Escáner de Vacunas Mecánicas de Flota (§4, §6, §39, §46, §58, §60.7, §60.8).
library;

import 'dart:convert';
import 'dart:io';

/// Representa una infracción detectada por una vacuna de dominio o frontera arquitectónica.
class VaccineViolation {
  final String vaccineId;
  final String file;
  final int line;
  final String snippet;
  final String mitigation;
  final String severity;

  const VaccineViolation({
    required this.vaccineId,
    required this.file,
    required this.line,
    required this.snippet,
    required this.mitigation,
    this.severity = 'ERROR',
  });

  bool get isWarning => severity.toUpperCase() == 'WARN';

  Map<String, dynamic> toJson() => <String, dynamic>{
    'vaccine_id': vaccineId,
    'file': file,
    'line': line,
    'snippet': snippet,
    'mitigation': mitigation,
    'severity': severity,
  };

  @override
  String toString() =>
      '[VACCINE_VIOLATION][$severity] $file:$line [$vaccineId]\n'
      '  Snippet: "$snippet"\n'
      '  Mitigación: $mitigation';
}

/// Excepción tipada lanzada cuando se violan vacunas de gobernanza (§4, §6, §46, §60.7).
class VaccineViolationException implements Exception {
  final List<VaccineViolation> violations;

  const VaccineViolationException(this.violations);

  @override
  String toString() =>
      'VaccineViolationException: ${violations.length} violación(es) detectada(s):\n'
      '${violations.map((VaccineViolation v) => '  - [${v.severity}] ${v.vaccineId} en ${v.file}:${v.line} -> ${v.snippet}').join('\n')}';
}

/// Definición determinista de una vacuna de gobernanza.
class SatelliteVaccineRule {
  final String id;
  final String patternRegex;
  final String? targetPathContains;
  final String? excludePathContains;
  final String mitigationRule;
  final String severity;
  final String?
  nodeScope; // null si es universal, o slug del nodo (ej. 'ruedas', 'automa')
  final String
  ruleType; // 'regex', 'dependency_whitelist', 'process_run_whitelist', 'sqlite_table_whitelist'
  final List<String> allowedCapabilities;
  final bool autoPromoteOnZeroWarn;

  const SatelliteVaccineRule({
    required this.id,
    this.patternRegex = '',
    this.targetPathContains,
    this.excludePathContains,
    required this.mitigationRule,
    this.severity = 'ERROR',
    this.nodeScope,
    this.ruleType = 'regex',
    this.allowedCapabilities = const <String>[],
    this.autoPromoteOnZeroWarn = false,
  });

  SatelliteVaccineRule copyWith({
    String? severity,
    bool? autoPromoteOnZeroWarn,
  }) {
    return SatelliteVaccineRule(
      id: id,
      patternRegex: patternRegex,
      targetPathContains: targetPathContains,
      excludePathContains: excludePathContains,
      mitigationRule: mitigationRule,
      severity: severity ?? this.severity,
      nodeScope: nodeScope,
      ruleType: ruleType,
      allowedCapabilities: allowedCapabilities,
      autoPromoteOnZeroWarn:
          autoPromoteOnZeroWarn ?? this.autoPromoteOnZeroWarn,
    );
  }

  factory SatelliteVaccineRule.fromJson(Map<String, dynamic> json) {
    final List<dynamic>? rawCaps =
        json['allowed_capabilities'] as List<dynamic>?;
    return SatelliteVaccineRule(
      id: (json['id'] ?? json['action_id'] ?? '').toString(),
      patternRegex: (json['pattern_regex'] ?? json['defect_pattern'] ?? '')
          .toString(),
      targetPathContains: json['target_path_contains'] as String?,
      excludePathContains: json['exclude_path_contains'] as String?,
      mitigationRule:
          (json['mitigation_rule'] ??
                  json['synthetic_rule'] ??
                  'Remediar violación')
              .toString(),
      severity: (json['severity'] as String? ?? 'ERROR').toUpperCase(),
      nodeScope: json['node_scope'] as String?,
      ruleType: (json['rule_type'] as String? ?? 'regex').toLowerCase(),
      allowedCapabilities: rawCaps != null
          ? rawCaps.map((dynamic e) => e.toString()).toList()
          : const <String>[],
      autoPromoteOnZeroWarn: json['auto_promote_on_zero_warn'] == true,
    );
  }

  Map<String, dynamic> toJson() => <String, dynamic>{
    'id': id,
    'pattern_regex': patternRegex,
    if (targetPathContains != null) 'target_path_contains': targetPathContains,
    if (excludePathContains != null)
      'exclude_path_contains': excludePathContains,
    'mitigation_rule': mitigationRule,
    'severity': severity,
    if (nodeScope != null) 'node_scope': nodeScope,
    if (ruleType != 'regex') 'rule_type': ruleType,
    if (allowedCapabilities.isNotEmpty)
      'allowed_capabilities': allowedCapabilities,
    if (autoPromoteOnZeroWarn) 'auto_promote_on_zero_warn': true,
  };
}

/// Escáner agnóstico y determinista para vacunas mecánicas en satélites (§39, §58, §60.8).
class SatelliteVaccineScanner {
  final String? targetNode;
  final List<SatelliteVaccineRule> rules;

  final RegExp suppressionRegex = RegExp(
    r'//\s*(?:axioma-ignore\s*:\s*([A-Za-z0-9_-]+)|INTENTIONAL\s*:\s*(.+))$',
  );

  /// Vacunas universales de flota aplicables a todos los nodos (§40, §58, §60.8, §62).
  static const List<SatelliteVaccineRule>
  kUniversalFleetVaccines = <SatelliteVaccineRule>[
    SatelliteVaccineRule(
      id: 'VACCINE-TRIPARTITE-BOUNDARY-01',
      patternRegex:
          r'''import\s+['"]package:(?:automa|ruedas|levita|pj_air|beatme|bluemarket|therank)/''',
      mitigationRule:
          'Prohibida la importación directa de satélites foráneos en código de Smart/Kernel. Canalice mediante packages/axioma o Synapse (§60.8, §62).',
      nodeScope: null,
    ),
    SatelliteVaccineRule(
      id: 'VACCINE-UNIVERSAL-NO-UI-REGEX-02',
      patternRegex: r'RegExp\([^\)]*\)',
      targetPathContains: 'presentation/',
      mitigationRule:
          'Prohibida la instanciación de RegExp en presentation/ o componentes de UI (§40, §58.2). Delegar parsing a Domain/UseCases.',
      nodeScope: null,
    ),
    SatelliteVaccineRule(
      id: 'VACCINE-UNIVERSAL-STAGE-BYPASS-03',
      patternRegex:
          r'if\s*\(\s*_?hybrid(?:Ingestion)?Pipeline\s*!=\s*null\s*\)',
      targetPathContains: 'lib/',
      mitigationRule:
          'HybridIngestionPipeline es mandatorio e ineludible en servicios de ingesta (§31, §58.6). Prohibidas guardas condicionales.',
      nodeScope: null,
    ),
  ];

  SatelliteVaccineScanner({
    this.targetNode,
    List<SatelliteVaccineRule>? customRules,
  }) : rules = <SatelliteVaccineRule>[
         ...kUniversalFleetVaccines,
         ...?customRules,
       ];

  /// Escanea un bloque de código y reporta violaciones activas no suprimidas.
  List<VaccineViolation> scanContent(String content, {String filePath = ''}) {
    final List<VaccineViolation> violations = <VaccineViolation>[];
    final List<String> lines = content.split('\n');

    for (final SatelliteVaccineRule rule in rules) {
      // Filtro de alcance por nodo si está especificado
      if (rule.nodeScope != null &&
          targetNode != null &&
          rule.nodeScope != targetNode) {
        continue;
      }
      // Reglas con nodeScope explícito no aplican cuando targetNode es null (ej. hub genérico)
      if (rule.nodeScope != null && targetNode == null) {
        continue;
      }

      // Filtros de ruta
      if (rule.targetPathContains != null &&
          !filePath.contains(rule.targetPathContains!)) {
        continue;
      }
      if (rule.excludePathContains != null &&
          filePath.contains(rule.excludePathContains!)) {
        continue;
      }

      // La frontera tripartita protege lib/ y tools/; test/ está exento de boundary test
      if (rule.id == 'VACCINE-TRIPARTITE-BOUNDARY-01' &&
          (filePath.contains('test/') || filePath.endsWith('_test.dart'))) {
        continue;
      }

      if (rule.ruleType != 'regex') {
        violations.addAll(_scanStructuredRule(rule, lines, filePath));
        continue;
      }

      if (rule.patternRegex.isEmpty) continue;

      RegExp regex;
      try {
        regex = RegExp(rule.patternRegex, multiLine: true);
      } catch (_) {
        // INTENTIONAL: Regex fallback seguro si el patrón contiene caracteres no escapados (§10).
        regex = RegExp(RegExp.escape(rule.patternRegex), multiLine: true);
      }

      for (int i = 0; i < lines.length; i++) {
        final String line = lines[i];
        if (!regex.hasMatch(line)) continue;
        if (_isSelfPackageBoundaryImport(rule, line)) continue;

        if (!_isLineSuppressed(lines, i)) {
          violations.add(
            VaccineViolation(
              vaccineId: rule.id,
              file: filePath,
              line: i + 1,
              snippet: line.trim(),
              mitigation: rule.mitigationRule,
              severity: rule.severity,
            ),
          );
        }
      }
    }
    return violations;
  }

  /// Permite que un satélite importe su propio paquete Dart mientras bloquea paquetes foráneos y Smart/Kernel (§58, §62).
  bool _isSelfPackageBoundaryImport(SatelliteVaccineRule rule, String line) {
    if (rule.id != 'VACCINE-TRIPARTITE-BOUNDARY-01') return false;
    final String? rawNode = targetNode?.trim();
    if (rawNode == null || rawNode.isEmpty) return false;
    final String normalizedNode = rawNode.toLowerCase().replaceAll('-', '_');
    if (normalizedNode == 'smart' ||
        normalizedNode == 'kernel' ||
        normalizedNode == 'conext_core') {
      return false;
    }
    final RegExp selfPkgPattern = RegExp(
      '''import\\s+['"]package:${RegExp.escape(normalizedNode)}/''',
    );
    return selfPkgPattern.hasMatch(line);
  }

  bool _isLineSuppressed(List<String> lines, int index) {
    if (suppressionRegex.hasMatch(lines[index])) return true;
    if (index > 0 && suppressionRegex.hasMatch(lines[index - 1])) return true;
    if (index > 1 && suppressionRegex.hasMatch(lines[index - 2])) return true;
    return false;
  }

  List<VaccineViolation> _scanStructuredRule(
    SatelliteVaccineRule rule,
    List<String> lines,
    String filePath,
  ) {
    final List<VaccineViolation> hits = <VaccineViolation>[];
    final Set<String> allowed = rule.allowedCapabilities
        .map((String s) => s.trim())
        .where((String s) => s.isNotEmpty)
        .toSet();

    final RegExp importDirective = RegExp(
      r'''^\s*(?:import|export)\s+['"]package:([A-Za-z0-9_]+)/''',
    );
    final RegExp processRunCall = RegExp(
      r'''Process\.(?:run|runSync|start)\s*\(\s*['"]([^'"]+)['"]''',
    );
    final RegExp sqliteStmt = RegExp(
      r'\b(?:CREATE\s+TABLE(?:\s+IF\s+NOT\s+EXISTS)?|INSERT\s+INTO|UPDATE|DELETE\s+FROM|FROM|JOIN)\s+[`"\[]?([A-Za-z_][A-Za-z0-9_]*)[`"\]]?',
      caseSensitive: false,
    );

    for (int i = 0; i < lines.length; i++) {
      final String line = lines[i];
      final String trimmed = line.trim();
      if (trimmed.isEmpty ||
          trimmed.startsWith('//') ||
          trimmed.startsWith('///') ||
          trimmed.startsWith('#')) {
        continue;
      }
      if (_isLineSuppressed(lines, i)) continue;

      if (rule.ruleType == 'dependency_whitelist') {
        final Match? m = importDirective.firstMatch(trimmed);
        if (m != null) {
          final String pkg = m.group(1)!;
          if (!allowed.contains(pkg)) {
            hits.add(
              VaccineViolation(
                vaccineId: rule.id,
                file: filePath,
                line: i + 1,
                snippet: trimmed,
                mitigation:
                    '${rule.mitigationRule} (paquete no autorizado en whitelist: "$pkg")',
                severity: rule.severity,
              ),
            );
          }
        }
      } else if (rule.ruleType == 'process_run_whitelist') {
        for (final Match m in processRunCall.allMatches(trimmed)) {
          final String rawExec = m.group(1)!.trim();
          final String execName = rawExec.split(RegExp(r'[/\\]')).last;
          if (!allowed.contains(execName) && !allowed.contains(rawExec)) {
            hits.add(
              VaccineViolation(
                vaccineId: rule.id,
                file: filePath,
                line: i + 1,
                snippet: trimmed,
                mitigation:
                    '${rule.mitigationRule} (ejecutable no autorizado en whitelist: "$execName")',
                severity: rule.severity,
              ),
            );
          }
        }
      } else if (rule.ruleType == 'sqlite_table_whitelist') {
        final bool looksLikeSql =
            trimmed.contains('CREATE TABLE') ||
            trimmed.contains('INSERT INTO') ||
            trimmed.contains('SELECT ') ||
            trimmed.contains('DELETE FROM') ||
            trimmed.contains('UPDATE ');
        if (!looksLikeSql) continue;
        for (final Match m in sqliteStmt.allMatches(trimmed)) {
          final String tableName = m.group(1)!;
          if (!allowed.contains(tableName)) {
            hits.add(
              VaccineViolation(
                vaccineId: rule.id,
                file: filePath,
                line: i + 1,
                snippet: trimmed,
                mitigation:
                    '${rule.mitigationRule} (tabla SQLite fuera de whitelist: "$tableName")',
                severity: rule.severity,
              ),
            );
          }
        }
      }
    }
    return hits;
  }

  /// Promueve automáticamente reglas WARN con autoPromoteOnZeroWarn=true a ERROR cuando tienen 0 violaciones (§46, §58).
  static List<SatelliteVaccineRule> promoteCleanRulesToError(
    List<SatelliteVaccineRule> rules,
    List<VaccineViolation> observedViolations,
  ) {
    final Set<String> violatedIds = observedViolations
        .map((VaccineViolation v) => v.vaccineId)
        .toSet();
    return rules.map((SatelliteVaccineRule r) {
      if (r.severity.toUpperCase() == 'WARN' &&
          r.autoPromoteOnZeroWarn &&
          !violatedIds.contains(r.id)) {
        return r.copyWith(severity: 'ERROR', autoPromoteOnZeroWarn: false);
      }
      return r;
    }).toList();
  }

  /// Valida que el contenido esté libre de violaciones bloqueantes, lanzando VaccineViolationException si hay fallos (§4, §6, §60.7).
  void enforceClean(
    String content, {
    String filePath = '',
    bool strict = false,
  }) {
    final List<VaccineViolation> violations = scanContent(
      content,
      filePath: filePath,
    );
    final List<VaccineViolation> blocking = strict
        ? violations
        : violations.where((VaccineViolation v) => !v.isWarning).toList();
    if (blocking.isNotEmpty) {
      throw VaccineViolationException(blocking);
    }
  }

  /// Escanea una lista física de archivos en disco.
  List<VaccineViolation> scanFiles(List<File> files) {
    final List<VaccineViolation> allViolations = <VaccineViolation>[];
    for (final File f in files) {
      if (!f.path.endsWith('.dart')) continue;
      // Los archivos de prueba test/ están exentos para permitir aserciones negativas (§4, §6, §60.7)
      if (f.path.contains('test/') || f.path.endsWith('_test.dart')) continue;
      try {
        final String content = f.readAsStringSync();
        allViolations.addAll(scanContent(content, filePath: f.path));
      } catch (_) {
        // INTENTIONAL: Ignora archivos no legibles como binarios o eliminados
        continue;
      }
    }
    return allViolations;
  }

  /// Carga dinámicamente un escáner desde un directorio raíz de satélite/workspace.
  static SatelliteVaccineScanner loadForWorkspace(
    String workspaceRoot, {
    String? targetNode,
  }) {
    final List<SatelliteVaccineRule> customRules = <SatelliteVaccineRule>[];
    final File registryFile = File(
      '$workspaceRoot/vault/runtime/preventive_actions.json',
    );
    if (registryFile.existsSync()) {
      try {
        final String raw = registryFile.readAsStringSync().trim();
        if (raw.isNotEmpty) {
          final dynamic decoded = jsonDecode(raw);
          final List<dynamic> rawList = decoded is List<dynamic>
              ? decoded
              : (decoded is Map<String, dynamic> &&
                    decoded['actions'] is List<dynamic>)
              ? decoded['actions'] as List<dynamic>
              : <dynamic>[];

          for (final dynamic item in rawList) {
            if (item is Map<String, dynamic>) {
              final String st = (item['status'] as String? ?? 'ACTIVE')
                  .toUpperCase();
              if (st == 'ACTIVE' || st.startsWith('IMMUNIZED')) {
                customRules.add(SatelliteVaccineRule.fromJson(item));
              }
            }
          }
        }
      } catch (_) {
        // INTENTIONAL: Fallback si preventive_actions.json no se puede leer o parsear
      }
    }

    return SatelliteVaccineScanner(
      targetNode: targetNode,
      customRules: customRules,
    );
  }
}
