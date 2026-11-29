// 🎯 FleetAlertEvent — DTO Canónico de Alertas con Deduplicación y Formato Discord (§6, §39, §48)
// Fuente de verdad para notificaciones críticas, anti-flapping y bufferización offline.

import 'dart:convert';
import 'package:crypto/crypto.dart';

/// Severidad de la alerta operacional.
enum AlertSeverity {
  critical,
  warning,
  info;

  static AlertSeverity fromString(String val) {
    switch (val.toLowerCase().trim()) {
      case 'critical':
        return AlertSeverity.critical;
      case 'warning':
        return AlertSeverity.warning;
      case 'info':
        return AlertSeverity.info;
      default:
        return AlertSeverity.info;
    }
  }

  /// Color hexadecimal para embeds de Discord.
  int get discordColor {
    switch (this) {
      case AlertSeverity.critical:
        return 0xE02424; // Rojo
      case AlertSeverity.warning:
        return 0xFF8A00; // Ámbar
      case AlertSeverity.info:
        return 0x3F83F8; // Azul
    }
  }
}

/// Tipología de eventos de alerta de flota.
enum AlertEventType {
  daemonDown,
  circuitBreakerTripped,
  heartbeatLost,
  oomKilled,
  cronFailed,
  kernelDowngradeAttempt,
  custom;

  static AlertEventType fromString(String val) {
    switch (val.toLowerCase().trim()) {
      case 'daemon_down':
      case 'daemondown':
        return AlertEventType.daemonDown;
      case 'circuit_breaker_tripped':
      case 'circuitbreakertripped':
        return AlertEventType.circuitBreakerTripped;
      case 'heartbeat_lost':
      case 'heartbeatlost':
        return AlertEventType.heartbeatLost;
      case 'oom_killed':
      case 'oomkilled':
        return AlertEventType.oomKilled;
      case 'cron_failed':
      case 'cronfailed':
        return AlertEventType.cronFailed;
      case 'kernel_downgrade_attempt':
      case 'kerneldowngradeattempt':
        return AlertEventType.kernelDowngradeAttempt;
      default:
        return AlertEventType.custom;
    }
  }
}

/// Evento de alerta de flota con hash determinista de deduplicación anti-flapping.
class FleetAlertEvent {
  final String alertId;
  final String sourceNode;
  final String? processKey;
  final AlertSeverity severity;
  final AlertEventType eventType;
  final String title;
  final String message;
  final DateTime timestamp;
  final Map<String, dynamic> metadata;
  final String dedupHash;

  FleetAlertEvent({
    String? alertId,
    required this.sourceNode,
    this.processKey,
    required this.severity,
    required this.eventType,
    required this.title,
    required this.message,
    DateTime? timestamp,
    this.metadata = const <String, dynamic>{},
    String? dedupHash,
  }) : alertId = alertId ?? _generateAlertId(sourceNode),
       timestamp = timestamp ?? DateTime.now().toUtc(),
       dedupHash =
           dedupHash ??
           _computeDedupHash(sourceNode, processKey, eventType, title) {
    if (sourceNode.trim().isEmpty) {
      throw ArgumentError('El campo "sourceNode" no puede estar vacío.');
    }
    if (title.trim().isEmpty) {
      throw ArgumentError('El campo "title" no puede estar vacío.');
    }
    if (message.trim().isEmpty) {
      throw ArgumentError('El campo "message" no puede estar vacío.');
    }
  }

  static String _generateAlertId(String node) {
    final int now = DateTime.now().toUtc().millisecondsSinceEpoch;
    return 'ALT-$node-$now';
  }

  static String _computeDedupHash(
    String node,
    String? processKey,
    AlertEventType eventType,
    String title,
  ) {
    final String raw = '$node:${processKey ?? "none"}:${eventType.name}:$title';
    return sha256.convert(utf8.encode(raw)).toString();
  }

  factory FleetAlertEvent.fromJson(Map<String, dynamic> json) {
    final String? node = json['source_node'] as String?;
    final String? title = json['title'] as String?;
    final String? msg = json['message'] as String?;

    if (node == null || node.trim().isEmpty) {
      throw ArgumentError(
        'El campo "source_node" es obligatorio en FleetAlertEvent.',
      );
    }
    if (title == null || title.trim().isEmpty) {
      throw ArgumentError(
        'El campo "title" es obligatorio en FleetAlertEvent.',
      );
    }
    if (msg == null || msg.trim().isEmpty) {
      throw ArgumentError(
        'El campo "message" es obligatorio en FleetAlertEvent.',
      );
    }

    final AlertSeverity severity = json.containsKey('severity')
        ? AlertSeverity.fromString(json['severity'].toString())
        : AlertSeverity.info;

    final AlertEventType eventType = json.containsKey('event_type')
        ? AlertEventType.fromString(json['event_type'].toString())
        : AlertEventType.custom;

    DateTime? ts;
    if (json['timestamp'] != null) {
      ts = DateTime.tryParse(json['timestamp'].toString());
    }

    return FleetAlertEvent(
      alertId: json['alert_id'] as String?,
      sourceNode: node.trim(),
      processKey: json['process_key'] as String?,
      severity: severity,
      eventType: eventType,
      title: title.trim(),
      message: msg.trim(),
      timestamp: ts,
      metadata:
          (json['metadata'] as Map<String, dynamic>?) ?? <String, dynamic>{},
      dedupHash: json['dedup_hash'] as String?,
    );
  }

  Map<String, dynamic> toJson() => <String, dynamic>{
    'alert_id': alertId,
    'source_node': sourceNode,
    if (processKey != null) 'process_key': processKey,
    'severity': severity.name,
    'event_type': eventType.name,
    'title': title,
    'message': message,
    'timestamp': timestamp.toIso8601String(),
    'metadata': metadata,
    'dedup_hash': dedupHash,
  };

  /// Genera el payload de Embed compatible con la API de Discord Webhooks.
  Map<String, dynamic> toDiscordWebhookPayload({String? botUsername}) {
    final List<Map<String, dynamic>> fields = <Map<String, dynamic>>[
      <String, dynamic>{'name': 'Nodo', 'value': sourceNode, 'inline': true},
      <String, dynamic>{
        'name': 'Tipo de Evento',
        'value': eventType.name,
        'inline': true,
      },
    ];

    if (processKey != null && processKey!.trim().isNotEmpty) {
      fields.add(<String, dynamic>{
        'name': 'Proceso',
        'value': processKey,
        'inline': true,
      });
    }

    final Map<String, dynamic> embed = <String, dynamic>{
      'title': '[${severity.name.toUpperCase()}] $title',
      'description': message,
      'color': severity.discordColor,
      'fields': fields,
      'timestamp': timestamp.toIso8601String(),
      'footer': <String, dynamic>{
        'text': 'Automa Fleet Sentinel | Hash: ${dedupHash.substring(0, 8)}',
      },
    };

    return <String, dynamic>{
      if (botUsername != null) 'username': botUsername,
      'embeds': <Map<String, dynamic>>[embed],
    };
  }
}
