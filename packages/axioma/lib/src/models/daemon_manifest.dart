// 🎯 DaemonManifest — Contrato Canónico Pure Dart de Especificación de Procesos (§6, §39, §48, §62)
// Fuente de Verdad para las 3 naturalezas de cargas de trabajo: continuas, periódicas y efímeras.

import 'dart:convert';

/// Categorías de cargas de trabajo de la flota.
enum DaemonCategory {
  continuous,
  periodic,
  ephemeral;

  static DaemonCategory fromString(String val) {
    switch (val.toLowerCase().trim()) {
      case 'continuous':
        return DaemonCategory.continuous;
      case 'periodic':
        return DaemonCategory.periodic;
      case 'ephemeral':
        return DaemonCategory.ephemeral;
      default:
        throw FormatException('DaemonCategory inválida: "$val"');
    }
  }
}

/// Políticas de reinicio supervisadas.
enum RestartPolicy {
  always,
  onFailure,
  backoffExponential,
  never;

  static RestartPolicy fromString(String val) {
    switch (val.toLowerCase().trim()) {
      case 'always':
        return RestartPolicy.always;
      case 'on_failure':
      case 'onfailure':
        return RestartPolicy.onFailure;
      case 'backoff_exponential':
      case 'backoffexponential':
        return RestartPolicy.backoffExponential;
      case 'never':
        return RestartPolicy.never;
      default:
        return RestartPolicy.backoffExponential;
    }
  }
}

/// Límites de aislamiento cgroups v2.
class CgroupLimits {
  final int memoryMaxBytes;
  final int cpuQuotaPercent;

  const CgroupLimits({
    required this.memoryMaxBytes,
    required this.cpuQuotaPercent,
  });

  factory CgroupLimits.fromJson(Map<String, dynamic> json) {
    final dynamic memRaw = json['memory_max_bytes'] ?? json['memory_max'];
    int mem = 512 * 1024 * 1024; // 512MB default
    if (memRaw is int) {
      mem = memRaw;
    } else if (memRaw is String) {
      mem = _parseMemoryString(memRaw);
    }

    final dynamic cpuRaw = json['cpu_quota_percent'] ?? json['cpu_quota'];
    int cpu = 100;
    if (cpuRaw is int) {
      cpu = cpuRaw;
    } else if (cpuRaw is num) {
      cpu = cpuRaw.toInt();
    }

    if (mem <= 0) {
      throw FormatException('Límite de memoria inválido en cgroups: $mem');
    }
    if (cpu <= 0) {
      throw FormatException('Límite de CPU inválido en cgroups: $cpu');
    }

    return CgroupLimits(memoryMaxBytes: mem, cpuQuotaPercent: cpu);
  }

  static int _parseMemoryString(String val) {
    final String clean = val.toUpperCase().trim();
    if (clean.endsWith('G') || clean.endsWith('GB')) {
      final double num = double.parse(clean.replaceAll(RegExp(r'[^\d.]'), ''));
      return (num * 1024 * 1024 * 1024).toInt();
    } else if (clean.endsWith('M') || clean.endsWith('MB')) {
      final double num = double.parse(clean.replaceAll(RegExp(r'[^\d.]'), ''));
      return (num * 1024 * 1024).toInt();
    } else if (clean.endsWith('K') || clean.endsWith('KB')) {
      final double num = double.parse(clean.replaceAll(RegExp(r'[^\d.]'), ''));
      return (num * 1024).toInt();
    }
    return int.parse(clean);
  }

  Map<String, dynamic> toJson() => <String, dynamic>{
    'memory_max_bytes': memoryMaxBytes,
    'cpu_quota_percent': cpuQuotaPercent,
  };
}

/// Especificación atómica de un proceso daemon/cron/task.
class DaemonProcessSpec {
  final String id;
  final String uniqueKey;
  final DaemonCategory category;
  final String entrypoint;
  final RestartPolicy restartPolicy;
  final CgroupLimits cgroup;
  final String? timerSpec;
  final bool timerPersistent;
  final int timerRandomizedDelaySeconds;
  final bool idempotent;
  final int? timeoutSeconds;
  final Map<String, dynamic> metadata;

  const DaemonProcessSpec({
    required this.id,
    required this.uniqueKey,
    required this.category,
    required this.entrypoint,
    this.restartPolicy = RestartPolicy.backoffExponential,
    required this.cgroup,
    this.timerSpec,
    this.timerPersistent = true,
    this.timerRandomizedDelaySeconds = 0,
    this.idempotent = true,
    this.timeoutSeconds,
    this.metadata = const <String, dynamic>{},
  });

  factory DaemonProcessSpec.fromJson(Map<String, dynamic> json) {
    final String? id = json['id'] as String?;
    final String? uniqueKey = json['unique_key'] as String?;
    final String? categoryStr = json['category'] as String?;
    final String? entrypoint = json['entrypoint'] as String?;

    if (id == null || id.trim().isEmpty) {
      throw const FormatException(
        'El campo "id" es obligatorio en DaemonProcessSpec.',
      );
    }
    if (uniqueKey == null || uniqueKey.trim().isEmpty) {
      throw const FormatException(
        'El campo "unique_key" es obligatorio en DaemonProcessSpec (§62).',
      );
    }
    if (categoryStr == null || categoryStr.trim().isEmpty) {
      throw const FormatException(
        'El campo "category" es obligatorio en DaemonProcessSpec.',
      );
    }
    if (entrypoint == null || entrypoint.trim().isEmpty) {
      throw const FormatException(
        'El campo "entrypoint" es obligatorio en DaemonProcessSpec.',
      );
    }

    final DaemonCategory category = DaemonCategory.fromString(categoryStr);
    final RestartPolicy restartPolicy = json.containsKey('restart_policy')
        ? RestartPolicy.fromString(json['restart_policy'].toString())
        : RestartPolicy.backoffExponential;

    final dynamic cgroupRaw = json['cgroup'];
    final CgroupLimits cgroup = (cgroupRaw is Map<String, dynamic>)
        ? CgroupLimits.fromJson(cgroupRaw)
        : const CgroupLimits(
            memoryMaxBytes: 512 * 1024 * 1024,
            cpuQuotaPercent: 100,
          );

    return DaemonProcessSpec(
      id: id.trim(),
      uniqueKey: uniqueKey.trim(),
      category: category,
      entrypoint: entrypoint.trim(),
      restartPolicy: restartPolicy,
      cgroup: cgroup,
      timerSpec: json['timer'] as String? ?? json['timer_spec'] as String?,
      timerPersistent: json['timer_persistent'] as bool? ?? true,
      timerRandomizedDelaySeconds:
          (json['timer_randomized_delay_s'] as num?)?.toInt() ?? 0,
      idempotent: json['idempotent'] as bool? ?? true,
      timeoutSeconds: (json['timeout_s'] as num?)?.toInt(),
      metadata:
          (json['metadata'] as Map<String, dynamic>?) ?? <String, dynamic>{},
    );
  }

  Map<String, dynamic> toJson() => <String, dynamic>{
    'id': id,
    'unique_key': uniqueKey,
    'category': category.name,
    'entrypoint': entrypoint,
    'restart_policy': restartPolicy.name,
    'cgroup': cgroup.toJson(),
    if (timerSpec != null) 'timer_spec': timerSpec,
    'timer_persistent': timerPersistent,
    'timer_randomized_delay_s': timerRandomizedDelaySeconds,
    'idempotent': idempotent,
    if (timeoutSeconds != null) 'timeout_s': timeoutSeconds,
    'metadata': metadata,
  };
}

/// Manifiesto completo de daemons de un satélite (`daemon_manifest.json`).
class SatelliteDaemonManifest {
  final String satellite;
  final int schemaVersion;
  final List<DaemonProcessSpec> processes;
  final int heartbeatIntervalSeconds;
  final String? automaEndpoint;

  const SatelliteDaemonManifest({
    required this.satellite,
    this.schemaVersion = 1,
    required this.processes,
    this.heartbeatIntervalSeconds = 15,
    this.automaEndpoint,
  });

  factory SatelliteDaemonManifest.fromJson(Map<String, dynamic> json) {
    final String? satellite = json['satellite'] as String?;
    if (satellite == null || satellite.trim().isEmpty) {
      throw const FormatException(
        'El campo "satellite" es obligatorio en SatelliteDaemonManifest.',
      );
    }

    final dynamic rawProc = json['processes'];
    if (rawProc is! List) {
      throw const FormatException(
        'El campo "processes" debe ser una lista en SatelliteDaemonManifest.',
      );
    }

    final List<DaemonProcessSpec> processes = <DaemonProcessSpec>[];
    for (final dynamic item in rawProc) {
      if (item is Map<String, dynamic>) {
        processes.add(DaemonProcessSpec.fromJson(item));
      }
    }

    return SatelliteDaemonManifest(
      satellite: satellite.trim(),
      schemaVersion: (json['version'] as num?)?.toInt() ?? 1,
      processes: processes,
      heartbeatIntervalSeconds:
          (json['automa']?['heartbeat_s'] as num?)?.toInt() ??
          (json['heartbeat_interval_s'] as num?)?.toInt() ??
          15,
      automaEndpoint:
          (json['automa']?['endpoint'] as String?) ??
          (json['automa_endpoint'] as String?),
    );
  }

  String toJsonString() => const JsonEncoder.withIndent('  ').convert(toJson());

  Map<String, dynamic> toJson() => <String, dynamic>{
    'satellite': satellite,
    'version': schemaVersion,
    'processes': processes.map((DaemonProcessSpec p) => p.toJson()).toList(),
    'automa': <String, dynamic>{
      'heartbeat_s': heartbeatIntervalSeconds,
      if (automaEndpoint != null) 'endpoint': automaEndpoint,
    },
  };
}
