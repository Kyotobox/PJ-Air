// 🎯 KernelVersionGuard Tests — Verificación de Invariante Monótono (§4, §6, §39, §48, §58)

import 'dart:io';
import 'package:test/test.dart';
import 'package:axioma/src/governance/kernel_version_guard.dart';

void main() {
  group('TASK-N184-01: KernelVersionGuard Tests (§6, §48, §58)', () {
    test(
      'Happy Path: Compara correctamente versiones SemVer ascendentes e iguales',
      () {
        expect(KernelVersionGuard.compareSemver('5.7.0', '5.7.0'), equals(0));
        expect(KernelVersionGuard.compareSemver('5.7.1', '5.7.0'), equals(1));
        expect(KernelVersionGuard.compareSemver('5.8.0', '5.7.0'), equals(1));
        expect(KernelVersionGuard.compareSemver('6.0.0', '5.7.0'), equals(1));
        expect(KernelVersionGuard.compareSemver('5.5.2', '5.7.0'), equals(-1));
      },
    );

    test(
      'Happy Path: validateMonotonic permite upgrades y versiones equivalentes',
      () {
        expect(
          () => KernelVersionGuard.validateMonotonic(
            storedVersion: '5.7.0',
            candidateVersion: '5.7.0',
          ),
          returnsNormally,
        );
        expect(
          () => KernelVersionGuard.validateMonotonic(
            storedVersion: '5.7.0',
            candidateVersion: '5.7.1',
          ),
          returnsNormally,
        );
      },
    );

    test(
      'Happy Path: resolveSafeVersion preserva la versión mayor ante candidatos obsoletos',
      () {
        final String safe1 = KernelVersionGuard.resolveSafeVersion(
          storedVersion: '5.7.0',
          candidateVersion: '5.5.2',
        );
        expect(safe1, equals('5.7.0'));

        final String safe2 = KernelVersionGuard.resolveSafeVersion(
          storedVersion: '5.7.0',
          candidateVersion: '5.8.0',
        );
        expect(safe2, equals('5.8.0'));
      },
    );

    test(
      'Sad Path: validateMonotonic lanza KernelVersionDowngradeException ante downgrades',
      () {
        expect(
          () => KernelVersionGuard.validateMonotonic(
            storedVersion: '5.7.0',
            candidateVersion: '5.5.2',
          ),
          throwsA(
            isA<KernelVersionDowngradeException>().having(
              (KernelVersionDowngradeException e) => e.candidateVersion,
              'candidateVersion',
              '5.5.2',
            ),
          ),
        );
      },
    );

    test(
      'Sad Path: parseSemver lanza FormatException ante entradas corruptas o inválidas',
      () {
        expect(
          () => KernelVersionGuard.parseSemver('invalid_version'),
          throwsA(isA<FormatException>()),
        );
        expect(
          () => KernelVersionGuard.parseSemver('1.abc.0'),
          throwsA(isA<FormatException>()),
        );
      },
    );

    test(
      'Integración con archivo: protectBacklogFile preserva versión mayor en disco',
      () {
        final Directory tempDir = Directory.systemTemp.createTempSync(
          'kernel_guard_test_',
        );
        try {
          final File testBacklog = File('${tempDir.path}/backlog.json');
          testBacklog.writeAsStringSync('{"kernel_version": "5.7.0"}\n');

          // Intentar degradar a 5.5.2 no debe cambiar el archivo
          final bool changed = KernelVersionGuard.protectBacklogFile(
            testBacklog,
            candidateVersion: '5.5.2',
          );
          expect(changed, isFalse);
          expect(testBacklog.readAsStringSync(), contains('"5.7.0"'));

          // Upgrade legítimo a 5.8.0 debe mutar
          final bool upgraded = KernelVersionGuard.protectBacklogFile(
            testBacklog,
            candidateVersion: '5.8.0',
          );
          expect(upgraded, isTrue);
          expect(testBacklog.readAsStringSync(), contains('"5.8.0"'));
        } finally {
          tempDir.deleteSync(recursive: true);
        }
      },
    );
  });
}
