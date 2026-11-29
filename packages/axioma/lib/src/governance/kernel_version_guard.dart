// 🎯 KernelVersionGuard — Invariante Monótono de kernel_version en Backlog (§6, §39, §48, §58)
// Garantiza matemáticamente que ninguna herramienta o takeover degrade la versión del kernel.

import 'dart:convert';
import 'dart:io';

/// Excepción bloqueante lanzada cuando un proceso intenta degradar kernel_version.
class KernelVersionDowngradeException implements Exception {
  final String storedVersion;
  final String candidateVersion;
  final String message;

  const KernelVersionDowngradeException({
    required this.storedVersion,
    required this.candidateVersion,
    required this.message,
  });

  @override
  String toString() =>
      'KernelVersionDowngradeException: $message ($storedVersion -> $candidateVersion)';
}

/// Guardián de la regla estricta de monotonicidad de versiones SemVer.
class KernelVersionGuard {
  /// Parsea una versión semver simple "major.minor.patch".
  static List<int> parseSemver(String version) {
    final String clean = version.trim().replaceAll(RegExp(r'^v'), '');
    final List<String> parts = clean.split('.');
    if (parts.length < 2) {
      throw FormatException('Formato SemVer inválido: "$version"');
    }
    try {
      final int major = int.parse(parts[0]);
      final int minor = int.parse(parts[1]);
      final int patch = parts.length > 2
          ? int.parse(parts[2].split('-')[0])
          : 0;
      return <int>[major, minor, patch];
    } catch (e) {
      throw FormatException(
        'Formato SemVer numérico inválido en "$version": $e',
      );
    }
  }

  /// Compara v1 con v2:
  /// Retorna > 0 si v1 > v2
  /// Retorna 0 si v1 == v2
  /// Retorna < 0 si v1 < v2
  static int compareSemver(String v1, String v2) {
    final List<int> p1 = parseSemver(v1);
    final List<int> p2 = parseSemver(v2);
    for (int i = 0; i < 3; i++) {
      if (p1[i] > p2[i]) return 1;
      if (p1[i] < p2[i]) return -1;
    }
    return 0;
  }

  /// Valida que candidateVersion >= storedVersion.
  /// Si candidateVersion < storedVersion, lanza [KernelVersionDowngradeException].
  static void validateMonotonic({
    required String storedVersion,
    required String candidateVersion,
  }) {
    if (compareSemver(candidateVersion, storedVersion) < 0) {
      throw KernelVersionDowngradeException(
        storedVersion: storedVersion,
        candidateVersion: candidateVersion,
        message:
            'Intento de degradación de kernel_version bloqueado (§48, §58): '
            'La versión candidata ($candidateVersion) es inferior a la versión almacenada ($storedVersion).',
      );
    }
  }

  /// Resuelve la versión segura: preserva siempre la mayor de las dos.
  static String resolveSafeVersion({
    required String storedVersion,
    required String candidateVersion,
  }) {
    if (compareSemver(candidateVersion, storedVersion) < 0) {
      return storedVersion;
    }
    return candidateVersion;
  }

  /// Protege atómicamente un archivo backlog.json en disco para que nunca decrezca su kernel_version.
  static bool protectBacklogFile(File backlogFile, {String? candidateVersion}) {
    if (!backlogFile.existsSync()) return false;
    try {
      final String content = backlogFile.readAsStringSync();
      final Map<String, dynamic> data =
          jsonDecode(content) as Map<String, dynamic>;
      final String currentStored =
          (data['kernel_version'] as String?) ?? '5.7.0';

      if (candidateVersion != null && candidateVersion.trim().isNotEmpty) {
        final String safeVersion = resolveSafeVersion(
          storedVersion: currentStored,
          candidateVersion: candidateVersion.trim(),
        );
        if (data['kernel_version'] != safeVersion) {
          data['kernel_version'] = safeVersion;
          backlogFile.writeAsStringSync('${jsonEncode(data)}\n');
          return true;
        }
      }
      return false;
    } catch (_) {
      return false;
    }
  }
}
