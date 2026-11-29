/// snapshot_integrity_verifier.dart — Verificador Criptográfico SHA-256 de Snapshots (§4, §6, §39).
library;

import 'dart:convert';
import 'dart:io' as io;
import 'package:crypto/crypto.dart';
import 'package:path/path.dart' as p;

import 'sync_exceptions.dart';

/// Resultado de la verificación de integridad de un snapshot o archivo.
class IntegrityVerificationResult {
  final bool isValid;
  final String filePath;
  final String expectedHash;
  final String actualHash;

  const IntegrityVerificationResult({
    required this.isValid,
    required this.filePath,
    required this.expectedHash,
    required this.actualHash,
  });

  Map<String, dynamic> toJson() => <String, dynamic>{
    'is_valid': isValid,
    'file_path': filePath,
    'expected_hash': expectedHash,
    'actual_hash': actualHash,
  };

  @override
  String toString() =>
      'IntegrityVerificationResult(valid: $isValid, file: $filePath, hash: $actualHash)';
}

/// Verificador de integridad para snapshots de datos.
///
/// Procesa archivos mediante streaming para evitar sobrecargar la memoria RAM,
/// calculando digests SHA-256 y contrastándolos contra manifiestos remotos (.sha256).
class SnapshotIntegrityVerifier {
  const SnapshotIntegrityVerifier();

  /// Calcula el hash SHA-256 de [file] mediante streaming seguro.
  Future<String> computeFileSha256(io.File file) async {
    if (!file.existsSync()) {
      throw io.FileSystemException(
        'El archivo a verificar no existe',
        file.path,
      );
    }

    final Digest digest = await sha256.bind(file.openRead()).first;
    return digest.toString().toLowerCase();
  }

  /// Verifica que el hash de [file] coincida exactamente con [expectedSha256].
  ///
  /// Lanza [CorruptSnapshotException] si los hashes difieren (§6).
  Future<IntegrityVerificationResult> verifyFile({
    required io.File file,
    required String expectedSha256,
  }) async {
    final String actualHash = await computeFileSha256(file);
    final String cleanExpected = expectedSha256.trim().toLowerCase();

    if (actualHash != cleanExpected) {
      throw CorruptSnapshotException(
        'El checksum SHA-256 del archivo no coincide con el valor esperado del manifiesto.',
        expectedHash: cleanExpected,
        actualHash: actualHash,
        filePath: file.path,
        details:
            'Integridad comprometida o archivo corrupto durante la transferencia.',
      );
    }

    return IntegrityVerificationResult(
      isValid: true,
      filePath: file.path,
      expectedHash: cleanExpected,
      actualHash: actualHash,
    );
  }

  /// Parsea un archivo de manifiesto (.sha256) estándar.
  /// Formato soportado: `<hash>  <nombre_archivo>` o `<hash> *<nombre_archivo>` o `<hash>`.
  Map<String, String> parseManifestContent(
    String content, {
    String? defaultFileName,
  }) {
    final Map<String, String> result = <String, String>{};
    final List<String> lines = const LineSplitter().convert(content);

    for (final String rawLine in lines) {
      final String line = rawLine.trim();
      if (line.isEmpty || line.startsWith('#')) continue;

      // Regex para: <hash-64-hex> <separador> <rel_path>
      final RegExp match = RegExp(r'^([a-fA-F0-9]{64})\s+[*]?(.+)$');
      final RegExpMatch? m = match.firstMatch(line);
      if (m != null) {
        final String hash = m.group(1)!.toLowerCase();
        final String fileName = m.group(2)!.trim();
        result[fileName] = hash;
      } else if (RegExp(r'^[a-fA-F0-9]{64}$').hasMatch(line)) {
        // Línea con solo el hash de 64 caracteres
        final String key = defaultFileName ?? 'snapshot';
        result[key] = line.toLowerCase();
      }
    }

    return result;
  }

  /// Verifica todos los archivos descritos en un archivo [manifestFile] dentro de [targetDirectory].
  ///
  /// Lanza [CorruptSnapshotException] ante la primera discrepancia detectada.
  Future<List<IntegrityVerificationResult>> verifyManifest({
    required io.Directory targetDirectory,
    required io.File manifestFile,
  }) async {
    if (!manifestFile.existsSync()) {
      throw io.FileSystemException(
        'Manifiesto no encontrado',
        manifestFile.path,
      );
    }

    final String content = manifestFile.readAsStringSync();
    final Map<String, String> manifestEntries = parseManifestContent(content);

    if (manifestEntries.isEmpty) {
      throw CorruptSnapshotException(
        'El manifiesto SHA-256 no contiene registros válidos.',
        expectedHash: 'N/A',
        actualHash: 'N/A',
        filePath: manifestFile.path,
      );
    }

    final List<IntegrityVerificationResult> results =
        <IntegrityVerificationResult>[];

    for (final MapEntry<String, String> entry in manifestEntries.entries) {
      final String relativePath = entry.key;
      final String expectedHash = entry.value;
      final io.File targetFile = io.File(
        p.join(targetDirectory.path, relativePath),
      );

      if (!targetFile.existsSync()) {
        throw CorruptSnapshotException(
          'El archivo referenciado en el manifiesto no existe en el destino.',
          expectedHash: expectedHash,
          actualHash: 'FILE_NOT_FOUND',
          filePath: targetFile.path,
        );
      }

      final IntegrityVerificationResult res = await verifyFile(
        file: targetFile,
        expectedSha256: expectedHash,
      );
      results.add(res);
    }

    return results;
  }
}
