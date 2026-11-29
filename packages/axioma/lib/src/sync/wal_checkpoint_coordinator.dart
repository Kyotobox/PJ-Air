/// wal_checkpoint_coordinator.dart — Coordinador de Checkpoints WAL con Backoff Exponencial (§4, §6, §39, §45).
library;

import 'dart:io' as io;
import 'package:sqlite3/sqlite3.dart';

import 'sync_exceptions.dart';

/// Modo de ejecución de PRAGMA wal_checkpoint.
enum CheckpointMode {
  passive('PASSIVE'),
  full('FULL'),
  restart('RESTART'),
  truncate('TRUNCATE');

  final String pragmaValue;
  const CheckpointMode(this.pragmaValue);
}

/// Resultado de la ejecución del checkpoint WAL.
class CheckpointResult {
  final bool isSuccess;
  final int attempts;
  final Duration totalElapsed;
  final int busy;
  final int logPages;
  final int checkpointedPages;
  final String databasePath;

  const CheckpointResult({
    required this.isSuccess,
    required this.attempts,
    required this.totalElapsed,
    required this.busy,
    required this.logPages,
    required this.checkpointedPages,
    required this.databasePath,
  });

  Map<String, dynamic> toJson() => <String, dynamic>{
    'is_success': isSuccess,
    'attempts': attempts,
    'total_elapsed_ms': totalElapsed.inMilliseconds,
    'busy': busy,
    'log_pages': logPages,
    'checkpointed_pages': checkpointedPages,
    'database_path': databasePath,
  };

  @override
  String toString() =>
      'CheckpointResult(success: $isSuccess, attempts: $attempts, elapsed: ${totalElapsed.inMilliseconds}ms, busy: $busy)';
}

/// Coordinador de checkpoints SQLite WAL con resiliencia y backoff exponencial.
///
/// Gestiona la convergencia del log WAL hacia el archivo principal de la base de datos
/// con reintentos defensivos ante bloqueos concurrentes (`SQLITE_BUSY`), garantizando
/// que el archivo `-wal` sea truncado a 0 bytes previo a un hot-swap (§6, §39, §45).
class WalCheckpointCoordinator {
  final int maxAttempts;
  final Duration initialBackoff;
  final double backoffMultiplier;
  final Duration maxBackoff;

  const WalCheckpointCoordinator({
    this.maxAttempts = 5,
    this.initialBackoff = const Duration(milliseconds: 50),
    this.backoffMultiplier = 2.0,
    this.maxBackoff = const Duration(milliseconds: 1000),
  });

  /// Ejecuta el checkpoint WAL sobre la base de datos especificada por [databasePath].
  ///
  /// Lanza [WALCheckpointBlockedException] si todos los reintentos concluyen con `busy == 1`
  /// o error de contención de lock (§6).
  Future<CheckpointResult> checkpoint(
    String databasePath, {
    CheckpointMode mode = CheckpointMode.truncate,
    Database? existingDatabase,
  }) async {
    final io.File dbFile = io.File(databasePath);
    if (!dbFile.existsSync() && existingDatabase == null) {
      throw io.FileSystemException(
        'La base de datos SQLite para checkpoint no existe.',
        databasePath,
      );
    }

    final Stopwatch stopwatch = Stopwatch()..start();
    Duration currentDelay = initialBackoff;
    int lastBusy = 1;
    int lastLog = -1;
    int lastCheckpointed = -1;
    String? lastError;

    for (int attempt = 1; attempt <= maxAttempts; attempt++) {
      Database? localDb;
      try {
        final Database db = existingDatabase ?? sqlite3.open(databasePath);
        if (existingDatabase == null) {
          localDb = db;
        }

        final ResultSet rs = db.select(
          'PRAGMA wal_checkpoint(${mode.pragmaValue});',
        );
        if (rs.isNotEmpty) {
          final Row row = rs.first;
          lastBusy = row.columnAt(0) as int;
          lastLog = row.columnAt(1) as int;
          lastCheckpointed = row.columnAt(2) as int;
        }

        if (lastBusy == 0) {
          // Checkpoint completado exitosamente sin contención
          return CheckpointResult(
            isSuccess: true,
            attempts: attempt,
            totalElapsed: stopwatch.elapsed,
            busy: lastBusy,
            logPages: lastLog,
            checkpointedPages: lastCheckpointed,
            databasePath: databasePath,
          );
        }
      } on SqliteException catch (e) {
        lastError = e.message;
        // Si el código es SQLITE_BUSY (5) o SQLITE_LOCKED (6), reintentar
      } catch (e) {
        lastError = e.toString();
      } finally {
        if (localDb != null) {
          try {
            localDb.close();
          } catch (_) {}
        }
      }

      // Si aún quedan intentos, esperar con backoff exponencial
      if (attempt < maxAttempts) {
        await Future<void>.delayed(currentDelay);
        final int nextMs = (currentDelay.inMilliseconds * backoffMultiplier)
            .round();
        currentDelay = Duration(
          milliseconds: nextMs > maxBackoff.inMilliseconds
              ? maxBackoff.inMilliseconds
              : nextMs,
        );
      }
    }

    throw WALCheckpointBlockedException(
      'No se pudo truncar el WAL tras $maxAttempts intentos debido a transacciones concurrentes o locks activos.',
      attempts: maxAttempts,
      backoffElapsed: stopwatch.elapsed,
      details:
          'busy: $lastBusy, log: $lastLog, checkpointed: $lastCheckpointed, error: ${lastError ?? "busy lock"}',
    );
  }
}
