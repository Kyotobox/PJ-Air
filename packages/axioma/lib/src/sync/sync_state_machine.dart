/// sync_state_machine.dart — Máquina de Estados UX de Sincronización Bajo Demanda (§4, §6, §12.b, §39, §40).
library;

import 'dart:async';
import 'dart:io' as io;
import 'package:path/path.dart' as p;

import 'rclone_invoker.dart';
import 'sqlite_hotswap_controller.dart';
import 'staging_snapshot_writer.dart';
import 'sync_exceptions.dart';
import 'sync_pre_validator.dart';
import 'sync_progress.dart';

/// Estados del ciclo de vida de la sincronización bajo demanda (§40).
enum SyncState {
  idle,
  checkingRemote,
  updateAvailable,
  syncingForeground,
  syncingBackground,
  readyToSwap,
  swapping,
  upToDate,
  degradedOffline,
  failed,
}

/// Decisión del usuario ante una actualización disponible (Diálogo de Soberanía UX).
enum SyncDecision {
  waitForUpdate, // Esperar actualización (bloqueante / Foreground)
  continueOperating, // Continuar operando (Background / Asíncrono)
}

/// Evento emitido ante cada cambio de estado o progreso reactivo.
class SyncStateEvent {
  final SyncState state;
  final String? message;
  final SyncProgress? progress;
  final Object? error;
  final DateTime timestamp;

  SyncStateEvent({
    required this.state,
    this.message,
    this.progress,
    this.error,
    DateTime? timestamp,
  }) : timestamp = timestamp ?? DateTime.now();

  @override
  String toString() =>
      'SyncStateEvent(state: $state, msg: $message, progress: ${progress?.percentage}%)';
}

/// Metadatos del snapshot remoto disponible.
class RemoteSnapshotInfo {
  final String snapshotId;
  final int sizeBytes;
  final String sha256;
  final DateTime publishedAt;

  const RemoteSnapshotInfo({
    required this.snapshotId,
    required this.sizeBytes,
    required this.sha256,
    required this.publishedAt,
  });

  Map<String, dynamic> toJson() => <String, dynamic>{
    'snapshot_id': snapshotId,
    'size_bytes': sizeBytes,
    'sha256': sha256,
    'published_at': publishedAt.toIso8601String(),
  };
}

/// Orquestador y Máquina de Estados para Sincronización Bajo Demanda.
///
/// Gestiona la transición reactiva de estados, el diálogo de decisión del usuario
/// y la invocación encadenada de [SyncPreValidator], [StagingSnapshotWriter]
/// y [SqliteHotSwapController].
class SyncStateMachine {
  final SyncPreValidator preValidator;
  final StagingSnapshotWriter stagingWriter;
  final SqliteHotSwapController hotswapController;
  final RcloneInvoker rcloneInvoker;

  SyncState _currentState = SyncState.idle;
  RemoteSnapshotInfo? _availableSnapshot;
  final StreamController<SyncStateEvent> _eventController =
      StreamController<SyncStateEvent>.broadcast();

  SyncStateMachine({
    SyncPreValidator? preValidator,
    StagingSnapshotWriter? stagingWriter,
    SqliteHotSwapController? hotswapController,
    RcloneInvoker? rcloneInvoker,
  }) : preValidator = preValidator ?? SyncPreValidator(),
       stagingWriter = stagingWriter ?? StagingSnapshotWriter(),
       hotswapController = hotswapController ?? SqliteHotSwapController(),
       rcloneInvoker = rcloneInvoker ?? RcloneInvoker();

  SyncState get currentState => _currentState;
  RemoteSnapshotInfo? get availableSnapshot => _availableSnapshot;
  Stream<SyncStateEvent> get events => _eventController.stream;

  void _transition(
    SyncState newState, {
    String? message,
    SyncProgress? progress,
    Object? error,
  }) {
    _currentState = newState;
    _eventController.add(
      SyncStateEvent(
        state: newState,
        message: message,
        progress: progress,
        error: error,
      ),
    );
  }

  /// Comprueba si existe una actualización remota disponible.
  ///
  /// Transiciona a:
  /// - [SyncState.checkingRemote]
  /// - [SyncState.updateAvailable] si hay un snapshot remoto nuevo.
  /// - [SyncState.upToDate] si ya coincide la versión local.
  /// - [SyncState.degradedOffline] si la red es inalcanzable (Graceful Degradation).
  Future<SyncState> checkRemoteUpdate({
    required String remote,
    required RemoteSnapshotInfo remoteInfo,
    String? localSnapshotId,
    String? explicitConfigPath,
  }) async {
    _transition(
      SyncState.checkingRemote,
      message: 'Comprobando actualizaciones remotas...',
    );

    try {
      // 1. Validar accesibilidad remota
      final bool isAccessible = await preValidator.checkRemoteAccessibility(
        remote,
        configPath: explicitConfigPath,
      );

      if (!isAccessible) {
        _transition(
          SyncState.degradedOffline,
          message: 'Remoto inalcanzable. Operando en modo degradado offline.',
        );
        return _currentState;
      }

      if (localSnapshotId != null && localSnapshotId == remoteInfo.snapshotId) {
        _transition(
          SyncState.upToDate,
          message: 'La base de datos local ya se encuentra actualizada.',
        );
        return _currentState;
      }

      _availableSnapshot = remoteInfo;
      _transition(
        SyncState.updateAvailable,
        message:
            'Nueva actualización disponible (${(remoteInfo.sizeBytes / (1024 * 1024)).toStringAsFixed(1)} MiB).',
      );
      return _currentState;
    } on RcloneUnreachableException catch (e) {
      _transition(
        SyncState.degradedOffline,
        message: 'Conectividad limitada. Continuando en modo offline.',
        error: e,
      );
      return _currentState;
    } catch (e) {
      _transition(
        SyncState.failed,
        message: 'Fallo al consultar actualizaciones remotas.',
        error: e,
      );
      return _currentState;
    }
  }

  /// Procesa la decisión soberana del usuario:
  /// - [SyncDecision.waitForUpdate] -> sincroniza en primer plano (bloqueante).
  /// - [SyncDecision.continueOperating] -> sincroniza en segundo plano.
  Future<SyncState> applyDecision({
    required SyncDecision decision,
    required String remote,
    required String targetDirectory,
    String? singleDbFileName,
    String? explicitConfigPath,
    DownloadAction? customDownloadAction,
  }) async {
    if (_currentState != SyncState.updateAvailable ||
        _availableSnapshot == null) {
      throw StateError(
        'No se puede aplicar decisión si no hay una actualización disponible (estado actual: $_currentState)',
      );
    }

    final RemoteSnapshotInfo snapshot = _availableSnapshot!;

    if (decision == SyncDecision.waitForUpdate) {
      _transition(
        SyncState.syncingForeground,
        message: 'Descargando actualización en primer plano...',
      );
    } else {
      _transition(
        SyncState.syncingBackground,
        message: 'Descargando actualización en segundo plano...',
      );
    }

    try {
      // 1. Pre-validación de espacio en disco (1.5x) y credenciales
      await preValidator.validate(
        targetDirectory: targetDirectory,
        remoteSnapshotSizeBytes: snapshot.sizeBytes,
        remote: remote,
        explicitConfigPath: explicitConfigPath,
        checkRemote: false,
      );

      // 2. Descarga y verificación en staging atómico
      final DownloadAction action =
          customDownloadAction ??
          (io.Directory tempDir) async {
            final Stream<SyncProgress> stream = rcloneInvoker.sync(
              source: remote,
              destination: tempDir.path,
            );
            await for (final SyncProgress prog in stream) {
              _eventController.add(
                SyncStateEvent(
                  state: _currentState,
                  progress: prog,
                  message:
                      'Descargando: ${prog.percentage.toStringAsFixed(1)}%',
                ),
              );
            }
          };

      final io.Directory stagedDir = await stagingWriter.writeStagingSnapshot(
        snapshotId: snapshot.snapshotId,
        downloadAction: action,
        expectedSha256: snapshot.sha256,
        singleFileName: singleDbFileName ?? 'data.sqlite',
      );

      _transition(
        SyncState.readyToSwap,
        message:
            'Descarga verificada en staging: ${stagedDir.path}. Lista para swap.',
      );

      return _currentState;
    } on SyncException catch (e) {
      _transition(
        SyncState.failed,
        message: 'Fallo durante la sincronización: ${e.message}',
        error: e,
      );
      return _currentState;
    } catch (e) {
      _transition(
        SyncState.failed,
        message: 'Fallo inesperado durante la sincronización.',
        error: e,
      );
      return _currentState;
    }
  }

  /// Ejecuta el Hot-Swap de staging hacia la base de producción.
  Future<SyncState> triggerHotSwap({
    required String targetPath,
    String? singleDbFileName,
    Future<void> Function()? onBeforeSwap,
    Future<void> Function()? onAfterSwap,
  }) async {
    if (_currentState != SyncState.readyToSwap || _availableSnapshot == null) {
      throw StateError(
        'El hot-swap solo puede ejecutarse en estado readyToSwap',
      );
    }

    final String stagedPath = p.join(
      stagingWriter.stagingBaseDirectory,
      _availableSnapshot!.snapshotId,
      singleDbFileName ?? '',
    );

    _transition(
      SyncState.swapping,
      message: 'Ejecutando Hot-Swap atómico de SQLite WAL...',
    );

    try {
      await hotswapController.hotSwap(
        targetPath: targetPath,
        stagingSourcePath: stagedPath.trim().isEmpty
            ? p.join(
                stagingWriter.stagingBaseDirectory,
                _availableSnapshot!.snapshotId,
              )
            : stagedPath,
        onBeforeSwap: onBeforeSwap,
        onAfterSwap: onAfterSwap,
        verifyIntegrity: true,
      );

      _transition(
        SyncState.upToDate,
        message: 'Hot-Swap completado con éxito. Base de datos al día.',
      );
      return _currentState;
    } catch (e) {
      _transition(
        SyncState.failed,
        message: 'Fallo al ejecutar Hot-Swap atómico.',
        error: e,
      );
      return _currentState;
    }
  }

  void dispose() {
    _eventController.close();
  }
}
