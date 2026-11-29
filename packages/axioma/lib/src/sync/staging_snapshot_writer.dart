/// staging_snapshot_writer.dart — Gestor Atómico de Staging con Purga Defensiva (§4, §6, §12.b, §39, §48).
library;

import 'dart:io' as io;
import 'package:path/path.dart' as p;

import 'snapshot_integrity_verifier.dart';
import 'sync_exceptions.dart';

/// Acción de descarga o transferencia hacia el directorio temporal de staging (§4).
typedef DownloadAction = Future<void> Function(io.Directory tempDirectory);

/// Gestor de staging atómico para descargas y preparación de snapshots.
///
/// Implementa:
/// 1. Aislamiento estricto de descargas en subdirectorios temporales `<stagingBaseDir>/<snapshotId>.tmp`.
/// 2. Verificación criptográfica SHA-256 previa a la promoción.
/// 3. Renombramiento atómico al directorio final `<stagingBaseDir>/<snapshotId>`.
/// 4. Purga automática e inmediata de temporales ante cualquier fallo, error o interrupción (§48).
class StagingSnapshotWriter {
  final String stagingBaseDirectory;
  final SnapshotIntegrityVerifier integrityVerifier;

  StagingSnapshotWriter({
    String? stagingBaseDirectory,
    SnapshotIntegrityVerifier? integrityVerifier,
  }) : stagingBaseDirectory = stagingBaseDirectory ?? 'Data_staging',
       integrityVerifier =
           integrityVerifier ?? const SnapshotIntegrityVerifier();

  /// Asegura la existencia del directorio base de staging.
  io.Directory get baseDirectory {
    final io.Directory dir = io.Directory(stagingBaseDirectory);
    if (!dir.existsSync()) {
      dir.createSync(recursive: true);
    }
    return dir;
  }

  /// Ejecuta el flujo completo de staging atómico con purga defensiva.
  ///
  /// Parámetros:
  /// - [snapshotId]: Identificador único o hash del snapshot (ej. `snap_20261129`).
  /// - [downloadAction]: Operación asíncrona que realiza la descarga física dentro de `tempDirectory`.
  /// - [expectedSha256]: Hash SHA-256 opcional para contrastar contra [singleFileName] o archivo único.
  /// - [singleFileName]: Nombre relativo del archivo a verificar con [expectedSha256].
  /// - [manifestFileName]: Nombre opcional del archivo de manifiesto (.sha256) dentro del temporal.
  ///
  /// Retorna el [io.Directory] definitivo del snapshot en staging promovido.
  Future<io.Directory> writeStagingSnapshot({
    required String snapshotId,
    required DownloadAction downloadAction,
    String? expectedSha256,
    String? singleFileName,
    String? manifestFileName,
  }) async {
    final String cleanId = snapshotId.replaceAll(RegExp(r'[\\/:*?"<>|]'), '_');
    final String tempDirName = '$cleanId.tmp';
    final io.Directory tempDir = io.Directory(
      p.join(baseDirectory.path, tempDirName),
    );

    // Si existía un temporal previo colgado por aborto abrupto, purgarlo de entrada
    if (tempDir.existsSync()) {
      _purgeDirectorySafe(tempDir);
    }
    tempDir.createSync(recursive: true);

    try {
      // 1. Ejecutar descarga física dentro del sandbox temporal
      await downloadAction(tempDir);

      // 2. Verificar integridad criptográfica si se especificó hash o manifiesto
      if (expectedSha256 != null && expectedSha256.trim().isNotEmpty) {
        final String targetFileName = singleFileName ?? 'data.sqlite';
        final io.File targetFile = io.File(
          p.join(tempDir.path, targetFileName),
        );
        await integrityVerifier.verifyFile(
          file: targetFile,
          expectedSha256: expectedSha256,
        );
      } else if (manifestFileName != null &&
          manifestFileName.trim().isNotEmpty) {
        final io.File manifestFile = io.File(
          p.join(tempDir.path, manifestFileName),
        );
        await integrityVerifier.verifyManifest(
          targetDirectory: tempDir,
          manifestFile: manifestFile,
        );
      }

      // 3. Renombramiento atómico a staging definitivo
      final io.Directory finalDir = io.Directory(
        p.join(baseDirectory.path, cleanId),
      );

      if (finalDir.existsSync()) {
        _purgeDirectorySafe(finalDir);
      }

      final io.Directory promoted = tempDir.renameSync(finalDir.path);
      return promoted;
    } on SyncException {
      // Purga defensiva mandatoria ante fallo de integridad (§48)
      _purgeDirectorySafe(tempDir);
      rethrow;
    } catch (e) {
      // Purga defensiva mandatoria ante cualquier otro fallo
      _purgeDirectorySafe(tempDir);
      rethrow;
    }
  }

  /// Limpia cualquier directorio temporal residual (*.tmp) en la base de staging.
  int purgeResidualTemps() {
    if (!baseDirectory.existsSync()) return 0;

    int purgedCount = 0;
    final List<io.FileSystemEntity> entities = baseDirectory.listSync();

    for (final io.FileSystemEntity entity in entities) {
      if (entity is io.Directory && entity.path.endsWith('.tmp')) {
        _purgeDirectorySafe(entity);
        purgedCount++;
      }
    }

    return purgedCount;
  }

  /// Lista los identificadores de snapshots disponibles y consolidados en staging (excluyendo .tmp).
  List<String> listAvailableStagedSnapshots() {
    if (!baseDirectory.existsSync()) return const <String>[];

    final List<String> available = <String>[];
    final List<io.FileSystemEntity> entities = baseDirectory.listSync();

    for (final io.FileSystemEntity entity in entities) {
      if (entity is io.Directory && !entity.path.endsWith('.tmp')) {
        available.add(p.basename(entity.path));
      }
    }

    return available;
  }

  /// Elimina un snapshot específico en staging si existe.
  bool removeStagedSnapshot(String snapshotId) {
    final io.Directory target = io.Directory(
      p.join(baseDirectory.path, snapshotId),
    );
    if (target.existsSync()) {
      _purgeDirectorySafe(target);
      return true;
    }
    return false;
  }

  void _purgeDirectorySafe(io.Directory dir) {
    try {
      if (dir.existsSync()) {
        dir.deleteSync(recursive: true);
      }
    } catch (_) {
      // INTENTIONAL: Silenciar posibles fallos si el SO mantiene locks momentáneos
    }
  }
}
