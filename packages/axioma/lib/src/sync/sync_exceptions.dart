/// sync_exceptions.dart — Jerarquía de Excepciones Tipadas para Sincronización Bajo Demanda (§6, §39).
library;

/// Clase base de excepciones del subsistema de sincronización.
abstract class SyncException implements Exception {
  final String message;
  final String? details;
  final int? exitCode;

  const SyncException(this.message, {this.details, this.exitCode});

  @override
  String toString() {
    final StringBuffer buffer = StringBuffer('$runtimeType: $message');
    if (details != null && details!.isNotEmpty) {
      buffer.write(' (details: $details)');
    }
    if (exitCode != null) {
      buffer.write(' [exitCode: $exitCode]');
    }
    return buffer.toString();
  }
}

/// Disparada cuando la invocación de rclone excede el tiempo límite configurado (§6).
class RcloneTimeoutException extends SyncException {
  final Duration timeout;
  final int? pid;

  const RcloneTimeoutException(
    super.message, {
    required this.timeout,
    this.pid,
    super.details,
  });

  @override
  String toString() =>
      'RcloneTimeoutException: $message (timeout: ${timeout.inSeconds}s, pid: $pid)';
}

/// Disparada cuando el origen o destino remoto de rclone es inalcanzable (DNS, red, credenciales) (§6).
class RcloneUnreachableException extends SyncException {
  final String remote;

  const RcloneUnreachableException(
    super.message, {
    required this.remote,
    super.details,
    super.exitCode,
  });

  @override
  String toString() =>
      'RcloneUnreachableException: $message (remote: $remote, details: $details, exitCode: $exitCode)';
}

/// Disparada cuando rclone termina con código de error no cero y no es timeout ni inalcanzabilidad (§6).
class RcloneProcessException extends SyncException {
  final String command;

  const RcloneProcessException(
    super.message, {
    required this.command,
    required super.exitCode,
    super.details,
  });

  @override
  String toString() =>
      'RcloneProcessException: $message (command: $command, exitCode: $exitCode, details: $details)';
}

/// Disparada cuando el espacio en disco local disponible es insuficiente (< 1.5x tamaño requerido) (§6).
class InsufficientDiskSpaceException extends SyncException {
  final int availableBytes;
  final int requiredBytes;

  const InsufficientDiskSpaceException(
    super.message, {
    required this.availableBytes,
    required this.requiredBytes,
    super.details,
  });

  @override
  String toString() =>
      'InsufficientDiskSpaceException: $message (available: $availableBytes B, required: $requiredBytes B)';
}

/// Disparada cuando las credenciales de rclone son inexistentes, inválidas o corruptas (§6).
class RcloneCredentialsException extends SyncException {
  final String configPath;

  const RcloneCredentialsException(
    super.message, {
    required this.configPath,
    super.details,
  });

  @override
  String toString() =>
      'RcloneCredentialsException: $message (configPath: $configPath, details: $details)';
}

/// Disparada cuando el checksum SHA-256 del snapshot no coincide o el archivo está dañado (§6).
class CorruptSnapshotException extends SyncException {
  final String expectedHash;
  final String actualHash;
  final String filePath;

  const CorruptSnapshotException(
    super.message, {
    required this.expectedHash,
    required this.actualHash,
    required this.filePath,
    super.details,
  });

  @override
  String toString() =>
      'CorruptSnapshotException: $message (file: $filePath, expected: $expectedHash, actual: $actualHash)';
}

/// Disparada cuando el checkpoint de SQLite WAL falla repetidamente por bloqueos concurrentes (§6).
class WALCheckpointBlockedException extends SyncException {
  final int attempts;
  final Duration backoffElapsed;

  const WALCheckpointBlockedException(
    super.message, {
    required this.attempts,
    required this.backoffElapsed,
    super.details,
  });

  @override
  String toString() =>
      'WALCheckpointBlockedException: $message (attempts: $attempts, elapsed: ${backoffElapsed.inMilliseconds}ms)';
}
