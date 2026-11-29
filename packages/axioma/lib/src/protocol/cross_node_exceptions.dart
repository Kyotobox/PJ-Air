// 🎯 CrossNodeException — Excepciones Tipadas para Comunicación Inter-Nodo (§6, §39, §60.7)

/// Excepción base tipada para fallas en la comunicación y transporte entre nodos de la flota.
abstract class CrossNodeException implements Exception {
  final String message;
  final String nodeId;
  final int exitCode;
  final Map<String, dynamic> context;

  CrossNodeException(
    this.message, {
    required this.nodeId,
    this.exitCode = 1,
    this.context = const <String, dynamic>{},
  }) {
    if (message.trim().isEmpty) {
      throw const FormatException(
        'message no puede estar vacío en CrossNodeException',
      );
    }
    if (nodeId.trim().isEmpty) {
      throw const FormatException(
        'nodeId no puede estar vacío en CrossNodeException',
      );
    }
  }

  @override
  String toString() =>
      '$runtimeType(node: $nodeId, exitCode: $exitCode): $message';
}

/// Detonada cuando un nodo o worker destino no puede ser alcanzado físicamente.
class NodeUnreachableException extends CrossNodeException {
  final String? socketPath;

  NodeUnreachableException(
    super.message, {
    required super.nodeId,
    this.socketPath,
    super.exitCode = 75, // EX_TEMPFAIL conforme a §45, §53
    super.context,
  });

  @override
  String toString() => socketPath != null
      ? 'NodeUnreachableException(node: $nodeId, socket: $socketPath, exitCode: $exitCode): $message'
      : super.toString();
}

/// Detonada cuando una solicitud, handshake o ping inter-nodo agota su tiempo límite (§6).
class NodeTimeoutException extends CrossNodeException {
  final Duration timeout;

  NodeTimeoutException(
    super.message, {
    required super.nodeId,
    required this.timeout,
    super.exitCode = 75,
    super.context,
  });

  @override
  String toString() =>
      'NodeTimeoutException(node: $nodeId, timeout: ${timeout.inMilliseconds}ms): $message';
}

/// Detonada cuando la invocación inter-nodo viola el Perímetro Sónico o soberanía (§60.8).
class NodeSovereigntyException extends CrossNodeException {
  final String? reason;

  NodeSovereigntyException(
    super.message, {
    required super.nodeId,
    this.reason,
    super.exitCode = 42, // scope_violation conforme a fleet.json (§62)
    super.context,
  });
}

/// Detonada cuando existe incompatibilidad de protocolo o desalineación de versión SemVer.
class ProtocolMismatchException extends CrossNodeException {
  final String expectedVersion;
  final String actualVersion;

  ProtocolMismatchException(
    super.message, {
    required super.nodeId,
    required this.expectedVersion,
    required this.actualVersion,
    super.exitCode = 55,
    super.context,
  });

  @override
  String toString() =>
      'ProtocolMismatchException(node: $nodeId, expected: $expectedVersion, actual: $actualVersion): $message';
}

/// Detonada cuando existe deriva estructural de esquema en fronteras UDS o SQLite WAL (§6, §39, §60.7).
class SchemaDriftException extends CrossNodeException {
  final String tableOrChannel;
  final String expectedSchema;
  final String actualSchema;

  SchemaDriftException(
    super.message, {
    required super.nodeId,
    required this.tableOrChannel,
    required this.expectedSchema,
    required this.actualSchema,
    super.exitCode = 56,
    super.context,
  }) {
    if (tableOrChannel.trim().isEmpty) {
      throw const FormatException(
        'tableOrChannel no puede estar vacío en SchemaDriftException',
      );
    }
    if (expectedSchema.trim().isEmpty || actualSchema.trim().isEmpty) {
      throw const FormatException(
        'expectedSchema y actualSchema no pueden estar vacíos en SchemaDriftException',
      );
    }
  }

  @override
  String toString() =>
      'SchemaDriftException(node: $nodeId, target: $tableOrChannel, expected: $expectedSchema, actual: $actualSchema): $message';
}

/// Detonada ante incompatibilidad de tipos en payloads JSON en frontera Dart/Python (§6, §39, §60.7).
class PayloadTypeMismatchException extends CrossNodeException {
  final String fieldName;
  final String expectedType;
  final String actualType;

  PayloadTypeMismatchException(
    super.message, {
    required super.nodeId,
    required this.fieldName,
    required this.expectedType,
    required this.actualType,
    super.exitCode = 57,
    super.context,
  }) {
    if (fieldName.trim().isEmpty) {
      throw const FormatException(
        'fieldName no puede estar vacío en PayloadTypeMismatchException',
      );
    }
    if (expectedType.trim().isEmpty || actualType.trim().isEmpty) {
      throw const FormatException(
        'expectedType y actualType no pueden estar vacíos en PayloadTypeMismatchException',
      );
    }
  }

  @override
  String toString() =>
      'PayloadTypeMismatchException(node: $nodeId, field: $fieldName, expected: $expectedType, actual: $actualType): $message';
}

/// Detonada cuando falla la recuperación transaccional de una cola o base SQLite WAL (§6, §45, §60.7).
class NodeRecoveryException extends CrossNodeException {
  final String walPath;
  final bool recoverable;

  NodeRecoveryException(
    super.message, {
    required super.nodeId,
    required this.walPath,
    this.recoverable = false,
    super.exitCode = 74, // EX_IOERR
    super.context,
  }) {
    if (walPath.trim().isEmpty) {
      throw const FormatException(
        'walPath no puede estar vacío en NodeRecoveryException',
      );
    }
  }

  @override
  String toString() =>
      'NodeRecoveryException(node: $nodeId, walPath: $walPath, recoverable: $recoverable, exitCode: $exitCode): $message';
}
