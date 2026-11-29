/// rclone_invoker.dart — Invocador Pure Dart de Rclone con Streaming, Timeout y Prevención de Zombies (§6, §39, §45).
library;

import 'dart:async';
import 'dart:convert';
import 'dart:io' as io;

import '../platform_guard.dart';
import 'sync_exceptions.dart';
import 'sync_progress.dart';

/// Tipo de función para arranque de procesos (para inyección de dependencias en tests sin mocks, §4).
typedef ProcessStarter =
    Future<io.Process> Function(
      String executable,
      List<String> arguments, {
      Map<String, String>? environment,
      String? workingDirectory,
    });

/// Invocador de Rclone para sincronización bajo demanda.
class RcloneInvoker {
  final String rcloneExecutable;
  final Duration defaultTimeout;
  final ProcessStarter processStarter;
  final PlatformGuard platformGuard;

  RcloneInvoker({
    String? rcloneExecutable,
    Duration? defaultTimeout,
    ProcessStarter? processStarter,
    PlatformGuard? platformGuard,
  }) : rcloneExecutable = rcloneExecutable ?? 'rclone',
       defaultTimeout = defaultTimeout ?? const Duration(seconds: 120),
       processStarter = processStarter ?? io.Process.start,
       platformGuard = platformGuard ?? PlatformGuard();

  /// Indicadores de inalcanzabilidad remota en stdout/stderr de rclone.
  static const List<String> unreachablePatterns = <String>[
    'failed to make directory',
    'directory not found',
    'failed to open source',
    'network is unreachable',
    'connection refused',
    'no such host',
    'i/o timeout',
    'unauthorized',
    'token expired',
    'couldn\'t find root directory',
    'failed to create file system',
    'error reading source directory',
    'dial tcp',
  ];

  /// Invoca `rclone copy` o `rclone sync` de [source] hacia [destination], emitiendo un stream reactivo
  /// de [SyncProgress] hasta su compleción.
  ///
  /// Lanza:
  /// - [RcloneTimeoutException] si la ejecución excede [timeout], asegurando la erradicación del proceso zombie en Windows y Linux.
  /// - [RcloneUnreachableException] si el destino/origen no es alcanzable o falla la autenticación de red.
  /// - [RcloneProcessException] si el proceso termina con código de salida no cero por otro motivo.
  Stream<SyncProgress> sync({
    required String source,
    required String destination,
    String command = 'copy', // 'copy' o 'sync'
    List<String> additionalFlags = const <String>[],
    Duration? timeout,
  }) {
    final StreamController<SyncProgress> controller =
        StreamController<SyncProgress>();
    final Duration effectiveTimeout = timeout ?? defaultTimeout;

    () async {
      final List<String> arguments = <String>[
        command,
        source,
        destination,
        '--progress',
        '--stats',
        '1s',
        ...additionalFlags,
      ];

      io.Process process;
      try {
        process = await processStarter(rcloneExecutable, arguments);
      } catch (e) {
        final String msg = e.toString().toLowerCase();
        if (msg.contains('not found') ||
            msg.contains('no such file') ||
            msg.contains('cannot find') ||
            msg.contains('executable')) {
          controller.addError(
            RcloneUnreachableException(
              'No se encontró o no se pudo ejecutar el binario rclone en el sistema.',
              remote: source,
              details: e.toString(),
            ),
          );
        } else {
          controller.addError(e);
        }
        await controller.close();
        return;
      }

      final int pid = process.pid;
      final List<String> stdoutLines = <String>[];
      final List<String> stderrLines = <String>[];
      bool timedOut = false;

      // Escucha stdout línea por línea
      final StreamSubscription<String> stdoutSub = process.stdout
          .transform(utf8.decoder)
          .transform(const LineSplitter())
          .listen((String line) {
            stdoutLines.add(line);
            final SyncProgress? progress = SyncProgress.parseRcloneLine(line);
            if (progress != null && !controller.isClosed) {
              controller.add(progress);
            }
          });

      // Escucha stderr
      final StreamSubscription<String> stderrSub = process.stderr
          .transform(utf8.decoder)
          .transform(const LineSplitter())
          .listen((String line) {
            stderrLines.add(line);
            final SyncProgress? progress = SyncProgress.parseRcloneLine(line);
            if (progress != null && !controller.isClosed) {
              controller.add(progress);
            }
          });

      // Configurar watchdog de timeout
      final Completer<void> timeoutCompleter = Completer<void>();
      final Timer timeoutTimer = Timer(effectiveTimeout, () async {
        timedOut = true;
        await _terminateProcessGracefully(process, pid);
        if (!timeoutCompleter.isCompleted) {
          timeoutCompleter.complete();
        }
      });

      try {
        final int exitCode = await Future.any(<Future<int>>[
          process.exitCode,
          timeoutCompleter.future.then((_) => -999),
        ]);

        timeoutTimer.cancel();
        await stdoutSub.cancel();
        await stderrSub.cancel();

        if (timedOut) {
          controller.addError(
            RcloneTimeoutException(
              'La sincronización con rclone excedió el tiempo límite de ${effectiveTimeout.inSeconds}s.',
              timeout: effectiveTimeout,
              pid: pid,
              details: stderrLines.join('\n'),
            ),
          );
          return;
        }

        if (exitCode != 0) {
          final String combinedOutput = <String>[
            ...stderrLines,
            ...stdoutLines,
          ].join('\n').toLowerCase();
          final bool isUnreachable = unreachablePatterns.any(
            (String pattern) => combinedOutput.contains(pattern),
          );

          if (isUnreachable) {
            controller.addError(
              RcloneUnreachableException(
                'El origen o destino remoto "$source" es inalcanzable.',
                remote: source,
                exitCode: exitCode,
                details: stderrLines.isNotEmpty
                    ? stderrLines.join('\n')
                    : stdoutLines.join('\n'),
              ),
            );
          } else {
            controller.addError(
              RcloneProcessException(
                'rclone finalizó con código de error $exitCode.',
                command: '$rcloneExecutable ${arguments.join(" ")}',
                exitCode: exitCode,
                details: stderrLines.isNotEmpty
                    ? stderrLines.join('\n')
                    : stdoutLines.join('\n'),
              ),
            );
          }
          return;
        }

        if (!controller.isClosed) {
          controller.add(SyncProgress.completed());
        }
      } catch (e, st) {
        if (!controller.isClosed) {
          controller.addError(e, st);
        }
      } finally {
        if (!controller.isClosed) {
          await controller.close();
        }
      }
    }();

    return controller.stream;
  }

  /// Terminación agresiva y graceful multi-OS para evitar procesos huérfanos/zombies (§45, §50).
  Future<void> _terminateProcessGracefully(io.Process process, int pid) async {
    try {
      // Primer intento: SIGTERM estándar
      process.kill(io.ProcessSignal.sigterm);
    } catch (_) {
      // INTENTIONAL: El proceso pudo haber terminado antes del envío de SIGTERM
    }

    if (platformGuard.isWindows) {
      // En Windows, matar árbol de procesos con taskkill /F /T /PID <pid>
      try {
        await io.Process.run('taskkill', <String>['/F', '/T', '/PID', '$pid']);
      } catch (_) {
        // INTENTIONAL: Ignorar si taskkill no está disponible o el PID ya no existe en Windows
      }
    } else {
      // En POSIX, asegurar SIGKILL si no muere
      try {
        await Future<void>.delayed(const Duration(milliseconds: 100));
        process.kill(io.ProcessSignal.sigkill);
      } catch (_) {
        // INTENTIONAL: El proceso ya finalizó y no requiere SIGKILL adicional en POSIX
      }
    }
  }
}
