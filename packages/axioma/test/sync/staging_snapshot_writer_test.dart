/// staging_snapshot_writer_test.dart — Suite Física de Pruebas para StagingSnapshotWriter (§4, §6, §39, §48).
library;

import 'dart:convert';
import 'dart:io' as io;
import 'package:axioma/axioma.dart';
import 'package:crypto/crypto.dart';
import 'package:path/path.dart' as p;
import 'package:test/test.dart';

void main() {
  group('StagingSnapshotWriter Suite Física (§4, §6, §39, §48)', () {
    late io.Directory tempDir;
    late StagingSnapshotWriter writer;

    setUp(() {
      tempDir = io.Directory.systemTemp.createTempSync('staging_writer_test_');
      writer = StagingSnapshotWriter(
        stagingBaseDirectory: p.join(tempDir.path, 'Data_staging'),
      );
    });

    tearDown(() {
      if (tempDir.existsSync()) {
        tempDir.deleteSync(recursive: true);
      }
    });

    test(
      'Happy Path: Descarga, verificación y promoción atómica a directorio definitivo',
      () async {
        const String payload = 'SQLITE_REAL_DB_IMAGE_2026';
        final String expectedHash = sha256
            .convert(utf8.encode(payload))
            .toString();

        final io.Directory promoted = await writer.writeStagingSnapshot(
          snapshotId: 'snap_100',
          singleFileName: 'db.sqlite',
          expectedSha256: expectedHash,
          downloadAction: (io.Directory dir) async {
            final io.File f = io.File(p.join(dir.path, 'db.sqlite'));
            f.writeAsStringSync(payload);
          },
        );

        expect(promoted.existsSync(), isTrue);
        expect(p.basename(promoted.path), equals('snap_100'));

        // Verificar que el temporal ya no existe
        final io.Directory tmpDir = io.Directory(
          p.join(writer.stagingBaseDirectory, 'snap_100.tmp'),
        );
        expect(tmpDir.existsSync(), isFalse);

        // Verificar listado de disponibles
        final List<String> available = writer.listAvailableStagedSnapshots();
        expect(available, contains('snap_100'));
      },
    );

    test('Happy Path: Purga manual de temporales residuales', () {
      final io.Directory staleTmp = io.Directory(
        p.join(writer.stagingBaseDirectory, 'stale.tmp'),
      );
      staleTmp.createSync(recursive: true);

      expect(staleTmp.existsSync(), isTrue);
      final int purged = writer.purgeResidualTemps();
      expect(purged, equals(1));
      expect(staleTmp.existsSync(), isFalse);
    });

    test(
      'Sad Path 1 (§6, §48): Fallo de descarga purga de inmediato el directorio .tmp',
      () async {
        final io.Directory tmpDir = io.Directory(
          p.join(writer.stagingBaseDirectory, 'snap_fail.tmp'),
        );

        await expectLater(
          () => writer.writeStagingSnapshot(
            snapshotId: 'snap_fail',
            downloadAction: (io.Directory dir) async {
              final io.File partial = io.File(p.join(dir.path, 'partial.bin'));
              partial.writeAsStringSync('corrupt_part');
              throw const io.SocketException(
                'Interrupción de red durante descarga',
              );
            },
          ),
          throwsA(isA<io.SocketException>()),
        );

        // Invariante §48: Cero archivos/directorios temporales colgados
        expect(tmpDir.existsSync(), isFalse);
        expect(writer.listAvailableStagedSnapshots(), isEmpty);
      },
    );

    test(
      'Sad Path 2 (§6, §48): Checksum corrupto purga el .tmp y dispara CorruptSnapshotException',
      () async {
        final io.Directory tmpDir = io.Directory(
          p.join(writer.stagingBaseDirectory, 'snap_corrupt.tmp'),
        );

        await expectLater(
          () => writer.writeStagingSnapshot(
            snapshotId: 'snap_corrupt',
            singleFileName: 'db.sqlite',
            expectedSha256:
                '9999999999999999999999999999999999999999999999999999999999999999',
            downloadAction: (io.Directory dir) async {
              final io.File f = io.File(p.join(dir.path, 'db.sqlite'));
              f.writeAsStringSync('ACTUAL_PAYLOAD');
            },
          ),
          throwsA(isA<CorruptSnapshotException>()),
        );

        // Invariante §48: Debe quedar purgado de inmediato tras el fallo criptográfico
        expect(tmpDir.existsSync(), isFalse);
        expect(writer.listAvailableStagedSnapshots(), isEmpty);
      },
    );
  });
}
