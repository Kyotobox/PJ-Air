// 🎯 DaemonManifest Tests — Validación de Contrato de Procesos y Estado Compuesto (§4, §6, §39, §48, §62)

import 'package:test/test.dart';
import 'package:axioma/src/models/daemon_manifest.dart';
import 'package:axioma/src/models/daemon_composite_state.dart';

void main() {
  group('TASK-N184-03: DaemonManifest & CompositeState Tests (§6, §48, §62)', () {
    test(
      'Happy Path: Parsea SatelliteDaemonManifest con 3 naturalezas de procesos',
      () {
        final Map<String, dynamic> manifestJson = <String, dynamic>{
          'satellite': 'echo',
          'version': 1,
          'processes': <Map<String, Object>>[
            <String, Object>{
              'id': 'baileys_whatsapp',
              'unique_key': 'whatsapp',
              'category': 'continuous',
              'entrypoint': 'node /opt/bots/whatsapp.js',
              'restart_policy': 'backoff_exponential',
              'cgroup': <String, Object>{
                'memory_max': '512M',
                'cpu_quota': 100,
              },
            },
            <String, Object>{
              'id': 'argos_ingest',
              'unique_key': 'daily_ingest',
              'category': 'periodic',
              'entrypoint': 'python3 /opt/argos/ingest.py',
              'timer': '0 3 * * *',
              'timer_persistent': true,
              'timer_randomized_delay_s': 300,
              'idempotent': true,
            },
            <String, Object>{
              'id': 'render_job',
              'unique_key': 'render_batch',
              'category': 'ephemeral',
              'entrypoint': 'dart bin/render.dart',
              'cgroup': <String, int>{
                'memory_max_bytes': 1024 * 1024 * 1024,
                'cpu_quota_percent': 200,
              },
            },
          ],
          'automa': <String, Object>{
            'heartbeat_s': 15,
            'endpoint': 'unix:///run/automa/daemon.sock',
          },
        };

        final SatelliteDaemonManifest manifest =
            SatelliteDaemonManifest.fromJson(manifestJson);

        expect(manifest.satellite, equals('echo'));
        expect(manifest.schemaVersion, equals(1));
        expect(manifest.processes.length, equals(3));
        expect(manifest.heartbeatIntervalSeconds, equals(15));
        expect(
          manifest.automaEndpoint,
          equals('unix:///run/automa/daemon.sock'),
        );

        final DaemonProcessSpec pContinuous = manifest.processes[0];
        expect(pContinuous.uniqueKey, equals('whatsapp'));
        expect(pContinuous.category, equals(DaemonCategory.continuous));
        expect(pContinuous.cgroup.memoryMaxBytes, equals(512 * 1024 * 1024));

        final DaemonProcessSpec pPeriodic = manifest.processes[1];
        expect(pPeriodic.category, equals(DaemonCategory.periodic));
        expect(pPeriodic.timerSpec, equals('0 3 * * *'));
        expect(pPeriodic.timerRandomizedDelaySeconds, equals(300));

        final DaemonProcessSpec pEphemeral = manifest.processes[2];
        expect(pEphemeral.category, equals(DaemonCategory.ephemeral));
        expect(pEphemeral.cgroup.cpuQuotaPercent, equals(200));
      },
    );

    test('Happy Path: DaemonCompositeState detecta salud óptima vs zombie', () {
      final DaemonCompositeState healthyState = const DaemonCompositeState(
        satellite: 'echo',
        uniqueKey: 'whatsapp',
        process: ProcessLiveness.alive,
        heartbeat: HeartbeatStatus.ok,
        businessHealth: BusinessHealth.ok,
        resource: ResourceHealth.normal,
        pid: 12345,
      );

      expect(healthyState.canonicalId, equals('echo:whatsapp'));
      expect(healthyState.isHealthy, isTrue);
      expect(healthyState.isZombie, isFalse);

      final DaemonCompositeState zombieState = const DaemonCompositeState(
        satellite: 'echo',
        uniqueKey: 'whatsapp',
        process: ProcessLiveness.alive,
        heartbeat: HeartbeatStatus.missing,
        businessHealth: BusinessHealth.error,
        resource: ResourceHealth.normal,
        pid: 12345,
      );

      expect(zombieState.isHealthy, isFalse);
      expect(zombieState.isZombie, isTrue);
    });

    test(
      'Sad Path: DaemonProcessSpec lanza FormatException si falta unique_key (§62)',
      () {
        final Map<String, dynamic> invalidJson = <String, dynamic>{
          'id': 'proc_1',
          // unique_key missing
          'category': 'continuous',
          'entrypoint': 'run.sh',
        };

        expect(
          () => DaemonProcessSpec.fromJson(invalidJson),
          throwsA(
            isA<FormatException>().having(
              (FormatException e) => e.message,
              'message',
              contains('unique_key'),
            ),
          ),
        );
      },
    );

    test(
      'Sad Path: SatelliteDaemonManifest lanza FormatException si falta satellite',
      () {
        final Map<String, dynamic> invalidJson = <String, dynamic>{
          'processes': <dynamic>[],
        };

        expect(
          () => SatelliteDaemonManifest.fromJson(invalidJson),
          throwsA(isA<FormatException>()),
        );
      },
    );

    test(
      'Sad Path: CgroupLimits lanza FormatException ante memoria negativa o cero',
      () {
        final Map<String, dynamic> invalidCgroup = <String, dynamic>{
          'memory_max_bytes': 0,
          'cpu_quota_percent': 100,
        };

        expect(
          () => CgroupLimits.fromJson(invalidCgroup),
          throwsA(isA<FormatException>()),
        );
      },
    );
  });
}
