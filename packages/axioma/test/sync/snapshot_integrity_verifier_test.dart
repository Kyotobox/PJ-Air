/// snapshot_integrity_verifier_test.dart — Suite Física de Pruebas para SnapshotIntegrityVerifier (§4, §6, §39).
library;

import 'dart:convert';
import 'dart:io' as io;
import 'package:axioma/axioma.dart';
import 'package:crypto/crypto.dart';
import 'package:path/path.dart' as p;
import 'package:test/test.dart';

void main() {
  group('SnapshotIntegrityVerifier Suite Física (§4, §6, §39)', () {
    late io.Directory tempDir;
    late SnapshotIntegrityVerifier verifier;

    setUp(() {
      tempDir = io.Directory.systemTemp.createTempSync(
        'integrity_verifier_test_',
      );
      verifier = const SnapshotIntegrityVerifier();
    });

    tearDown(() {
      if (tempDir.existsSync()) {
        tempDir.deleteSync(recursive: true);
      }
    });

    test('Happy Path: Calcula y valida hash SHA-256 de archivo real', () async {
      final io.File file = io.File(p.join(tempDir.path, 'sample.bin'));
      final List<int> bytes = utf8.encode('CONEXT_SNAPSHOT_PAYLOAD_2026');
      file.writeAsBytesSync(bytes);

      final String expectedHash = sha256.convert(bytes).toString();
      final IntegrityVerificationResult result = await verifier.verifyFile(
        file: file,
        expectedSha256: expectedHash,
      );

      expect(result.isValid, isTrue);
      expect(result.actualHash, equals(expectedHash));
      expect(result.filePath, equals(file.path));
    });

    test(
      'Happy Path: Verificación de directorio completo mediante archivo de manifiesto .sha256',
      () async {
        final io.File f1 = io.File(p.join(tempDir.path, 'data.sqlite'));
        f1.writeAsStringSync('SQLITE_DATA_DUMMY');
        final String h1 = sha256
            .convert(utf8.encode('SQLITE_DATA_DUMMY'))
            .toString();

        final io.File f2 = io.File(p.join(tempDir.path, 'metadata.json'));
        f2.writeAsStringSync('{"version": "5.7.0"}');
        final String h2 = sha256
            .convert(utf8.encode('{"version": "5.7.0"}'))
            .toString();

        final io.File manifest = io.File(
          p.join(tempDir.path, 'manifest.sha256'),
        );
        manifest.writeAsStringSync('''
# Manifiesto de verificación
$h1  data.sqlite
$h2 *metadata.json
''');

        final List<IntegrityVerificationResult> results = await verifier
            .verifyManifest(targetDirectory: tempDir, manifestFile: manifest);

        expect(results.length, equals(2));
        expect(
          results.every((IntegrityVerificationResult r) => r.isValid),
          isTrue,
        );
      },
    );

    test(
      'Sad Path 1 (§6): Hash discordante dispara CorruptSnapshotException',
      () async {
        final io.File file = io.File(p.join(tempDir.path, 'corrupted.bin'));
        file.writeAsStringSync('ORIGINAL_DATA');

        const String wrongHash =
            '0000000000000000000000000000000000000000000000000000000000000000';

        expect(
          () => verifier.verifyFile(file: file, expectedSha256: wrongHash),
          throwsA(
            isA<CorruptSnapshotException>()
                .having(
                  (CorruptSnapshotException e) => e.expectedHash,
                  'expectedHash',
                  equals(wrongHash),
                )
                .having(
                  (CorruptSnapshotException e) => e.filePath,
                  'filePath',
                  equals(file.path),
                ),
          ),
        );
      },
    );

    test(
      'Sad Path 2 (§6): Archivo en manifiesto no encontrado en disco dispara CorruptSnapshotException',
      () async {
        const String fakeHash =
            '1111111111111111111111111111111111111111111111111111111111111111';
        final io.File manifest = io.File(
          p.join(tempDir.path, 'broken_manifest.sha256'),
        );
        manifest.writeAsStringSync('$fakeHash  missing_file.bin');

        expect(
          () => verifier.verifyManifest(
            targetDirectory: tempDir,
            manifestFile: manifest,
          ),
          throwsA(
            isA<CorruptSnapshotException>().having(
              (CorruptSnapshotException e) => e.actualHash,
              'actualHash',
              equals('FILE_NOT_FOUND'),
            ),
          ),
        );
      },
    );

    test(
      'Sad Path 3 (§6): Manifiesto vacío o inválido dispara CorruptSnapshotException',
      () async {
        final io.File emptyManifest = io.File(
          p.join(tempDir.path, 'empty.sha256'),
        );
        emptyManifest.writeAsStringSync('# Solo comentarios\n\n');

        expect(
          () => verifier.verifyManifest(
            targetDirectory: tempDir,
            manifestFile: emptyManifest,
          ),
          throwsA(isA<CorruptSnapshotException>()),
        );
      },
    );
  });
}
