/// wal_checkpoint_coordinator_test.dart — Suite Física de Pruebas para WalCheckpointCoordinator (§4, §6, §39, §45).
library;

import 'dart:io' as io;
import 'package:axioma/axioma.dart';
import 'package:path/path.dart' as p;
import 'package:sqlite3/sqlite3.dart';
import 'package:test/test.dart';

void main() {
  group('WalCheckpointCoordinator Suite Física (§4, §6, §39, §45)', () {
    late io.Directory tempDir;
    late String dbPath;
    late WalCheckpointCoordinator coordinator;

    setUp(() {
      tempDir = io.Directory.systemTemp.createTempSync('wal_coordinator_test_');
      dbPath = p.join(tempDir.path, 'test_wal.db');
      coordinator = const WalCheckpointCoordinator(
        maxAttempts: 3,
        initialBackoff: Duration(milliseconds: 10),
      );

      // Inicializar base de datos física en modo WAL
      final Database db = sqlite3.open(dbPath);
      db.execute('PRAGMA journal_mode=WAL;');
      db.execute('CREATE TABLE items (id INTEGER PRIMARY KEY, name TEXT);');
      db.execute("INSERT INTO items (name) VALUES ('Alpha'), ('Beta');");
      db.close();
    });

    tearDown(() {
      if (tempDir.existsSync()) {
        tempDir.deleteSync(recursive: true);
      }
    });

    test(
      'Happy Path: Ejecuta checkpoint TRUNCATE exitosamente sobre base real WAL',
      () async {
        final CheckpointResult result = await coordinator.checkpoint(
          dbPath,
          mode: CheckpointMode.truncate,
        );

        expect(result.isSuccess, isTrue);
        expect(result.busy, equals(0));
        expect(result.databasePath, equals(dbPath));
        expect(result.attempts, greaterThanOrEqualTo(1));
      },
    );

    test(
      'Sad Path 1 (§6): Base de datos inexistente dispara FileSystemException',
      () async {
        final String nonExistent = p.join(tempDir.path, 'missing.db');

        await expectLater(
          () => coordinator.checkpoint(nonExistent),
          throwsA(isA<io.FileSystemException>()),
        );
      },
    );

    test(
      'Sad Path 2 (§6, §45): Transacción activa bloqueante dispara WALCheckpointBlockedException tras agotar reintentos',
      () async {
        // Abrir conexión primaria y mantener una transacción de escritura activa sin commit
        final Database lockingDb = sqlite3.open(dbPath);
        lockingDb.execute('BEGIN EXCLUSIVE TRANSACTION;');
        lockingDb.execute("INSERT INTO items (name) VALUES ('BlockedItem');");

        try {
          await expectLater(
            () => coordinator.checkpoint(dbPath, mode: CheckpointMode.truncate),
            throwsA(
              isA<WALCheckpointBlockedException>().having(
                (WALCheckpointBlockedException e) => e.attempts,
                'attempts',
                equals(3),
              ),
            ),
          );
        } finally {
          lockingDb.execute('ROLLBACK;');
          lockingDb.close();
        }
      },
    );
  });
}
