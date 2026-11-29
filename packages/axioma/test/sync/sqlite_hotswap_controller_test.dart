/// sqlite_hotswap_controller_test.dart — Suite Física de Pruebas para SqliteHotSwapController (§4, §6, §39, §45).
library;

import 'dart:io' as io;
import 'package:axioma/axioma.dart';
import 'package:path/path.dart' as p;
import 'package:sqlite3/sqlite3.dart';
import 'package:test/test.dart';

void main() {
  group('SqliteHotSwapController Suite Física (§4, §6, §39, §45)', () {
    late io.Directory tempDir;
    late SqliteHotSwapController controller;

    setUp(() {
      tempDir = io.Directory.systemTemp.createTempSync(
        'hotswap_controller_test_',
      );
      controller = SqliteHotSwapController(
        walCoordinator: const WalCheckpointCoordinator(
          maxAttempts: 2,
          initialBackoff: Duration(milliseconds: 10),
        ),
      );
    });

    tearDown(() {
      if (tempDir.existsSync()) {
        tempDir.deleteSync(recursive: true);
      }
    });

    void createSampleDb(String path, String label, int count) {
      final Database db = sqlite3.open(path);
      db.execute('PRAGMA journal_mode=WAL;');
      db.execute('CREATE TABLE data (id INTEGER PRIMARY KEY, label TEXT);');
      for (int i = 1; i <= count; i++) {
        db.execute("INSERT INTO data (label) VALUES ('$label-$i');");
      }
      db.close();
    }

    test(
      'Happy Path: Hot-Swap de archivo individual con verificación de integridad',
      () async {
        final String targetPath = p.join(tempDir.path, 'prod.sqlite');
        final String stagingPath = p.join(tempDir.path, 'staging.sqlite');

        createSampleDb(targetPath, 'OLD_PROD', 2);
        createSampleDb(stagingPath, 'NEW_STAGED', 10);

        bool beforeSwapCalled = false;
        bool afterSwapCalled = false;

        final HotSwapResult result = await controller.hotSwap(
          targetPath: targetPath,
          stagingSourcePath: stagingPath,
          onBeforeSwap: () async {
            beforeSwapCalled = true;
          },
          onAfterSwap: () async {
            afterSwapCalled = true;
          },
          verifyIntegrity: true,
        );

        expect(result.isSuccess, isTrue);
        expect(result.integrityVerified, isTrue);
        expect(beforeSwapCalled, isTrue);
        expect(afterSwapCalled, isTrue);

        // Verificar que el archivo target ahora contiene los 10 registros de staging
        final Database swappedDb = sqlite3.open(targetPath);
        final ResultSet rs = swappedDb.select('SELECT COUNT(*) FROM data;');
        expect(rs.first.columnAt(0), equals(10));
        swappedDb.close();

        // Verificar que el archivo staging fue movido
        expect(io.File(stagingPath).existsSync(), isFalse);
      },
    );

    test('Happy Path: Hot-Swap de directorio Data completo', () async {
      final io.Directory targetDir = io.Directory(p.join(tempDir.path, 'Data'));
      targetDir.createSync(recursive: true);
      createSampleDb(p.join(targetDir.path, 'db1.sqlite'), 'TARGET_DATA', 3);

      final io.Directory stagingDir = io.Directory(
        p.join(tempDir.path, 'Data_staging'),
      );
      stagingDir.createSync(recursive: true);
      createSampleDb(p.join(stagingDir.path, 'db1.sqlite'), 'STAGED_DATA', 7);

      final HotSwapResult result = await controller.hotSwap(
        targetPath: targetDir.path,
        stagingSourcePath: stagingDir.path,
        verifyIntegrity: true,
      );

      expect(result.isSuccess, isTrue);
      expect(result.integrityVerified, isTrue);

      final Database swappedDb = sqlite3.open(
        p.join(targetDir.path, 'db1.sqlite'),
      );
      final ResultSet rs = swappedDb.select('SELECT COUNT(*) FROM data;');
      expect(rs.first.columnAt(0), equals(7));
      swappedDb.close();
    });

    test(
      'Sad Path 1 (§6): Staging inexistente dispara FileSystemException previo a cualquier swap',
      () async {
        final String targetPath = p.join(tempDir.path, 'existing.sqlite');
        createSampleDb(targetPath, 'EXISTING', 1);

        final String missingStaging = p.join(
          tempDir.path,
          'missing_staging.sqlite',
        );

        await expectLater(
          () => controller.hotSwap(
            targetPath: targetPath,
            stagingSourcePath: missingStaging,
          ),
          throwsA(isA<io.FileSystemException>()),
        );
      },
    );

    test(
      'Sad Path 2 (§6, §45): Checkpoint bloqueado en target aborta el swap y preserva estado original',
      () async {
        final String targetPath = p.join(tempDir.path, 'locked_target.sqlite');
        final String stagingPath = p.join(tempDir.path, 'staged_ready.sqlite');

        createSampleDb(targetPath, 'ORIGINAL', 5);
        createSampleDb(stagingPath, 'NEW', 15);

        // Bloquear target con transacción exclusiva abierta
        final Database lockingDb = sqlite3.open(targetPath);
        lockingDb.execute('BEGIN EXCLUSIVE TRANSACTION;');
        lockingDb.execute("INSERT INTO data (label) VALUES ('LOCK_ROW');");

        try {
          await expectLater(
            () => controller.hotSwap(
              targetPath: targetPath,
              stagingSourcePath: stagingPath,
            ),
            throwsA(isA<WALCheckpointBlockedException>()),
          );
        } finally {
          lockingDb.execute('ROLLBACK;');
          lockingDb.close();
        }

        // Comprobar que target sigue existiendo y staging no se movió
        expect(io.File(targetPath).existsSync(), isTrue);
        expect(io.File(stagingPath).existsSync(), isTrue);
      },
    );
  });
}
