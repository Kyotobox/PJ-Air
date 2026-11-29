// 🎯 DaemonCompositeState — Modelo de Estado Compuesto Cuádruple (§6, §39, §48, §62)
// Erradica la trampa del proceso Zombie modelando: proceso, heartbeat, salud de negocio y recursos.

/// Vitalidad del proceso en el sistema operativo.
enum ProcessLiveness {
  alive,
  dead,
  zombie,
  stopped;

  static ProcessLiveness fromString(String val) {
    switch (val.toLowerCase().trim()) {
      case 'alive':
        return ProcessLiveness.alive;
      case 'dead':
        return ProcessLiveness.dead;
      case 'zombie':
        return ProcessLiveness.zombie;
      case 'stopped':
        return ProcessLiveness.stopped;
      default:
        return ProcessLiveness.dead;
    }
  }
}

/// Estado del latido (heartbeat) de telemetría.
enum HeartbeatStatus {
  ok,
  stale,
  missing;

  static HeartbeatStatus fromString(String val) {
    switch (val.toLowerCase().trim()) {
      case 'ok':
        return HeartbeatStatus.ok;
      case 'stale':
        return HeartbeatStatus.stale;
      case 'missing':
        return HeartbeatStatus.missing;
      default:
        return HeartbeatStatus.missing;
    }
  }
}

/// Salud funcional y de negocio del servicio (ej. sesión WhatsApp activa vs caída).
enum BusinessHealth {
  ok,
  degraded,
  error;

  static BusinessHealth fromString(String val) {
    switch (val.toLowerCase().trim()) {
      case 'ok':
        return BusinessHealth.ok;
      case 'degraded':
        return BusinessHealth.degraded;
      case 'error':
        return BusinessHealth.error;
      default:
        return BusinessHealth.error;
    }
  }
}

/// Salud de consumo de recursos y cgroups.
enum ResourceHealth {
  normal,
  warning,
  critical,
  oomKilled;

  static ResourceHealth fromString(String val) {
    switch (val.toLowerCase().trim()) {
      case 'normal':
        return ResourceHealth.normal;
      case 'warning':
        return ResourceHealth.warning;
      case 'critical':
        return ResourceHealth.critical;
      case 'oom_killed':
      case 'oomkilled':
        return ResourceHealth.oomKilled;
      default:
        return ResourceHealth.normal;
    }
  }
}

/// Estado compuesto integral de un daemon o proceso persistente.
class DaemonCompositeState {
  final String satellite;
  final String uniqueKey;
  final ProcessLiveness process;
  final HeartbeatStatus heartbeat;
  final BusinessHealth businessHealth;
  final ResourceHealth resource;
  final int? pid;
  final int restartCount;
  final DateTime? lastHeartbeatAt;
  final int memoryUsedBytes;
  final double cpuPercent;
  final String? lastError;

  const DaemonCompositeState({
    required this.satellite,
    required this.uniqueKey,
    required this.process,
    required this.heartbeat,
    required this.businessHealth,
    required this.resource,
    this.pid,
    this.restartCount = 0,
    this.lastHeartbeatAt,
    this.memoryUsedBytes = 0,
    this.cpuPercent = 0.0,
    this.lastError,
  });

  /// Identificador canónico único en la flota (§62).
  String get canonicalId => '$satellite:$uniqueKey';

  /// Determina si el proceso se encuentra en plena operatividad.
  bool get isHealthy =>
      process == ProcessLiveness.alive &&
      heartbeat == HeartbeatStatus.ok &&
      businessHealth == BusinessHealth.ok &&
      resource != ResourceHealth.critical &&
      resource != ResourceHealth.oomKilled;

  /// Detecta si el proceso es un Zombie (proceso vivo en OS pero muerto funcionalmente o sin latido).
  bool get isZombie =>
      process == ProcessLiveness.zombie ||
      (process == ProcessLiveness.alive &&
          (heartbeat == HeartbeatStatus.missing ||
              businessHealth == BusinessHealth.error));

  factory DaemonCompositeState.fromJson(Map<String, dynamic> json) {
    final String? sat = json['satellite'] as String?;
    final String? key = json['unique_key'] as String? ?? json['id'] as String?;

    if (sat == null || sat.trim().isEmpty) {
      throw const FormatException(
        'El campo "satellite" es obligatorio en DaemonCompositeState.',
      );
    }
    if (key == null || key.trim().isEmpty) {
      throw const FormatException(
        'El campo "unique_key" es obligatorio en DaemonCompositeState.',
      );
    }

    final ProcessLiveness proc = json.containsKey('process')
        ? ProcessLiveness.fromString(json['process'].toString())
        : ProcessLiveness.dead;

    final HeartbeatStatus hb = json.containsKey('heartbeat')
        ? HeartbeatStatus.fromString(json['heartbeat'].toString())
        : HeartbeatStatus.missing;

    final BusinessHealth bh = json.containsKey('business_health')
        ? BusinessHealth.fromString(json['business_health'].toString())
        : BusinessHealth.ok;

    final ResourceHealth rh = json.containsKey('resource')
        ? ResourceHealth.fromString(json['resource'].toString())
        : ResourceHealth.normal;

    DateTime? lastHb;
    if (json['last_heartbeat_at'] != null) {
      lastHb = DateTime.tryParse(json['last_heartbeat_at'].toString());
    }

    return DaemonCompositeState(
      satellite: sat.trim(),
      uniqueKey: key.trim(),
      process: proc,
      heartbeat: hb,
      businessHealth: bh,
      resource: rh,
      pid: (json['pid'] as num?)?.toInt(),
      restartCount: (json['restart_count'] as num?)?.toInt() ?? 0,
      lastHeartbeatAt: lastHb,
      memoryUsedBytes: (json['memory_used_bytes'] as num?)?.toInt() ?? 0,
      cpuPercent: (json['cpu_percent'] as num?)?.toDouble() ?? 0.0,
      lastError: json['last_error'] as String?,
    );
  }

  Map<String, dynamic> toJson() => <String, dynamic>{
    'satellite': satellite,
    'unique_key': uniqueKey,
    'canonical_id': canonicalId,
    'process': process.name,
    'heartbeat': heartbeat.name,
    'business_health': businessHealth.name,
    'resource': resource.name,
    if (pid != null) 'pid': pid,
    'restart_count': restartCount,
    if (lastHeartbeatAt != null)
      'last_heartbeat_at': lastHeartbeatAt!.toIso8601String(),
    'memory_used_bytes': memoryUsedBytes,
    'cpu_percent': cpuPercent,
    'is_healthy': isHealthy,
    'is_zombie': isZombie,
    if (lastError != null) 'last_error': lastError,
  };
}
