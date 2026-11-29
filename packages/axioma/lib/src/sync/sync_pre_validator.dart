/// sync_pre_validator.dart — Validador Previo de Espacio en Disco y Conectividad Remota (§4, §6, §12.b, §39).
library;

import 'dart:async';
import 'dart:convert';
import 'dart:io' as io;

import '../platform_guard.dart';
import 'credential_guard.dart';
import 'rclone_invoker.dart';
import 'sync_exceptions.dart';

/// Tipo de función para resolución de espacio libre en disco en bytes (§4).
typedef DiskSpaceResolver = Future<int> Function(String directoryPath);

/// Tipo de función para comprobación de accesibilidad remota (§4).
typedef RemoteAccessibilityChecker =
    Future<bool> Function(String remote, {String? configPath});

/// Resultado consolidado de la validación previa de sincronización.
class PreValidationResult {
  final bool isValid;
  final int availableBytes;
  final int requiredBytes;
  final int rawSnapshotBytes;
  final String targetDirectory;
  final String remote;
  final String configPath;

  const PreValidationResult({
    required this.isValid,
    required this.availableBytes,
    required this.requiredBytes,
    required this.rawSnapshotBytes,
    required this.targetDirectory,
    required this.remote,
    required this.configPath,
  });

  Map<String, dynamic> toJson() => <String, dynamic>{
    'is_valid': isValid,
    'available_bytes': availableBytes,
    'required_bytes': requiredBytes,
    'raw_snapshot_bytes': rawSnapshotBytes,
    'target_directory': targetDirectory,
    'remote': remote,
    'config_path': configPath,
  };

  @override
  String toString() =>
      'PreValidationResult(isValid: $isValid, available: $availableBytes B, required: $requiredBytes B, dir: $targetDirectory, remote: $remote)';
}

/// Validador previo para sincronización bajo demanda.
///
/// Evalúa antes de iniciar cualquier descarga:
/// 1. Integridad de credenciales locales en rclone.conf (vía [CredentialGuard]).
/// 2. Espacio disponible en el volumen de destino >= 1.5x el tamaño del snapshot remoto.
/// 3. Accesibilidad y latencia hacia el remoto configurado (ej. `gdrive_origen:`).
class SyncPreValidator {
  final CredentialGuard credentialGuard;
  final RcloneInvoker rcloneInvoker;
  final PlatformGuard platformGuard;
  final DiskSpaceResolver? diskSpaceResolver;
  final RemoteAccessibilityChecker? remoteAccessibilityChecker;

  /// Multiplicador de seguridad de espacio en disco (1.5x requerido por §4, §6).
  static const double diskSafetyFactor = 1.5;

  SyncPreValidator({
    CredentialGuard? credentialGuard,
    RcloneInvoker? rcloneInvoker,
    PlatformGuard? platformGuard,
    this.diskSpaceResolver,
    this.remoteAccessibilityChecker,
  }) : credentialGuard = credentialGuard ?? CredentialGuard(),
       rcloneInvoker = rcloneInvoker ?? RcloneInvoker(),
       platformGuard = platformGuard ?? PlatformGuard();

  /// Obtiene el espacio disponible en bytes en la ruta o volumen especificado.
  Future<int> getAvailableDiskSpace(String directoryPath) async {
    if (diskSpaceResolver != null) {
      return await diskSpaceResolver!(directoryPath);
    }

    final io.Directory dir = io.Directory(directoryPath);
    if (!dir.existsSync()) {
      try {
        dir.createSync(recursive: true);
      } catch (e) {
        throw InsufficientDiskSpaceException(
          'No se pudo crear o acceder al directorio destino para verificar espacio.',
          availableBytes: 0,
          requiredBytes: 0,
          details: 'Directorio: $directoryPath, error: $e',
        );
      }
    }

    if (platformGuard.isWindows) {
      return await _getWindowsDiskSpace(directoryPath);
    } else {
      return await _getPosixDiskSpace(directoryPath);
    }
  }

  Future<int> _getPosixDiskSpace(String directoryPath) async {
    try {
      final io.ProcessResult result = await io.Process.run('df', <String>[
        '-B1',
        directoryPath,
      ]);
      if (result.exitCode != 0) {
        throw Exception(
          'df falló con código ${result.exitCode}: ${result.stderr}',
        );
      }
      final List<String> lines = const LineSplitter().convert(
        result.stdout.toString().trim(),
      );
      if (lines.length < 2) {
        throw Exception('df retornó salida inesperada');
      }
      // La segunda línea contiene: Filesystem 1B-blocks Used Available Use% Mounted
      final List<String> tokens = lines[1].trim().split(RegExp(r'\s+'));
      if (tokens.length >= 4) {
        final int? available = int.tryParse(tokens[3]);
        if (available != null) {
          return available;
        }
      }
      throw Exception('No se pudo parsear la columna Available de df');
    } catch (e) {
      throw InsufficientDiskSpaceException(
        'Fallo al consultar el espacio libre en disco en entorno POSIX.',
        availableBytes: 0,
        requiredBytes: 0,
        details: e.toString(),
      );
    }
  }

  Future<int> _getWindowsDiskSpace(String directoryPath) async {
    try {
      // Intento primario con PowerShell para obtener Free bytes del drive
      final io.ProcessResult result =
          await io.Process.run('powershell', <String>[
            '-NoProfile',
            '-NonInteractive',
            '-Command',
            "(Get-Item -LiteralPath '$directoryPath').PSDrive.Free",
          ]);
      if (result.exitCode == 0) {
        final String output = result.stdout.toString().trim();
        final int? freeBytes = int.tryParse(output);
        if (freeBytes != null) {
          return freeBytes;
        }
      }

      // Fallback con fsutil o wmic
      final io.ProcessResult wmicResult = await io.Process.run('wmic', <String>[
        'logicaldisk',
        'get',
        'FreeSpace',
      ]);
      if (wmicResult.exitCode == 0) {
        final List<String> lines = const LineSplitter().convert(
          wmicResult.stdout.toString().trim(),
        );
        for (final String line in lines) {
          final int? val = int.tryParse(line.trim());
          if (val != null && val > 0) {
            return val;
          }
        }
      }

      throw Exception(
        'Ningún método nativo de Windows pudo resolver el espacio disponible',
      );
    } catch (e) {
      throw InsufficientDiskSpaceException(
        'Fallo al consultar el espacio libre en disco en Windows.',
        availableBytes: 0,
        requiredBytes: 0,
        details: e.toString(),
      );
    }
  }

  /// Verifica si el remoto especificado es alcanzable.
  Future<bool> checkRemoteAccessibility(
    String remote, {
    String? configPath,
    Duration timeout = const Duration(seconds: 15),
  }) async {
    if (remoteAccessibilityChecker != null) {
      return await remoteAccessibilityChecker!(remote, configPath: configPath);
    }

    final String normalizedRemote = remote.endsWith(':') ? remote : '$remote:';
    final List<String> args = <String>[
      'lsd',
      normalizedRemote,
      '--max-depth',
      '1',
      '--contimeout',
      '${timeout.inSeconds}s',
    ];
    if (configPath != null && configPath.isNotEmpty) {
      args.addAll(<String>['--config', configPath]);
    }

    try {
      final io.Process process = await rcloneInvoker.processStarter(
        rcloneInvoker.rcloneExecutable,
        args,
      );

      final Completer<int> exitCompleter = Completer<int>();
      unawaited(
        process.exitCode.then((int code) {
          if (!exitCompleter.isCompleted) exitCompleter.complete(code);
        }),
      );

      final int code = await exitCompleter.future.timeout(
        timeout,
        onTimeout: () {
          try {
            process.kill();
          } catch (_) {}
          throw RcloneTimeoutException(
            'Tiempo de espera agotado al verificar accesibilidad al remoto $normalizedRemote.',
            timeout: timeout,
            pid: process.pid,
          );
        },
      );

      if (code != 0) {
        final String stderr = await process.stderr
            .transform(utf8.decoder)
            .join();
        throw RcloneUnreachableException(
          'El remoto "$normalizedRemote" no está accesible o falló la autenticación.',
          remote: normalizedRemote,
          exitCode: code,
          details: stderr,
        );
      }

      return true;
    } on SyncException {
      rethrow;
    } catch (e) {
      throw RcloneUnreachableException(
        'No se pudo conectar con el remoto "$normalizedRemote".',
        remote: normalizedRemote,
        details: e.toString(),
      );
    }
  }

  /// Ejecuta la suite de validación previa completa:
  /// 1. Credenciales en rclone.conf
  /// 2. Espacio libre >= 1.5x tamaño del snapshot
  /// 3. Accesibilidad remota (opcional mediante [checkRemote])
  Future<PreValidationResult> validate({
    required String targetDirectory,
    required int remoteSnapshotSizeBytes,
    String remote = 'gdrive_origen:',
    String? explicitConfigPath,
    Map<String, String>? environment,
    bool checkRemote = false,
  }) async {
    // 1. Validar Credenciales
    final CredentialValidationResult credResult = credentialGuard
        .validateCredentials(
          explicitPath: explicitConfigPath,
          expectedRemote: remote,
          environment: environment,
        );

    // 2. Validar Espacio en Disco >= 1.5x
    final int requiredBytes = (remoteSnapshotSizeBytes * diskSafetyFactor)
        .ceil();
    final int availableBytes = await getAvailableDiskSpace(targetDirectory);

    if (availableBytes < requiredBytes) {
      throw InsufficientDiskSpaceException(
        'Espacio insuficiente en disco para alojar y procesar el snapshot (requiere 1.5x).',
        availableBytes: availableBytes,
        requiredBytes: requiredBytes,
        details:
            'Espacio disponible: ${(availableBytes / (1024 * 1024)).toStringAsFixed(2)} MiB, '
            'requerido: ${(requiredBytes / (1024 * 1024)).toStringAsFixed(2)} MiB '
            '(snapshot: ${(remoteSnapshotSizeBytes / (1024 * 1024)).toStringAsFixed(2)} MiB x 1.5).',
      );
    }

    // 3. Validar Accesibilidad Remota si fue solicitada
    if (checkRemote) {
      await checkRemoteAccessibility(remote, configPath: credResult.configPath);
    }

    return PreValidationResult(
      isValid: true,
      availableBytes: availableBytes,
      requiredBytes: requiredBytes,
      rawSnapshotBytes: remoteSnapshotSizeBytes,
      targetDirectory: targetDirectory,
      remote: remote,
      configPath: credResult.configPath,
    );
  }
}
