/// credential_guard.dart — Guardián de Credenciales Rclone y Prevención de Exposición (§6, §39).
library;

import 'dart:io' as io;
import 'package:path/path.dart' as p;

import '../platform_guard.dart';
import 'sync_exceptions.dart';

/// Resultado de la validación física de credenciales de rclone.
class CredentialValidationResult {
  final bool isValid;
  final String configPath;
  final List<String> detectedRemotes;

  const CredentialValidationResult({
    required this.isValid,
    required this.configPath,
    required this.detectedRemotes,
  });

  Map<String, dynamic> toJson() => <String, dynamic>{
    'is_valid': isValid,
    'config_path': configPath,
    'detected_remotes': detectedRemotes,
  };

  @override
  String toString() =>
      'CredentialValidationResult(isValid: $isValid, configPath: $configPath, remotes: $detectedRemotes)';
}

/// Guardián de seguridad para credenciales de rclone.
///
/// Verifica la existencia y consistencia de `rclone.conf` en rutas estándar de Windows (%APPDATA%\rclone\rclone.conf)
/// y POSIX (~/.config/rclone/rclone.conf) garantizando que ningún token, clave o credencial sensible sea expuesta
/// en logs, excepciones o argumentos de línea de comandos (§6, §39).
class CredentialGuard {
  final PlatformGuard platformGuard;

  CredentialGuard({PlatformGuard? platformGuard})
    : platformGuard = platformGuard ?? PlatformGuard();

  /// Resuelve la ruta canónica del archivo rclone.conf según la plataforma y variables de entorno.
  String resolveConfigPath({
    String? explicitPath,
    Map<String, String>? environment,
  }) {
    if (explicitPath != null && explicitPath.trim().isNotEmpty) {
      return explicitPath;
    }

    final Map<String, String> env = environment ?? io.Platform.environment;

    if (platformGuard.isWindows) {
      final String? appData = env['APPDATA'];
      if (appData != null && appData.isNotEmpty) {
        return p.Context(
          style: p.Style.windows,
        ).join(appData, 'rclone', 'rclone.conf');
      }
      final String? userProfile = env['USERPROFILE'];
      if (userProfile != null && userProfile.isNotEmpty) {
        return p.Context(
          style: p.Style.windows,
        ).join(userProfile, 'AppData', 'Roaming', 'rclone', 'rclone.conf');
      }
      return r'C:\Users\Default\AppData\Roaming\rclone\rclone.conf';
    } else {
      final String? xdgConfig = env['XDG_CONFIG_HOME'];
      if (xdgConfig != null && xdgConfig.isNotEmpty) {
        return p.Context(
          style: p.Style.posix,
        ).join(xdgConfig, 'rclone', 'rclone.conf');
      }
      final String? home = env['HOME'];
      if (home != null && home.isNotEmpty) {
        return p.Context(
          style: p.Style.posix,
        ).join(home, '.config', 'rclone', 'rclone.conf');
      }
      return '/etc/rclone/rclone.conf';
    }
  }

  /// Verifica si el archivo de configuración existe físicamente en disco.
  bool exists({String? explicitPath, Map<String, String>? environment}) {
    final String path = resolveConfigPath(
      explicitPath: explicitPath,
      environment: environment,
    );
    return io.File(path).existsSync();
  }

  /// Extrae los nombres de secciones [remote] definidos en rclone.conf sin leer ni exponer valores de tokens.
  List<String> listConfiguredRemotes(String configPath) {
    final io.File file = io.File(configPath);
    if (!file.existsSync()) {
      return const <String>[];
    }

    final List<String> remotes = <String>[];
    final RegExp sectionHeaderRegex = RegExp(r'^\s*\[([^\]]+)\]\s*$');

    try {
      final List<String> lines = file.readAsLinesSync();
      for (final String line in lines) {
        final RegExpMatch? match = sectionHeaderRegex.firstMatch(line);
        if (match != null) {
          final String sectionName = match.group(1)!.trim();
          if (sectionName.isNotEmpty) {
            remotes.add(sectionName);
          }
        }
      }
    } catch (_) {
      // INTENTIONAL: Si falla la lectura por permisos, se retorna lista vacía para validación posterior
    }

    return remotes;
  }

  /// Valida físicamente las credenciales en disco.
  ///
  /// Lanza [RcloneCredentialsException] si:
  /// - El archivo rclone.conf no existe.
  /// - El archivo está vacío.
  /// - [expectedRemote] fue provisto pero no existe una sección correspondiente en el archivo.
  CredentialValidationResult validateCredentials({
    String? explicitPath,
    String? expectedRemote,
    Map<String, String>? environment,
  }) {
    final String resolvedPath = resolveConfigPath(
      explicitPath: explicitPath,
      environment: environment,
    );
    final io.File file = io.File(resolvedPath);

    if (!file.existsSync()) {
      throw RcloneCredentialsException(
        'El archivo de configuración de rclone no fue encontrado en la ruta esperada.',
        configPath: resolvedPath,
        details:
            'Asegúrese de ejecutar "rclone config" o ubicar rclone.conf en %APPDATA%\\rclone\\ o ~/.config/rclone/.',
      );
    }

    int fileLength = 0;
    try {
      fileLength = file.lengthSync();
    } catch (e) {
      throw RcloneCredentialsException(
        'No se pudo determinar el tamaño del archivo rclone.conf por permisos del sistema operativo.',
        configPath: resolvedPath,
        details: e.toString(),
      );
    }

    if (fileLength == 0) {
      throw RcloneCredentialsException(
        'El archivo rclone.conf existe pero se encuentra vacío (0 bytes).',
        configPath: resolvedPath,
      );
    }

    final List<String> remotes = listConfiguredRemotes(resolvedPath);

    if (expectedRemote != null && expectedRemote.trim().isNotEmpty) {
      final String normalized = expectedRemote.trim().replaceAll(':', '');
      final bool hasRemote = remotes.contains(normalized);

      if (!hasRemote) {
        throw RcloneCredentialsException(
          'El archivo rclone.conf no contiene la sección de configuración para el remoto [$normalized].',
          configPath: resolvedPath,
          details:
              'Remotos detectados: ${remotes.isEmpty ? "ninguno" : remotes.join(", ")}',
        );
      }
    }

    return CredentialValidationResult(
      isValid: true,
      configPath: resolvedPath,
      detectedRemotes: remotes,
    );
  }

  /// Sanitiza argumentos de línea de comandos (argv) para evitar la filtración accidental
  /// de tokens o contraseñas en logs o trazas de ejecución (§6).
  List<String> sanitizeArgv(List<String> argv) {
    final List<String> sanitized = <String>[];
    final RegExp sensitiveFlagRegex = RegExp(
      r'--(.*token|.*password|.*pass|.*secret|.*key)=(.*)',
      caseSensitive: false,
    );

    for (int i = 0; i < argv.length; i++) {
      final String arg = argv[i];
      final RegExpMatch? match = sensitiveFlagRegex.firstMatch(arg);
      if (match != null) {
        sanitized.add('--${match.group(1)}=[MASKED]');
      } else if ((arg == '--drive-token' ||
              arg == '--password' ||
              arg == '--pass' ||
              arg == '--obscure') &&
          i + 1 < argv.length) {
        sanitized.add(arg);
        sanitized.add('[MASKED]');
        i++;
      } else {
        sanitized.add(arg);
      }
    }

    return sanitized;
  }
}
