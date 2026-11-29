/// sqlite_hotswap_controller.dart — Controlador de Hot-Swap SQLite WAL con Transición Atómica (§4, §6, §12.b, §39, §45).
library;

import 'dart:io' as io;
import 'package:sqlite3/sqlite3.dart';

import '../platform_guard.dart';
import 'wal_checkpoint_coordinator.dart';

/// Resultado de la operación de Hot-Swap atómico.
class HotSwapResult {
  final bool isSuccess;
  final String targetPath;
  final String sourcePath;
  final Duration duration;
  final bool integrityVerified;

  const HotSwapResult({
    required this.isSuccess,
    required this.targetPath,
    required this.sourcePath,
    required this.duration,
    required this.integrityVerified,
  });

  Map<String, dynamic> toJson() => <String, dynamic>{
    'is_success': isSuccess,
    'target_path': targetPath,
    'source_path': sourcePath,
    'duration_ms': duration.inMilliseconds,
    'integrity_verified': integrityVerified,
  };

  @override
  String toString() =>
      'HotSwapResult(success: $isSuccess, target: $targetPath, duration: ${duration.inMilliseconds}ms)';
}

/// Controlador de sustitución en caliente (Hot-Swap) para bases de datos SQLite en producción.
///
/// Implementa:
/// 1. Checkpoint WAL preventivo con backoff exponencial para volcar cambios pendientes a disco.
/// 2. Coordinación de desacople y cierre de conexiones/handles de lectura antes del movimiento físico.
/// 3. Sustitución atómica de archivos o carpetas con red de seguridad y rollback transaccional ante fallos.
/// 4. Verificación de integridad post-swap (`PRAGMA quick_check`).
class SqliteHotSwapController {
  final WalCheckpointCoordinator walCoordinator;
  final PlatformGuard platformGuard;

  SqliteHotSwapController({
    WalCheckpointCoordinator? walCoordinator,
    PlatformGuard? platformGuard,
  }) : walCoordinator = walCoordinator ?? const WalCheckpointCoordinator(),
       platformGuard = platformGuard ?? PlatformGuard();

  /// Ejecuta la sustitución atómica en caliente de [targetPath] por [stagingSourcePath].
  ///
  /// Parámetros:
  /// - [targetPath]: Ruta al archivo `.sqlite` o directorio `Data/` de producción.
  /// - [stagingSourcePath]: Ruta al archivo o directorio preparado en staging.
  /// - [onBeforeSwap]: Callback asíncrono para cerrar handles y pools de conexión antes del movimiento.
  /// - [onAfterSwap]: Callback asíncrono para reabrir conexiones tras el swap exitoso.
  /// - [verifyIntegrity]: Ejecuta `PRAGMA quick_check` sobre la base resultante.
  Future<HotSwapResult> hotSwap({
    required String targetPath,
    required String stagingSourcePath,
    CheckpointMode checkpointMode = CheckpointMode.truncate,
    Future<void> Function()? onBeforeSwap,
    Future<void> Function()? onAfterSwap,
    bool verifyIntegrity = true,
  }) async {
    final Stopwatch stopwatch = Stopwatch()..start();

    final bool isSourceDirectory = io.Directory(stagingSourcePath).existsSync();
    final bool isSourceFile = io.File(stagingSourcePath).existsSync();

    if (!isSourceDirectory && !isSourceFile) {
      throw io.FileSystemException(
        'El origen de staging para el hot-swap no existe en disco.',
        stagingSourcePath,
      );
    }

    // 1. Checkpoint preventivo si el target actual existe y es un archivo de BD SQLite
    if (io.File(targetPath).existsSync()) {
      await walCoordinator.checkpoint(targetPath, mode: checkpointMode);
    } else if (io.Directory(targetPath).existsSync()) {
      // Buscar bases de datos .sqlite en el directorio target y checkpointearlas
      final List<io.FileSystemEntity> entities = io.Directory(
        targetPath,
      ).listSync();
      for (final io.FileSystemEntity entity in entities) {
        if (entity is io.File &&
            (entity.path.endsWith('.sqlite') || entity.path.endsWith('.db'))) {
          await walCoordinator.checkpoint(entity.path, mode: checkpointMode);
        }
      }
    }

    // 2. Coordinación de desacople de handles de lectura
    if (onBeforeSwap != null) {
      await onBeforeSwap();
    }

    // 3. Sustitución física atómica con rollback transaccional
    if (isSourceDirectory) {
      await _swapDirectory(
        targetPath: targetPath,
        stagingPath: stagingSourcePath,
      );
    } else {
      await _swapFile(targetPath: targetPath, stagingPath: stagingSourcePath);
    }

    // 4. Verificación de integridad post-swap
    bool passedIntegrity = true;
    if (verifyIntegrity) {
      passedIntegrity = _verifyDatabaseIntegrity(targetPath);
    }

    // 5. Notificación post-swap para reapertura de handles
    if (onAfterSwap != null) {
      await onAfterSwap();
    }

    return HotSwapResult(
      isSuccess: true,
      targetPath: targetPath,
      sourcePath: stagingSourcePath,
      duration: stopwatch.elapsed,
      integrityVerified: passedIntegrity,
    );
  }

  Future<void> _swapFile({
    required String targetPath,
    required String stagingPath,
  }) async {
    final io.File targetFile = io.File(targetPath);
    final io.File stagingFile = io.File(stagingPath);
    final String backupPath =
        '$targetPath.bak_${DateTime.now().millisecondsSinceEpoch}';
    final io.File backupFile = io.File(backupPath);

    bool targetWasBackedUp = false;

    try {
      if (targetFile.existsSync()) {
        // En Windows, eliminar companion WAL y SHM si existen para evitar corrupción por stale shm
        final io.File walFile = io.File('$targetPath-wal');
        final io.File shmFile = io.File('$targetPath-shm');
        if (walFile.existsSync()) walFile.deleteSync();
        if (shmFile.existsSync()) shmFile.deleteSync();

        targetFile.renameSync(backupFile.path);
        targetWasBackedUp = true;
      }

      stagingFile.renameSync(targetFile.path);

      // Si el swap fue exitoso, purgar el backup
      if (backupFile.existsSync()) {
        backupFile.deleteSync();
      }
    } catch (e) {
      // Rollback transaccional ante cualquier fallo de renombrado
      if (targetWasBackedUp && backupFile.existsSync()) {
        try {
          if (targetFile.existsSync()) {
            targetFile.deleteSync();
          }
          backupFile.renameSync(targetFile.path);
        } catch (_) {}
      }
      throw io.FileSystemException(
        'Fallo crítico durante hot-swap de archivo SQLite (Rollback ejecutado): $e',
        targetPath,
      );
    }
  }

  Future<void> _swapDirectory({
    required String targetPath,
    required String stagingPath,
  }) async {
    final io.Directory targetDir = io.Directory(targetPath);
    final io.Directory stagingDir = io.Directory(stagingPath);
    final String backupPath =
        '${targetPath}_bak_${DateTime.now().millisecondsSinceEpoch}';
    final io.Directory backupDir = io.Directory(backupPath);

    bool targetWasBackedUp = false;

    try {
      if (targetDir.existsSync()) {
        targetDir.renameSync(backupDir.path);
        targetWasBackedUp = true;
      }

      stagingDir.renameSync(targetDir.path);

      // Purgar backup tras éxito
      if (backupDir.existsSync()) {
        backupDir.deleteSync(recursive: true);
      }
    } catch (e) {
      // Rollback transaccional
      if (targetWasBackedUp && backupDir.existsSync()) {
        try {
          if (targetDir.existsSync()) {
            targetDir.deleteSync(recursive: true);
          }
          backupDir.renameSync(targetDir.path);
        } catch (_) {}
      }
      throw io.FileSystemException(
        'Fallo crítico durante hot-swap de directorio SQLite (Rollback ejecutado): $e',
        targetPath,
      );
    }
  }

  bool _verifyDatabaseIntegrity(String path) {
    String dbPath = path;
    if (io.Directory(path).existsSync()) {
      // Buscar primera base de datos
      final List<io.FileSystemEntity> entities = io.Directory(path).listSync();
      final io.FileSystemEntity? found = entities
          .cast<io.FileSystemEntity?>()
          .firstWhere(
            (io.FileSystemEntity? e) =>
                e is io.File &&
                (e.path.endsWith('.sqlite') || e.path.endsWith('.db')),
            orElse: () => null,
          );
      if (found == null) return true;
      dbPath = found.path;
    }

    if (!io.File(dbPath).existsSync()) return true;

    Database? db;
    try {
      db = sqlite3.open(dbPath);
      final ResultSet rs = db.select('PRAGMA quick_check;');
      if (rs.isNotEmpty) {
        final dynamic val = rs.first.columnAt(0);
        return val == 'ok';
      }
      return true;
    } catch (_) {
      return false;
    } finally {
      try {
        db?.close();
      } catch (_) {}
    }
  }
}
