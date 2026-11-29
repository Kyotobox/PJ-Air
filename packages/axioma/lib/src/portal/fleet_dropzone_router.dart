// fleet_dropzone_router.dart — Enrutador Pure Dart de Dropzone Multi-Búnker (§4, §6, §12.b, §39, §60.8)
//
// Conforme a la Constitución:
// - §4: Cero Mocks.
// - §6: Sad Paths Mandatorios con excepciones tipadas.
// - §39: Pure Dart Core desacoplado de UI.
// - §60.8: Perímetro Sónico Hermético y validación de nodos en fleet.json.

library;

import 'dart:convert';
import 'dart:io';
import 'package:crypto/crypto.dart';
import 'package:path/path.dart' as p;

/// Categorías canónicas de activos admitidos en la flota.
enum AssetCategory {
  tabularCatalog(
    label: 'Catálogo Tabular / SKUs',
    defaultSuggestedNode: 'ruedas',
    extensions: <String>['.csv', '.tsv', '.xlsx', '.xls', '.parquet'],
  ),
  creativeMedia(
    label: 'Creativo Audiovisual / Gráficos',
    defaultSuggestedNode: 'studio',
    extensions: <String>[
      '.mp4',
      '.mov',
      '.avi',
      '.mkv',
      '.webm',
      '.png',
      '.jpg',
      '.jpeg',
      '.gif',
      '.svg',
      '.webp',
    ],
  ),
  audioMaster(
    label: 'Master de Audio / Locución',
    defaultSuggestedNode: 'beatme',
    extensions: <String>['.mp3', '.wav', '.flac', '.aac', '.ogg', '.m4a'],
  ),
  commercialContract(
    label: 'Contrato Comercial / Oferta',
    defaultSuggestedNode: 'levita',
    extensions: <String>['.json', '.pdf', '.xml', '.yaml', '.yml'],
  ),
  sourcePatch(
    label: 'Parche de Código / Gobernanza',
    defaultSuggestedNode: 'Smart',
    extensions: <String>['.dart', '.py', '.js', '.ts', '.patch', '.diff'],
  ),
  genericArchive(
    label: 'Archivo Comprimido / Lote',
    defaultSuggestedNode: 'automa',
    extensions: <String>['.zip', '.tar', '.gz', '.7z'],
  ),
  unknown(
    label: 'Activo Genérico',
    defaultSuggestedNode: 'Smart',
    extensions: <String>[],
  );

  final String label;
  final String defaultSuggestedNode;
  final List<String> extensions;

  const AssetCategory({
    required this.label,
    required this.defaultSuggestedNode,
    required this.extensions,
  });

  /// Clasifica una extensión en su categoría determinista.
  static AssetCategory classify(String fileName) {
    final String clean = fileName.trim().toLowerCase();
    for (final AssetCategory cat in AssetCategory.values) {
      for (final String ext in cat.extensions) {
        if (clean.endsWith(ext)) {
          return cat;
        }
      }
    }
    return AssetCategory.unknown;
  }
}

/// Excepción base del enrutador de Dropzone (§6).
abstract class DropzoneRouterException implements Exception {
  final String message;
  final String errorCode;

  const DropzoneRouterException(this.message, {required this.errorCode});

  @override
  String toString() => '$errorCode: $message';
}

/// Excepción cuando el nombre de archivo es nulo o vacío (§6).
class InvalidFileNameException extends DropzoneRouterException {
  const InvalidFileNameException(String message)
    : super(message, errorCode: 'ERR_INVALID_FILENAME');
}

/// Excepción cuando se detecta un intento de Path Traversal (§6).
class PathTraversalAttemptException extends DropzoneRouterException {
  final String rawInput;

  const PathTraversalAttemptException(this.rawInput)
    : super(
        'Intento de Path Traversal detectado en "$rawInput". Operación abortada.',
        errorCode: 'ERR_PATH_TRAVERSAL_DETECTED',
      );
}

/// Excepción cuando el satélite solicitado no pertenece a fleet.json o está inactivo (§6, §60.8).
class BunkerNotInFleetException extends DropzoneRouterException {
  final String bunkerNode;

  const BunkerNotInFleetException(this.bunkerNode)
    : super(
        'El nodo búnker "$bunkerNode" no existe en vault/fleet.json o su estado no es ACTIVE/DORMANT (§60.8).',
        errorCode: 'ERR_BUNKER_NOT_IN_FLEET',
      );
}

/// Excepción cuando el payload supera la cuota máxima permitida (§6).
class DropzonePayloadTooLargeException extends DropzoneRouterException {
  final int fileSizeBytes;
  final int maxSizeBytes;

  const DropzonePayloadTooLargeException({
    required this.fileSizeBytes,
    required this.maxSizeBytes,
  }) : super(
         'El tamaño del archivo ($fileSizeBytes bytes) excede la cuota máxima de $maxSizeBytes bytes (50 MB).',
         errorCode: 'ERR_PAYLOAD_TOO_LARGE',
       );
}

/// Excepción cuando el payload está vacío (0 bytes) (§6).
class EmptyPayloadException extends DropzoneRouterException {
  const EmptyPayloadException()
    : super(
        'El archivo subido está vacío (0 bytes).',
        errorCode: 'ERR_EMPTY_PAYLOAD',
      );
}

/// Excepción cuando se intenta subir un archivo en la DENY_LIST de secretos (§2, §60.8).
class SecretFileDropzoneException extends DropzoneRouterException {
  final String fileName;

  const SecretFileDropzoneException(this.fileName)
    : super(
        'Archivo prohibido por DENY_LIST de secretos: "$fileName" (§2, §60.8).',
        errorCode: 'ERR_SECRET_FILE_BLOCKED',
      );
}

/// Excepción cuando el hash SHA-256 no coincide con el payload transferido (§6).
class DropzoneIntegrityMismatchException extends DropzoneRouterException {
  final String expected;
  final String actual;

  const DropzoneIntegrityMismatchException({
    required this.expected,
    required this.actual,
  }) : super(
         'Discrepancia en suma de verificación SHA-256: esperada "$expected", obtenida "$actual".',
         errorCode: 'ERR_INTEGRITY_MISMATCH',
       );
}

/// Decisión de enrutamiento calculada para un archivo.
class DropzoneRouteDecision {
  final String targetNode;
  final String suggestedNode;
  final bool isOverridden;
  final AssetCategory category;
  final String safeFileName;
  final String targetDirectory;
  final int fileSizeBytes;
  final String? sha256;

  const DropzoneRouteDecision({
    required this.targetNode,
    required this.suggestedNode,
    required this.isOverridden,
    required this.category,
    required this.safeFileName,
    required this.targetDirectory,
    required this.fileSizeBytes,
    this.sha256,
  });

  Map<String, dynamic> toJson() => <String, dynamic>{
    'target_node': targetNode,
    'suggested_node': suggestedNode,
    'is_overridden': isOverridden,
    'category': category.name,
    'category_label': category.label,
    'safe_file_name': safeFileName,
    'target_directory': targetDirectory,
    'file_size_bytes': fileSizeBytes,
    'sha256': sha256,
  };
}

/// Enrutador fiduciario de Dropzone para la flota (§4, §6, §39, §60.8).
class FleetDropzoneRouter {
  static const int defaultMaxPayloadBytes = 50 * 1024 * 1024; // 50 MB
  static const List<String> deniedExactBasenames = <String>[
    '.env',
    'portal_auth.json',
    'portal_session_secret.key',
  ];
  static const List<String> deniedExtensions = <String>['.key', '.pem'];

  final String hubRoot;
  final String fleetJsonPath;
  final int maxPayloadBytes;
  final Map<String, String> _activeBunkerPaths = <String, String>{};

  FleetDropzoneRouter({
    String? hubRoot,
    String? fleetJsonPath,
    this.maxPayloadBytes = defaultMaxPayloadBytes,
  }) : hubRoot = p.canonicalize(hubRoot ?? Directory.current.path),
       fleetJsonPath = p.canonicalize(
         fleetJsonPath ??
             p.join(hubRoot ?? Directory.current.path, 'vault', 'fleet.json'),
       ) {
    _loadFleetManifest();
  }

  void _loadFleetManifest() {
    final File f = File(fleetJsonPath);
    if (!f.existsSync()) return;
    try {
      final dynamic decoded = jsonDecode(f.readAsStringSync());
      if (decoded is Map<String, dynamic> && decoded['nodes'] is List) {
        for (final dynamic item in decoded['nodes'] as List<dynamic>) {
          if (item is Map<String, dynamic>) {
            final String id = (item['id'] ?? '').toString().trim();
            final String pathTpl = (item['path_template'] ?? '')
                .toString()
                .trim();
            final String status = (item['status'] ?? 'ACTIVE')
                .toString()
                .trim()
                .toUpperCase();
            if (id.isNotEmpty &&
                pathTpl.isNotEmpty &&
                (status == 'ACTIVE' || status == 'DORMANT')) {
              _activeBunkerPaths[id] = p.canonicalize(pathTpl);
            }
          }
        }
      }
    } catch (_) {
      // INTENTIONAL: Falla de parsing se maneja permitiendo modo defensivo
    }
  }

  /// Retorna la lista inmutable de nodos satélites disponibles en la flota.
  List<String> get availableBunkers =>
      List<String>.unmodifiable(_activeBunkerPaths.keys);

  /// Sanea estrictamente el nombre de archivo eliminando path traversal y caracteres inseguros.
  String sanitizeFileName(String fileName) {
    final String trimmed = fileName.trim();
    if (trimmed.isEmpty) {
      throw const InvalidFileNameException(
        'El nombre de archivo no puede estar vacío.',
      );
    }

    if (trimmed.contains('..') ||
        trimmed.contains('/') ||
        trimmed.contains('\\')) {
      throw PathTraversalAttemptException(trimmed);
    }

    // Extraer basename y limpiar caracteres de control
    String clean = p.basename(trimmed);
    clean = clean.replaceAll(RegExp(r'[^a-zA-Z0-9._-]'), '_');

    if (clean.isEmpty || clean == '.' || clean == '_') {
      throw const InvalidFileNameException(
        'El nombre de archivo contiene solo caracteres inválidos.',
      );
    }

    return clean;
  }

  /// Verifica si el archivo está en la lista de exclusión de secretos.
  void assertNotSecret(String fileName) {
    final String base = p.basename(fileName).toLowerCase();
    if (deniedExactBasenames.contains(base) || base.startsWith('.env.')) {
      throw SecretFileDropzoneException(fileName);
    }
    for (final String ext in deniedExtensions) {
      if (base.endsWith(ext)) {
        throw SecretFileDropzoneException(fileName);
      }
    }
    if (fileName.contains('secrets/') || fileName.contains('secrets\\')) {
      throw SecretFileDropzoneException(fileName);
    }
  }

  /// Clasifica el activo determinísticamente.
  AssetCategory classifyAsset(String fileName) =>
      AssetCategory.classify(fileName);

  /// Resuelve la sugerencia del nodo satélite óptimo.
  String resolveSuggestedNode(String fileName) {
    final AssetCategory category = classifyAsset(fileName);
    final String suggested = category.defaultSuggestedNode;
    if (_activeBunkerPaths.containsKey(suggested)) {
      return suggested;
    }
    return 'Smart';
  }

  /// Evalúa y decide la ruta física para la entrega del archivo (§60.8).
  DropzoneRouteDecision route({
    required String fileName,
    required int fileSizeBytes,
    String? requestedNode,
    String? sha256,
  }) {
    if (fileSizeBytes <= 0) {
      throw const EmptyPayloadException();
    }
    if (fileSizeBytes > maxPayloadBytes) {
      throw DropzonePayloadTooLargeException(
        fileSizeBytes: fileSizeBytes,
        maxSizeBytes: maxPayloadBytes,
      );
    }

    assertNotSecret(fileName);
    final String safeName = sanitizeFileName(fileName);
    final AssetCategory category = classifyAsset(safeName);
    final String suggestedNode = resolveSuggestedNode(safeName);

    final String finalTarget =
        (requestedNode != null && requestedNode.trim().isNotEmpty)
        ? requestedNode.trim()
        : suggestedNode;

    if (_activeBunkerPaths.isNotEmpty &&
        !_activeBunkerPaths.containsKey(finalTarget)) {
      throw BunkerNotInFleetException(finalTarget);
    }

    final String basePath =
        _activeBunkerPaths[finalTarget] ?? p.join(hubRoot, 'dropzone');
    final String targetDir = p.join(basePath, 'dropzone');

    return DropzoneRouteDecision(
      targetNode: finalTarget,
      suggestedNode: suggestedNode,
      isOverridden: finalTarget != suggestedNode,
      category: category,
      safeFileName: safeName,
      targetDirectory: targetDir,
      fileSizeBytes: fileSizeBytes,
      sha256: sha256,
    );
  }

  /// Entrega físicamente el archivo en el buzón destino con verificación de integridad.
  File deliverFile({
    required DropzoneRouteDecision decision,
    required List<int> bytes,
    String? destinationDirOverride,
  }) {
    if (bytes.length != decision.fileSizeBytes) {
      throw DropzonePayloadTooLargeException(
        fileSizeBytes: bytes.length,
        maxSizeBytes: decision.fileSizeBytes,
      );
    }

    if (decision.sha256 != null && decision.sha256!.isNotEmpty) {
      final String calculated = sha256.convert(bytes).toString();
      if (calculated.toLowerCase() != decision.sha256!.toLowerCase()) {
        throw DropzoneIntegrityMismatchException(
          expected: decision.sha256!,
          actual: calculated,
        );
      }
    }

    final String dirPath = destinationDirOverride ?? decision.targetDirectory;
    final Directory dir = Directory(dirPath);
    if (!dir.existsSync()) {
      dir.createSync(recursive: true);
    }

    final String filePath = p.join(dirPath, decision.safeFileName);
    final File destFile = File(filePath);
    destFile.writeAsBytesSync(bytes, flush: true);
    return destFile;
  }
}
