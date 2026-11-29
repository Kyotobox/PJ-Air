/// fleet_sanitizer_models.dart — Modelos Pure Dart, Guardas de Backlog/EOL y Excepciones Tipadas de Saneamiento (§4, §6, §39, §48, §54.7, §58, §60.7).
library;

import 'dart:io';
import 'satellite_vaccine_models.dart';

/// Excepción tipada lanzada cuando el working tree Git contiene cambios o archivos sin commitear.
class GitWorktreeDirtyException implements Exception {
  final String nodeId;
  final List<String> dirtyEntries;

  const GitWorktreeDirtyException(this.nodeId, this.dirtyEntries);

  @override
  String toString() =>
      'GitWorktreeDirtyException ($nodeId): ${dirtyEntries.length} entrada(s) sin limpiar: ${dirtyEntries.take(5).join(", ")}';
}

/// Excepción tipada lanzada cuando falta el tag anotado pre-cutover-* requerido antes de corte/extirpación.
class MissingPreCutoverTagException implements Exception {
  final String nodeId;
  final String expectedPrefix;

  const MissingPreCutoverTagException(
    this.nodeId, {
    this.expectedPrefix = 'pre-cutover-',
  });

  @override
  String toString() =>
      'MissingPreCutoverTagException ($nodeId): No existe ningún tag "$expectedPrefix*" en el repositorio.';
}

/// Excepción tipada lanzada cuando el escáner de vacunas reporta violaciones bloqueantes.
class VaccineLinterFailureException implements Exception {
  final String nodeId;
  final List<VaccineViolation> violations;

  const VaccineLinterFailureException(this.nodeId, this.violations);

  @override
  String toString() =>
      'VaccineLinterFailureException ($nodeId): ${violations.length} violación(es) bloqueante(s) detectada(s).';
}

/// Excepción tipada lanzada ante inconsistencias de estado de sprints o kernel_version en backlog.json.
class BacklogStateDriftException implements Exception {
  final String nodeId;
  final String reason;

  const BacklogStateDriftException(this.nodeId, this.reason);

  @override
  String toString() => 'BacklogStateDriftException ($nodeId): $reason';
}

/// Excepción tipada lanzada cuando se detecta drift puro de fin de línea (CRLF/LF) sin normalizar.
class EOLDriftException implements Exception {
  final String nodeId;
  final List<String> filesWithEolDrift;

  const EOLDriftException(this.nodeId, this.filesWithEolDrift);

  @override
  String toString() =>
      'EOLDriftException ($nodeId): ${filesWithEolDrift.length} archivo(s) con drift CRLF/LF: ${filesWithEolDrift.take(5).join(", ")}';
}

/// Guarda Pure Dart para detectar y reconciliar inconsistencias en backlog.json (§51, §54.7, §58).
class BacklogSprintGuard {
  static const Set<String> _completedTaskStates = <String>{'DONE', 'COMPLETED'};

  /// Reporta desviaciones de kernel_version o sprints inconsistentes sin mutar el mapa.
  static List<String> detectDrift(
    Map<String, dynamic> backlog, {
    String? expectedKernelVersion,
  }) {
    final List<String> drifts = <String>[];
    if (expectedKernelVersion != null &&
        backlog['kernel_version']?.toString() != expectedKernelVersion) {
      drifts.add(
        'kernel_version=${backlog['kernel_version']} != $expectedKernelVersion',
      );
    }

    final List<dynamic> sprints =
        (backlog['sprints'] as List<dynamic>?) ?? <dynamic>[];
    final List<String> inProgressIds = <String>[];

    for (final dynamic item in sprints) {
      if (item is! Map<String, dynamic>) continue;
      final String id = item['id']?.toString() ?? 'UNKNOWN';
      final String status = (item['status']?.toString() ?? '').toUpperCase();
      if (status == 'IN_PROGRESS') {
        inProgressIds.add(id);
        final List<dynamic> tasks =
            (item['tasks'] as List<dynamic>?) ?? <dynamic>[];
        if (tasks.isNotEmpty && _allTasksCompleted(tasks)) {
          drifts.add(
            'Sprint $id permanece IN_PROGRESS con ${tasks.length}/${tasks.length} tareas completas',
          );
        }
      }
    }

    if (inProgressIds.length > 1) {
      drifts.add(
        'Múltiples sprints IN_PROGRESS simultáneos: ${inProgressIds.join(", ")}',
      );
    }

    final String? activeSprint = backlog['active_sprint']?.toString();
    if (activeSprint != null && activeSprint.isNotEmpty) {
      for (final dynamic item in sprints) {
        if (item is! Map<String, dynamic>) continue;
        if (item['id']?.toString() == activeSprint &&
            (item['status']?.toString() ?? '').toUpperCase() == 'COMPLETED') {
          drifts.add(
            'active_sprint apunta a sprint ya COMPLETED ($activeSprint)',
          );
        }
      }
    }

    return drifts;
  }

  /// Reconcilia deterministamente kernel_version y cierra sprints IN_PROGRESS con todas sus tareas completas.
  /// Lanza [BacklogStateDriftException] si existen múltiples sprints IN_PROGRESS inconclusos ambiguos.
  static ({Map<String, dynamic> updated, List<String> changes}) reconcile(
    String nodeId,
    Map<String, dynamic> backlog, {
    required String expectedKernelVersion,
  }) {
    final Map<String, dynamic> copy = _deepCopyMap(backlog);
    final List<String> changes = <String>[];

    if (copy['kernel_version']?.toString() != expectedKernelVersion) {
      final Object? prev = copy['kernel_version'];
      copy['kernel_version'] = expectedKernelVersion;
      changes.add('kernel_version: $prev -> $expectedKernelVersion');
    }

    final List<dynamic> sprints =
        (copy['sprints'] as List<dynamic>?) ?? <dynamic>[];
    final List<String> stillOpenInProgress = <String>[];

    for (final dynamic item in sprints) {
      if (item is! Map<String, dynamic>) continue;
      final String id = item['id']?.toString() ?? 'UNKNOWN';
      final String status = (item['status']?.toString() ?? '').toUpperCase();
      if (status != 'IN_PROGRESS') continue;

      final List<dynamic> tasks =
          (item['tasks'] as List<dynamic>?) ?? <dynamic>[];
      if (tasks.isNotEmpty && _allTasksCompleted(tasks)) {
        item['status'] = 'COMPLETED';
        changes.add(
          'sprint $id: IN_PROGRESS -> COMPLETED (${tasks.length}/${tasks.length} tareas)',
        );
      } else {
        stillOpenInProgress.add(id);
      }
    }

    if (stillOpenInProgress.length > 1) {
      throw BacklogStateDriftException(
        nodeId,
        'Ambigüedad irresoluble: múltiples sprints IN_PROGRESS inconclusos (${stillOpenInProgress.join(", ")}).',
      );
    }

    final String? activeSprint = copy['active_sprint']?.toString();
    if (activeSprint != null && activeSprint.isNotEmpty) {
      final Map<String, dynamic>? activeObj = sprints
          .whereType<Map<String, dynamic>>()
          .cast<Map<String, dynamic>?>()
          .firstWhere(
            (Map<String, dynamic>? s) => s?['id']?.toString() == activeSprint,
            orElse: () => null,
          );
      final String activeStatus = (activeObj?['status']?.toString() ?? '')
          .toUpperCase();
      if (activeStatus == 'COMPLETED') {
        final String? nextOpen = stillOpenInProgress.isNotEmpty
            ? stillOpenInProgress.first
            : null;
        copy['active_sprint'] = nextOpen;
        changes.add('active_sprint: $activeSprint -> ${nextOpen ?? "null"}');
      }
    }

    return (updated: copy, changes: changes);
  }

  static bool _allTasksCompleted(List<dynamic> tasks) {
    return tasks.every((dynamic t) {
      if (t is! Map<String, dynamic>) return false;
      final String st = (t['status']?.toString() ?? '').toUpperCase();
      return _completedTaskStates.contains(st);
    });
  }

  static Map<String, dynamic> _deepCopyMap(Map<String, dynamic> source) {
    final Map<String, dynamic> out = <String, dynamic>{};
    source.forEach((String k, dynamic v) {
      if (v is Map<String, dynamic>) {
        out[k] = _deepCopyMap(v);
      } else if (v is List<dynamic>) {
        out[k] = v
            .map((dynamic e) => e is Map<String, dynamic> ? _deepCopyMap(e) : e)
            .toList();
      } else {
        out[k] = v;
      }
    });
    return out;
  }
}

/// Guarda Pure Dart para asegurar reglas mínimas de .gitignore y detección de CRLF (§58).
class EolAndIgnoreGuard {
  static const List<String> requiredIgnoreEntries = <String>[
    '.dart_tool/',
    'packages/axioma/.dart_tool/',
    'vault/runtime/',
    'vault/logs/',
  ];

  /// Retorna las entradas requeridas que faltan en [.gitignore].
  static List<String> missingGitignoreEntries(String existingContent) {
    final Set<String> lines = existingContent
        .split('\n')
        .map((String l) => l.trim())
        .where((String l) => l.isNotEmpty && !l.startsWith('#'))
        .toSet();
    final bool hasWildcardDartTool =
        lines.contains('**/.dart_tool/') || lines.contains('.dart_tool/');

    final List<String> missing = <String>[];
    for (final String entry in requiredIgnoreEntries) {
      if (entry == '.dart_tool/' && hasWildcardDartTool) continue;
      if (entry == 'packages/axioma/.dart_tool/' &&
          (lines.contains('**/.dart_tool/') || lines.contains(entry))) {
        continue;
      }
      if (!lines.contains(entry)) {
        missing.add(entry);
      }
    }
    return missing;
  }

  /// Inserta únicamente las entradas faltantes de [.gitignore] sin duplicar líneas existentes.
  static String ensureGitignoreEntries(String existingContent) {
    final List<String> missing = missingGitignoreEntries(existingContent);
    if (missing.isEmpty) return existingContent;

    final StringBuffer sb = StringBuffer(existingContent.trimRight());
    if (sb.isNotEmpty) {
      sb.writeln();
      sb.writeln();
    }
    sb.writeln('# Fleet Runtime & Tooling Guards (§58)');
    for (final String entry in missing) {
      sb.writeln(entry);
    }
    return sb.toString();
  }

  /// Detecta archivos en disco que contienen secuencias CRLF (`\r\n`).
  static List<String> findFilesWithCrlf(List<File> files) {
    final List<String> hits = <String>[];
    for (final File f in files) {
      if (!f.existsSync()) continue;
      try {
        final String content = f.readAsStringSync();
        if (content.contains('\r\n')) {
          hits.add(f.path);
        }
      } catch (_) {
        // INTENTIONAL: Ignora archivos binarios no UTF-8
      }
    }
    return hits;
  }
}
