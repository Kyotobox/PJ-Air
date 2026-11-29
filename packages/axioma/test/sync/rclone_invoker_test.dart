/// rclone_invoker_test.dart — Suite Física de Pruebas para RcloneInvoker (§4, §6, §39, §45).
///
/// Principios Constitucionales:
/// - §4 Tolerancia Cero a Mocks (Procesos reales del sistema operativo vía `dart run` / scratch scripts).
/// - §6 Sad Paths Mandatorios con excepciones tipadas (`throwsA<RcloneTimeoutException>`, `throwsA<RcloneUnreachableException>`, etc.).
/// - §39 Pure Dart Core y paridad Multi-OS.
library;

import 'dart:io' as io;
import 'package:axioma/axioma.dart';
import 'package:path/path.dart' as p;
import 'package:test/test.dart';

void main() {
  group('SyncProgress Parser & Model (§39)', () {
    test(
      'Happy Path: Parsea correctamente línea de transferencia de bytes',
      () {
        const String line =
            'Transferred:   12.500 MiB / 50.000 MiB, 25%, 2.5 MiB/s, ETA 15s';
        final SyncProgress? progress = SyncProgress.parseRcloneLine(line);

        expect(progress, isNotNull);
        expect(progress!.percentage, equals(25.0));
        expect(progress.speed, equals('2.5 MiB/s'));
        expect(progress.eta, equals('15s'));
        expect(progress.bytesTransferred, equals((12.5 * 1024 * 1024).round()));
        expect(progress.totalBytes, equals((50.0 * 1024 * 1024).round()));
        expect(progress.isComplete, isFalse);
      },
    );

    test('Happy Path: Parsea correctamente línea de archivos transferidos', () {
      const String line = 'Transferred:      10 / 20, 50%';
      final SyncProgress? progress = SyncProgress.parseRcloneLine(line);

      expect(progress, isNotNull);
      expect(progress!.filesTransferred, equals(10));
      expect(progress.totalFiles, equals(20));
      expect(progress.percentage, equals(50.0));
      expect(progress.isComplete, isFalse);
    });

    test('Happy Path: Parsea archivo individual en transferencia', () {
      const String line = '* database.sqlite: 75% /100%, 1.2 MiB/s, 5s';
      final SyncProgress? progress = SyncProgress.parseRcloneLine(line);

      expect(progress, isNotNull);
      expect(progress!.currentFile, equals('database.sqlite'));
      expect(progress.percentage, equals(75.0));
      expect(progress.isComplete, isFalse);
    });

    test('Happy Path: Factories initial y completed', () {
      final SyncProgress initial = SyncProgress.initial();
      expect(initial.percentage, equals(0.0));
      expect(initial.isComplete, isFalse);

      final SyncProgress completed = SyncProgress.completed(
        totalBytes: 1024,
        totalFiles: 2,
      );
      expect(completed.percentage, equals(100.0));
      expect(completed.bytesTransferred, equals(1024));
      expect(completed.filesTransferred, equals(2));
      expect(completed.isComplete, isTrue);
    });

    test('Sad Path (§6): Línea vacía o no coincidente retorna null', () {
      expect(SyncProgress.parseRcloneLine(''), isNull);
      expect(SyncProgress.parseRcloneLine('   '), isNull);
      expect(
        SyncProgress.parseRcloneLine('Unrelated log info from rclone'),
        isNull,
      );
    });
  });

  group('RcloneInvoker Physical OS Process Suite (§4, §6, §45)', () {
    late io.Directory tempDir;

    setUp(() {
      tempDir = io.Directory.systemTemp.createTempSync('rclone_invoker_test_');
    });

    tearDown(() {
      if (tempDir.existsSync()) {
        tempDir.deleteSync(recursive: true);
      }
    });

    io.File createScript(String name, String content) {
      final io.File file = io.File(p.join(tempDir.path, name));
      file.writeAsStringSync(content);
      return file;
    }

    test(
      'Happy Path: Streaming de progreso reactivo con proceso real',
      () async {
        final io.File script = createScript('success_script.dart', '''
import 'dart:io';

void main() {
  print('Transferred:   10.000 MiB / 20.000 MiB, 50%, 5.0 MiB/s, ETA 2s');
  print('Transferred:   20.000 MiB / 20.000 MiB, 100%, 5.0 MiB/s, ETA 0s');
  exit(0);
}
''');

        final RcloneInvoker invoker = RcloneInvoker(
          rcloneExecutable: io.Platform.resolvedExecutable,
          processStarter:
              (
                String exec,
                List<String> args, {
                Map<String, String>? environment,
                String? workingDirectory,
              }) {
                return io.Process.start(exec, <String>[script.path]);
              },
        );

        final List<SyncProgress> events = await invoker
            .sync(source: 'gdrive:source', destination: 'C:/local/dest')
            .toList();

        expect(events.length, greaterThanOrEqualTo(2));
        expect(events.first.percentage, equals(50.0));
        expect(events.last.isComplete, isTrue);
      },
    );

    test(
      'Sad Path 1 (§6, §45): Timeout dispara RcloneTimeoutException y liquida proceso',
      () async {
        final io.File script = createScript('timeout_script.dart', '''
import 'dart:io';
import 'dart:async';

void main() async {
  print('Starting slow process...');
  await Future.delayed(const Duration(seconds: 10));
  exit(0);
}
''');

        final RcloneInvoker invoker = RcloneInvoker(
          rcloneExecutable: io.Platform.resolvedExecutable,
          processStarter:
              (
                String exec,
                List<String> args, {
                Map<String, String>? environment,
                String? workingDirectory,
              }) {
                return io.Process.start(exec, <String>[script.path]);
              },
        );

        expect(
          () => invoker
              .sync(
                source: 'gdrive:source',
                destination: 'C:/local/dest',
                timeout: const Duration(milliseconds: 150),
              )
              .toList(),
          throwsA(
            isA<RcloneTimeoutException>().having(
              (RcloneTimeoutException e) => e.timeout.inMilliseconds,
              'timeout',
              150,
            ),
          ),
        );
      },
    );

    test(
      'Sad Path 2 (§6): Inalcanzabilidad de red dispara RcloneUnreachableException',
      () async {
        final io.File script = createScript('unreachable_script.dart', '''
import 'dart:io';

void main() {
  stderr.writeln('Failed to create file system for "gdrive_remote:": network is unreachable');
  exit(1);
}
''');

        final RcloneInvoker invoker = RcloneInvoker(
          rcloneExecutable: io.Platform.resolvedExecutable,
          processStarter:
              (
                String exec,
                List<String> args, {
                Map<String, String>? environment,
                String? workingDirectory,
              }) {
                return io.Process.start(exec, <String>[script.path]);
              },
        );

        expect(
          () => invoker
              .sync(source: 'gdrive_remote:data', destination: 'C:/local/dest')
              .toList(),
          throwsA(
            isA<RcloneUnreachableException>().having(
              (RcloneUnreachableException e) => e.remote,
              'remote',
              'gdrive_remote:data',
            ),
          ),
        );
      },
    );

    test(
      'Sad Path 3 (§6): Error de comando o flags dispara RcloneProcessException',
      () async {
        final io.File script = createScript('syntax_error_script.dart', '''
import 'dart:io';

void main() {
  stderr.writeln('Fatal error: unknown flag: --nonexistent-flag');
  exit(2);
}
''');

        final RcloneInvoker invoker = RcloneInvoker(
          rcloneExecutable: io.Platform.resolvedExecutable,
          processStarter:
              (
                String exec,
                List<String> args, {
                Map<String, String>? environment,
                String? workingDirectory,
              }) {
                return io.Process.start(exec, <String>[script.path]);
              },
        );

        expect(
          () => invoker
              .sync(
                source: 'source',
                destination: 'dest',
                additionalFlags: <String>['--nonexistent-flag'],
              )
              .toList(),
          throwsA(
            isA<RcloneProcessException>().having(
              (RcloneProcessException e) => e.exitCode,
              'exitCode',
              2,
            ),
          ),
        );
      },
    );

    test(
      'Sad Path 4 (§6): Binario inexistente dispara RcloneUnreachableException',
      () async {
        final RcloneInvoker invoker = RcloneInvoker(
          rcloneExecutable: '/nonexistent/path/to/rclone_binary_never_exists',
        );

        expect(
          () =>
              invoker.sync(source: 'remote:path', destination: 'dest').toList(),
          throwsA(isA<RcloneUnreachableException>()),
        );
      },
    );
  });
}
