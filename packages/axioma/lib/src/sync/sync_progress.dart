/// sync_progress.dart — Modelo Inmutable de Progreso Reactivo de Sincronización (§39, Pure Dart).
library;

/// Representación reactiva del estado y progreso de sincronización.
class SyncProgress {
  final int bytesTransferred;
  final int totalBytes;
  final double percentage; // 0.0 a 100.0
  final String speed; // ej. "12.5 MiB/s"
  final String eta; // ej. "01m30s"
  final int filesTransferred;
  final int totalFiles;
  final String? currentFile;
  final String rawLine;
  final bool isComplete;

  const SyncProgress({
    this.bytesTransferred = 0,
    this.totalBytes = 0,
    this.percentage = 0.0,
    this.speed = '',
    this.eta = '',
    this.filesTransferred = 0,
    this.totalFiles = 0,
    this.currentFile,
    this.rawLine = '',
    this.isComplete = false,
  });

  /// Factory inicial (0% progreso).
  factory SyncProgress.initial() => const SyncProgress();

  /// Factory completado (100% progreso).
  factory SyncProgress.completed({int totalBytes = 0, int totalFiles = 0}) =>
      SyncProgress(
        bytesTransferred: totalBytes,
        totalBytes: totalBytes,
        percentage: 100.0,
        filesTransferred: totalFiles,
        totalFiles: totalFiles,
        isComplete: true,
      );

  static final RegExp _bytesRegex = RegExp(
    r'Transferred:\s+([0-9.]+)\s*([A-Za-z]+)\s*/\s*([0-9.]+)\s*([A-Za-z]+),\s*([0-9.]+)%,\s*([0-9.]+\s*[A-Za-z]+/s)?(?:,\s*ETA\s*([0-9a-z]+))?',
    caseSensitive: false,
  );

  static final RegExp _filesRegex = RegExp(
    r'Transferred:\s+(\d+)\s*/\s*(\d+),\s*([0-9.]+)%',
    caseSensitive: false,
  );

  static final RegExp _percentageRegex = RegExp(r'(\d+(?:\.\d+)?)%');

  /// Parser reactivo de líneas stdout emitidas por rclone (`--progress` / `--stats`).
  static SyncProgress? parseRcloneLine(String line) {
    final String trimmed = line.trim();
    if (trimmed.isEmpty) return null;

    // Caso 1: Línea detallada de bytes transferidos
    // Transferred:   12.345 MiB / 100.000 MiB, 12%, 2.5 MiB/s, ETA 35s
    final RegExpMatch? byteMatch = _bytesRegex.firstMatch(trimmed);
    if (byteMatch != null) {
      final double val1 = double.tryParse(byteMatch.group(1) ?? '0') ?? 0;
      final String unit1 = byteMatch.group(2) ?? 'B';
      final double val2 = double.tryParse(byteMatch.group(3) ?? '0') ?? 0;
      final String unit2 = byteMatch.group(4) ?? 'B';
      final double pct = double.tryParse(byteMatch.group(5) ?? '0') ?? 0.0;
      final String speed = byteMatch.group(6)?.trim() ?? '';
      final String eta = byteMatch.group(7)?.trim() ?? '';

      final int bytesTransferred = _convertToBytes(val1, unit1);
      final int totalBytes = _convertToBytes(val2, unit2);

      return SyncProgress(
        bytesTransferred: bytesTransferred,
        totalBytes: totalBytes,
        percentage: pct.clamp(0.0, 100.0),
        speed: speed,
        eta: eta,
        rawLine: trimmed,
        isComplete: pct >= 100.0,
      );
    }

    // Caso 2: Línea de archivos transferidos
    // Transferred:      5 / 10, 50%
    final RegExpMatch? fileMatch = _filesRegex.firstMatch(trimmed);
    if (fileMatch != null) {
      final int filesDone = int.tryParse(fileMatch.group(1) ?? '0') ?? 0;
      final int filesTotal = int.tryParse(fileMatch.group(2) ?? '0') ?? 0;
      final double pct = double.tryParse(fileMatch.group(3) ?? '0') ?? 0.0;

      return SyncProgress(
        filesTransferred: filesDone,
        totalFiles: filesTotal,
        percentage: pct.clamp(0.0, 100.0),
        rawLine: trimmed,
        isComplete: pct >= 100.0,
      );
    }

    // Caso 3: Archivo individual en transferencia (* filename: 25% /100%, 1.2 MiB/s, 10s)
    if (trimmed.startsWith('*')) {
      final RegExpMatch? pctMatch = _percentageRegex.firstMatch(trimmed);
      final double pct = pctMatch != null
          ? (double.tryParse(pctMatch.group(1) ?? '0') ?? 0.0)
          : 0.0;
      final String cleanName = trimmed
          .replaceFirst('*', '')
          .trim()
          .split(':')
          .first
          .trim();
      return SyncProgress(
        currentFile: cleanName,
        percentage: pct.clamp(0.0, 100.0),
        rawLine: trimmed,
        isComplete: false,
      );
    }

    return null;
  }

  static int _convertToBytes(double value, String unit) {
    final String u = unit.toUpperCase();
    if (u.startsWith('G')) return (value * 1024 * 1024 * 1024).round();
    if (u.startsWith('M')) return (value * 1024 * 1024).round();
    if (u.startsWith('K')) return (value * 1024).round();
    return value.round();
  }

  Map<String, dynamic> toJson() => <String, dynamic>{
    'bytes_transferred': bytesTransferred,
    'total_bytes': totalBytes,
    'percentage': percentage,
    'speed': speed,
    'eta': eta,
    'files_transferred': filesTransferred,
    'total_files': totalFiles,
    'current_file': currentFile,
    'is_complete': isComplete,
    'raw_line': rawLine,
  };

  @override
  String toString() =>
      'SyncProgress(${percentage.toStringAsFixed(1)}%, transferred: $bytesTransferred/$totalBytes bytes, speed: $speed, eta: $eta, files: $filesTransferred/$totalFiles, file: $currentFile)';
}
