// 🎯 FleetAlertEvent Tests — DTO de Alertas y Formato Discord (§4, §6, §39, §48)

import 'package:test/test.dart';
import 'package:axioma/src/models/fleet_alert_event.dart';

void main() {
  group('TASK-N184-04: FleetAlertEvent Tests (§6, §39, §48)', () {
    test(
      'Happy Path: Crea FleetAlertEvent, calcula dedupHash y formatea Discord Embed',
      () {
        final FleetAlertEvent event = FleetAlertEvent(
          sourceNode: 'echo',
          processKey: 'whatsapp',
          severity: AlertSeverity.critical,
          eventType: AlertEventType.daemonDown,
          title: 'Daemon Caído',
          message: 'El bot de Baileys crasheó con exit code 1',
        );

        expect(event.sourceNode, equals('echo'));
        expect(event.processKey, equals('whatsapp'));
        expect(event.severity, equals(AlertSeverity.critical));
        expect(event.eventType, equals(AlertEventType.daemonDown));
        expect(event.dedupHash, isNotEmpty);

        // Formato Discord Webhook
        final Map<String, dynamic> discordPayload = event
            .toDiscordWebhookPayload(botUsername: 'FleetBot');
        expect(discordPayload['username'], equals('FleetBot'));
        expect(discordPayload['embeds'], isList);

        final Map<String, dynamic> embed =
            (discordPayload['embeds'] as List)[0] as Map<String, dynamic>;
        expect(embed['title'], equals('[CRITICAL] Daemon Caído'));
        expect(embed['color'], equals(AlertSeverity.critical.discordColor));
        expect(
          embed['description'],
          equals('El bot de Baileys crasheó con exit code 1'),
        );

        final List<dynamic> fields = embed['fields'] as List;
        expect(fields.length, equals(3));
        expect(fields[0]['value'], equals('echo'));
        expect(fields[2]['value'], equals('whatsapp'));
      },
    );

    test(
      'Happy Path: Deduplicación determinista genera el mismo hash para el mismo evento',
      () {
        final FleetAlertEvent event1 = FleetAlertEvent(
          sourceNode: 'ARGOS',
          processKey: 'ingest_cron',
          severity: AlertSeverity.warning,
          eventType: AlertEventType.cronFailed,
          title: 'Cron Desfasado',
          message: 'Timeout al conectar con la fuente OSINT',
        );

        final FleetAlertEvent event2 = FleetAlertEvent(
          sourceNode: 'ARGOS',
          processKey: 'ingest_cron',
          severity: AlertSeverity.warning,
          eventType: AlertEventType.cronFailed,
          title: 'Cron Desfasado',
          message: 'Cualquier otro mensaje de contexto',
        );

        expect(event1.dedupHash, equals(event2.dedupHash));
      },
    );

    test('Sad Path: lanza ArgumentError si sourceNode está vacío', () {
      expect(
        () => FleetAlertEvent(
          sourceNode: '  ',
          severity: AlertSeverity.info,
          eventType: AlertEventType.custom,
          title: 'Título',
          message: 'Mensaje',
        ),
        throwsA(isA<ArgumentError>()),
      );
    });

    test('Sad Path: lanza ArgumentError si title está vacío', () {
      expect(
        () => FleetAlertEvent(
          sourceNode: 'studio',
          severity: AlertSeverity.info,
          eventType: AlertEventType.custom,
          title: '',
          message: 'Mensaje',
        ),
        throwsA(isA<ArgumentError>()),
      );
    });

    test('Sad Path: lanza ArgumentError si message está vacío', () {
      expect(
        () => FleetAlertEvent(
          sourceNode: 'studio',
          severity: AlertSeverity.info,
          eventType: AlertEventType.custom,
          title: 'Título',
          message: '   ',
        ),
        throwsA(isA<ArgumentError>()),
      );
    });
  });
}
