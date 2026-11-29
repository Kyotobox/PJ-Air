/// sync_pre_validator_test.dart — Suite Física de Pruebas para SyncPreValidator (§4, §6, §39).
library;

import 'dart:io' as io;
import 'package:axioma/axioma.dart';
import 'package:path/path.dart' as p;
import 'package:test/test.dart';

void main() {
  group('SyncPreValidator Suite Física (§4, §6, §39)', () {
    late io.Directory tempDir;
    late io.File validConfFile;

    setUp(() {
      tempDir = io.Directory.systemTemp.createTempSync(
        'sync_pre_validator_test_',
      );
      validConfFile = io.File(p.join(tempDir.path, 'rclone.conf'));
      validConfFile.writeAsStringSync('''
[gdrive_origen]
type = drive
scope = drive.readonly
''');
    });

    tearDown(() {
      if (tempDir.existsSync()) {
        tempDir.deleteSync(recursive: true);
      }
    });

    test(
      'Happy Path: Consulta espacio real en disco mediante comando del SO',
      () async {
        final SyncPreValidator validator = SyncPreValidator();
        final int freeBytes = await validator.getAvailableDiskSpace(
          tempDir.path,
        );

        expect(freeBytes, greaterThan(0));
      },
    );

    test(
      'Happy Path: Validación exitosa cuando el espacio disponible es >= 1.5x',
      () async {
        // 100 MB de snapshot -> requiere 150 MB (157286400 B).
        // Proveemos 300 MB disponible.
        final SyncPreValidator validator = SyncPreValidator(
          diskSpaceResolver: (String _) async => 300 * 1024 * 1024,
        );

        final PreValidationResult result = await validator.validate(
          targetDirectory: tempDir.path,
          remoteSnapshotSizeBytes: 100 * 1024 * 1024,
          remote: 'gdrive_origen:',
          explicitConfigPath: validConfFile.path,
          checkRemote: false,
        );

        expect(result.isValid, isTrue);
        expect(result.rawSnapshotBytes, equals(100 * 1024 * 1024));
        expect(result.requiredBytes, equals(150 * 1024 * 1024));
        expect(result.availableBytes, equals(300 * 1024 * 1024));
        expect(result.configPath, equals(validConfFile.path));
      },
    );

    test('Happy Path: Validación con verificación remota exitosa', () async {
      final SyncPreValidator validator = SyncPreValidator(
        diskSpaceResolver: (String _) async => 500 * 1024 * 1024,
        remoteAccessibilityChecker:
            (String remote, {String? configPath}) async => true,
      );

      final PreValidationResult result = await validator.validate(
        targetDirectory: tempDir.path,
        remoteSnapshotSizeBytes: 100 * 1024 * 1024,
        remote: 'gdrive_origen:',
        explicitConfigPath: validConfFile.path,
        checkRemote: true,
      );

      expect(result.isValid, isTrue);
    });

    test(
      'Sad Path 1 (§6): Espacio disponible menor a 1.5x dispara InsufficientDiskSpaceException',
      () async {
        // Snapshot de 100 MB requiere 150 MB. Simulamos 120 MB disponibles.
        final SyncPreValidator validator = SyncPreValidator(
          diskSpaceResolver: (String _) async => 120 * 1024 * 1024,
        );

        expect(
          () => validator.validate(
            targetDirectory: tempDir.path,
            remoteSnapshotSizeBytes: 100 * 1024 * 1024,
            remote: 'gdrive_origen:',
            explicitConfigPath: validConfFile.path,
          ),
          throwsA(
            isA<InsufficientDiskSpaceException>()
                .having(
                  (InsufficientDiskSpaceException e) => e.availableBytes,
                  'availableBytes',
                  equals(120 * 1024 * 1024),
                )
                .having(
                  (InsufficientDiskSpaceException e) => e.requiredBytes,
                  'requiredBytes',
                  equals(150 * 1024 * 1024),
                ),
          ),
        );
      },
    );

    test(
      'Sad Path 2 (§6): Credencial inexistente dispara RcloneCredentialsException previo a disco',
      () async {
        final SyncPreValidator validator = SyncPreValidator(
          diskSpaceResolver: (String _) async => 500 * 1024 * 1024,
        );

        expect(
          () => validator.validate(
            targetDirectory: tempDir.path,
            remoteSnapshotSizeBytes: 100 * 1024 * 1024,
            remote: 'gdrive_origen:',
            explicitConfigPath: p.join(tempDir.path, 'missing_rclone.conf'),
          ),
          throwsA(isA<RcloneCredentialsException>()),
        );
      },
    );

    test(
      'Sad Path 3 (§6): Remoto inalcanzable dispara RcloneUnreachableException',
      () async {
        final SyncPreValidator validator = SyncPreValidator(
          diskSpaceResolver: (String _) async => 500 * 1024 * 1024,
          remoteAccessibilityChecker:
              (String remote, {String? configPath}) async {
                throw RcloneUnreachableException(
                  'No route to host',
                  remote: remote,
                  exitCode: 1,
                );
              },
        );

        expect(
          () => validator.validate(
            targetDirectory: tempDir.path,
            remoteSnapshotSizeBytes: 100 * 1024 * 1024,
            remote: 'gdrive_origen:',
            explicitConfigPath: validConfFile.path,
            checkRemote: true,
          ),
          throwsA(isA<RcloneUnreachableException>()),
        );
      },
    );
  });
}
