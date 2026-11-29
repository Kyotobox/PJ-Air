// 🎯 SprintPromotionEngine — Motor de Auto-Promoción de Sprints Zombie (§6, §39, §48, §51)
// Erradica la parálisis cognitiva cuando current_sprint es un placeholder vacío ([RECONCILED]).

import 'dart:convert';
import 'dart:io';

/// Excepción lanzada cuando se exige un sprint accionable pero no hay ninguno disponible.
class NoActionableSprintsException implements Exception {
  final String message;

  const NoActionableSprintsException(this.message);

  @override
  String toString() => 'NoActionableSprintsException: $message';
}

/// Resultado de la evaluación y promoción de sprint.
class SprintPromotionResult {
  final bool promoted;
  final String? previousSprintId;
  final String? activeSprintId;
  final String? firstTaskId;
  final String message;

  const SprintPromotionResult({
    required this.promoted,
    this.previousSprintId,
    this.activeSprintId,
    this.firstTaskId,
    required this.message,
  });
}

/// Motor de promoción automática de sprints en backlog.json y task.md.
class SprintPromotionEngine {
  /// Evalúa el backlog y promueve al siguiente sprint si el actual es un placeholder vacío o completado.
  static SprintPromotionResult evaluateAndPromote({
    required Map<String, dynamic> backlogData,
    File? taskMdFile,
    bool throwOnEmpty = false,
  }) {
    final dynamic rawSprints = backlogData['sprints'];
    if (rawSprints is! List || rawSprints.isEmpty) {
      if (throwOnEmpty) {
        throw const NoActionableSprintsException(
          'No existen sprints declarados en el backlog.',
        );
      }
      return const SprintPromotionResult(
        promoted: false,
        message: 'No existen sprints declarados en el backlog.',
      );
    }

    final List<Map<String, dynamic>> sprints = rawSprints
        .whereType<Map<String, dynamic>>()
        .toList();

    final String? currentSprintId =
        (backlogData['active_sprint'] ?? backlogData['current_sprint'])
            as String?;

    Map<String, dynamic>? currentSprint;
    if (currentSprintId != null) {
      for (final Map<String, dynamic> s in sprints) {
        if (s['id'] == currentSprintId) {
          currentSprint = s;
          break;
        }
      }
    }

    bool isCurrentSprintExhausted = false;
    if (currentSprint == null) {
      isCurrentSprintExhausted = true;
    } else {
      final dynamic rawTasks = currentSprint['tasks'];
      final List<dynamic> tasks = (rawTasks is List) ? rawTasks : <dynamic>[];
      if (tasks.isEmpty) {
        isCurrentSprintExhausted = true;
      } else {
        final bool allTasksDone = tasks.every((dynamic t) {
          if (t is Map<String, dynamic>) {
            final String status = (t['status'] ?? '').toString().toUpperCase();
            return status == 'DONE' ||
                status == 'COMPLETED' ||
                status == 'CANCELLED';
          }
          return false;
        });
        if (allTasksDone) {
          isCurrentSprintExhausted = true;
        }
      }
    }

    if (!isCurrentSprintExhausted) {
      return SprintPromotionResult(
        promoted: false,
        activeSprintId: currentSprintId,
        message:
            'El sprint actual ($currentSprintId) cuenta con tareas activas pendientes.',
      );
    }

    // Buscar el siguiente sprint con status PLANNED y tareas
    Map<String, dynamic>? targetSprint;
    for (final Map<String, dynamic> s in sprints) {
      final String sStatus = (s['status'] ?? '').toString().toUpperCase();
      if (sStatus == 'PLANNED' || sStatus == 'ACTIVE') {
        final dynamic rawTasks = s['tasks'];
        final List<dynamic> tasks = (rawTasks is List) ? rawTasks : <dynamic>[];
        if (tasks.isNotEmpty) {
          targetSprint = s;
          break;
        }
      }
    }

    if (targetSprint == null) {
      if (throwOnEmpty) {
        throw const NoActionableSprintsException(
          'No existen sprints posteriores en estado PLANNED con tareas pendientes.',
        );
      }
      return SprintPromotionResult(
        promoted: false,
        previousSprintId: currentSprintId,
        message: 'No existen sprints accionables pendientes en el backlog.',
      );
    }

    final String targetId = (targetSprint['id'] ?? '').toString();
    final dynamic rawTargetTasks = targetSprint['tasks'];
    final List<dynamic> targetTasks = (rawTargetTasks is List)
        ? rawTargetTasks
        : <dynamic>[];
    String? firstTaskId;
    if (targetTasks.isNotEmpty && targetTasks[0] is Map<String, dynamic>) {
      firstTaskId = targetTasks[0]['id']?.toString();
    }

    // Mutar estado
    if (currentSprint != null && currentSprint['status'] != 'COMPLETED') {
      currentSprint['status'] = 'COMPLETED';
    }
    targetSprint['status'] = 'ACTIVE';
    backlogData['active_sprint'] = targetId;
    backlogData['current_sprint'] = targetId;
    if (firstTaskId != null) {
      backlogData['current_task'] = firstTaskId;
    }

    // Sincronizar task.md si fue provisto
    if (taskMdFile != null) {
      _syncTaskMd(taskMdFile, targetSprint, targetTasks);
    }

    return SprintPromotionResult(
      promoted: true,
      previousSprintId: currentSprintId,
      activeSprintId: targetId,
      firstTaskId: firstTaskId,
      message: 'Sprint promovido exitosamente a $targetId (§48, §51).',
    );
  }

  /// Sincroniza el encabezado y tareas del sprint en task.md.
  static void _syncTaskMd(
    File taskMdFile,
    Map<String, dynamic> sprint,
    List<dynamic> tasks,
  ) {
    final String sId = (sprint['id'] ?? 'N/A').toString();
    final String sName = (sprint['name'] ?? sId).toString();
    final String sGoal = (sprint['goal'] ?? 'Sin objetivo especificado')
        .toString();

    final StringBuffer buf = StringBuffer();
    buf.writeln('# SPRINT $sId - $sName');
    buf.writeln('**Objetivo**: $sGoal');
    buf.writeln(
      '**Fecha**: ${DateTime.now().toIso8601String().substring(0, 10)}',
    );
    buf.writeln();

    for (final dynamic t in tasks) {
      if (t is Map<String, dynamic>) {
        final String tId = (t['id'] ?? '').toString();
        final String tTitle = (t['title'] ?? t['name'] ?? tId).toString();
        final String tStatus = (t['status'] ?? '').toString().toUpperCase();
        final String check = (tStatus == 'DONE' || tStatus == 'COMPLETED')
            ? '[x]'
            : '[ ]';
        buf.writeln('- $check **$tId**: $tTitle');
      }
    }

    taskMdFile.writeAsStringSync('${buf.toString()}\n');
  }

  /// Ejecuta la auto-promoción sobre un archivo backlog.json en disco.
  static SprintPromotionResult promoteBacklogFile(
    File backlogFile, {
    File? taskMdFile,
  }) {
    if (!backlogFile.existsSync()) {
      return const SprintPromotionResult(
        promoted: false,
        message: 'Archivo backlog.json inexistente.',
      );
    }

    final String content = backlogFile.readAsStringSync();
    final Map<String, dynamic> data =
        jsonDecode(content) as Map<String, dynamic>;

    final SprintPromotionResult result = evaluateAndPromote(
      backlogData: data,
      taskMdFile: taskMdFile,
    );

    if (result.promoted) {
      backlogFile.writeAsStringSync('${jsonEncode(data)}\n');
    }

    return result;
  }
}
