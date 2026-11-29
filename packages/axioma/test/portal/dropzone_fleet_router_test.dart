// 🎯 Dropzone Fleet Router & Asset Classifier Test Suite — SPRINT N185 (TASK-N185-01)
// Conforme a Doctrinas: §4 Cero Mocks, §6 Sad Paths Mandatorios (throwsA), §39 Pure Dart Core, §60.8 Perímetro Sónico.

import 'dart:convert';
import 'dart:io';
import 'package:crypto/crypto.dart';
import 'package:path/path.dart' as p;
import 'package:test/test.dart';
// ignore: deprecated_member_use
import 'package:axioma/axioma.dart';

void main() {
  group('FleetDropzoneRouter Suite (§4, §6, §39, §60.8)', () {
    late Directory scratchDir;
    late File fleetJsonFile;
    late FleetDropzoneRouter router;

    setUpAll(() {
      scratchDir = Directory.systemTemp.createTempSync('dropzone_router_test_');
      fleetJsonFile = File(p.join(scratchDir.path, 'vault', 'fleet.json'));
      fleetJsonFile.parent.createSync(recursive: true);

      final Map<String, dynamic> mockFleet = <String, dynamic>{
        'fleet_version': '4.0.0',
        'nodes': <Map<String, dynamic>>[
          <String, dynamic>{
            'id': 'Smart',
            'path_template': p.join(scratchDir.path, 'Smart'),
            'status': 'ACTIVE',
          },
          <String, dynamic>{
            'id': 'ruedas',
            'path_template': p.join(scratchDir.path, 'ruedas'),
            'status': 'ACTIVE',
          },
          <String, dynamic>{
            'id': 'studio',
            'path_template': p.join(scratchDir.path, 'studio'),
            'status': 'ACTIVE',
          },
          <String, dynamic>{
            'id': 'beatme',
            'path_template': p.join(scratchDir.path, 'beatme'),
            'status': 'ACTIVE',
          },
          <String, dynamic>{
            'id': 'levita',
            'path_template': p.join(scratchDir.path, 'levita'),
            'status': 'ACTIVE',
          },
          <String, dynamic>{
            'id': 'automa',
            'path_template': p.join(scratchDir.path, 'automa'),
            'status': 'ACTIVE',
          },
          <String, dynamic>{
            'id': 'praxis',
            'path_template': p.join(scratchDir.path, 'praxis'),
            'status': 'DORMANT',
          },
          <String, dynamic>{
            'id': 'legacy_node',
            'path_template': p.join(scratchDir.path, 'legacy_node'),
            'status': 'LEGACY_EXCLUDED',
          },
        ],
      };

      fleetJsonFile.writeAsStringSync(jsonEncode(mockFleet));
      router = FleetDropzoneRouter(
        hubRoot: scratchDir.path,
        fleetJsonPath: fleetJsonFile.path,
      );
    });

    tearDownAll(() {
      if (scratchDir.existsSync()) {
        scratchDir.deleteSync(recursive: true);
      }
    });

    // =========================================================================
    // HAPPY PATHS: CLASIFICACIÓN, SUGERENCIA Y ENRUTAMIENTO
    // =========================================================================
    test(
      'Happy Path 1: Clasificación determinista de activos por extensión',
      () {
        expect(
          router.classifyAsset('inventario_ruedas.csv'),
          equals(AssetCategory.tabularCatalog),
        );
        expect(
          router.classifyAsset('catalog_2026.parquet'),
          equals(AssetCategory.tabularCatalog),
        );
        expect(
          router.classifyAsset('spot_publicitario.mp4'),
          equals(AssetCategory.creativeMedia),
        );
        expect(
          router.classifyAsset('locucion_master.wav'),
          equals(AssetCategory.audioMaster),
        );
        expect(
          router.classifyAsset('contrato_arbitraje.pdf'),
          equals(AssetCategory.commercialContract),
        );
        expect(
          router.classifyAsset('patch_fix.dart'),
          equals(AssetCategory.sourcePatch),
        );
        expect(
          router.classifyAsset('bundle.tar.gz'),
          equals(AssetCategory.genericArchive),
        );
        expect(
          router.classifyAsset('desconocido.bin'),
          equals(AssetCategory.unknown),
        );
      },
    );

    test(
      'Happy Path 2: Sugerencia automática de nodo satélite según categoría',
      () {
        expect(
          router.resolveSuggestedNode('catalogo_rines.xlsx'),
          equals('ruedas'),
        );
        expect(
          router.resolveSuggestedNode('animacion_intro.mp4'),
          equals('studio'),
        );
        expect(
          router.resolveSuggestedNode('podcast_ep1.mp3'),
          equals('beatme'),
        );
        expect(
          router.resolveSuggestedNode('deal_margin.json'),
          equals('levita'),
        );
        expect(
          router.resolveSuggestedNode('kernel_patch.dart'),
          equals('Smart'),
        );
        expect(
          router.resolveSuggestedNode('worker_bundle.zip'),
          equals('automa'),
        );
      },
    );

    test(
      'Happy Path 3: Enrutamiento automático con nodo sugerido por defecto',
      () {
        final DropzoneRouteDecision decision = router.route(
          fileName: 'skus_noviembre.csv',
          fileSizeBytes: 1024,
        );

        expect(decision.targetNode, equals('ruedas'));
        expect(decision.suggestedNode, equals('ruedas'));
        expect(decision.isOverridden, isFalse);
        expect(decision.category, equals(AssetCategory.tabularCatalog));
        expect(decision.safeFileName, equals('skus_noviembre.csv'));
        expect(decision.targetDirectory, contains('ruedas'));
        expect(decision.fileSizeBytes, equals(1024));
      },
    );

    test(
      'Happy Path 4: Enrutamiento explícito con override de satélite destino',
      () {
        final DropzoneRouteDecision decision = router.route(
          fileName: 'banner_ruedas.png',
          fileSizeBytes: 2048,
          requestedNode:
              'ruedas', // El sugerido sería studio, pero el usuario pidió ruedas
        );

        expect(decision.targetNode, equals('ruedas'));
        expect(decision.suggestedNode, equals('studio'));
        expect(decision.isOverridden, isTrue);
        expect(decision.category, equals(AssetCategory.creativeMedia));
      },
    );

    test('Happy Path 5: Lista de búnkers activos excluye LEGACY_EXCLUDED', () {
      final List<String> bunkers = router.availableBunkers;
      expect(bunkers, contains('Smart'));
      expect(bunkers, contains('ruedas'));
      expect(bunkers, contains('praxis')); // DORMANT es admitido
      expect(bunkers, isNot(contains('legacy_node'))); // LEGACY_EXCLUDED fuera
    });

    test(
      'Happy Path 6: Entrega física en disco con cálculo SHA-256 e integridad',
      () {
        final List<int> payload = utf8.encode(
          'ID,SKU,PRICE\n1,RIN-18,250.00\n',
        );
        final String expectedHash = sha256.convert(payload).toString();

        final DropzoneRouteDecision decision = router.route(
          fileName: 'catalogo_final.csv',
          fileSizeBytes: payload.length,
          requestedNode: 'ruedas',
          sha256: expectedHash,
        );

        final File delivered = router.deliverFile(
          decision: decision,
          bytes: payload,
        );

        expect(delivered.existsSync(), isTrue);
        expect(
          delivered.readAsStringSync(),
          equals('ID,SKU,PRICE\n1,RIN-18,250.00\n'),
        );
        expect(
          sha256.convert(delivered.readAsBytesSync()).toString(),
          equals(expectedHash),
        );
      },
    );

    // =========================================================================
    // SAD PATHS: SANEAMIENTO, CUOTAS, SECRETOS Y VALIDACIÓN TIPADA (§6)
    // =========================================================================
    test('Sad Path 1: Nombre vacío lanza InvalidFileNameException', () {
      expect(
        () => router.route(fileName: '   ', fileSizeBytes: 100),
        throwsA(isA<InvalidFileNameException>()),
      );
    });

    test(
      'Sad Path 2: Path Traversal Unix lanza PathTraversalAttemptException',
      () {
        expect(
          () => router.route(fileName: '../../etc/passwd', fileSizeBytes: 100),
          throwsA(isA<PathTraversalAttemptException>()),
        );
      },
    );

    test(
      'Sad Path 3: Path Traversal Windows lanza PathTraversalAttemptException',
      () {
        expect(
          () => router.route(
            fileName: r'..\..\windows\system32\calc.exe',
            fileSizeBytes: 100,
          ),
          throwsA(isA<PathTraversalAttemptException>()),
        );
      },
    );

    test(
      'Sad Path 4: Satélite no registrado en flota lanza BunkerNotInFleetException',
      () {
        expect(
          () => router.route(
            fileName: 'data.csv',
            fileSizeBytes: 100,
            requestedNode: 'satelite_fantasma',
          ),
          throwsA(isA<BunkerNotInFleetException>()),
        );
      },
    );

    test(
      'Sad Path 5: Satélite LEGACY_EXCLUDED lanza BunkerNotInFleetException',
      () {
        expect(
          () => router.route(
            fileName: 'data.csv',
            fileSizeBytes: 100,
            requestedNode: 'legacy_node',
          ),
          throwsA(isA<BunkerNotInFleetException>()),
        );
      },
    );

    test('Sad Path 6: Payload de 0 bytes lanza EmptyPayloadException', () {
      expect(
        () => router.route(fileName: 'vacio.txt', fileSizeBytes: 0),
        throwsA(isA<EmptyPayloadException>()),
      );
    });

    test(
      'Sad Path 7: Payload excediendo 50 MB lanza DropzonePayloadTooLargeException',
      () {
        const int sixtyMb = 60 * 1024 * 1024;
        expect(
          () => router.route(fileName: 'pesado.bin', fileSizeBytes: sixtyMb),
          throwsA(isA<DropzonePayloadTooLargeException>()),
        );
      },
    );

    test(
      'Sad Path 8: Intento de subir archivo .env lanza SecretFileDropzoneException',
      () {
        expect(
          () => router.route(fileName: '.env', fileSizeBytes: 50),
          throwsA(isA<SecretFileDropzoneException>()),
        );
        expect(
          () => router.route(fileName: '.env.production', fileSizeBytes: 50),
          throwsA(isA<SecretFileDropzoneException>()),
        );
      },
    );

    test(
      'Sad Path 9: Intento de subir llaves privadas (.key/.pem) lanza SecretFileDropzoneException',
      () {
        expect(
          () => router.route(fileName: 'id_rsa.key', fileSizeBytes: 1200),
          throwsA(isA<SecretFileDropzoneException>()),
        );
        expect(
          () => router.route(fileName: 'cert.pem', fileSizeBytes: 1500),
          throwsA(isA<SecretFileDropzoneException>()),
        );
        expect(
          () => router.route(fileName: 'portal_auth.json', fileSizeBytes: 500),
          throwsA(isA<SecretFileDropzoneException>()),
        );
      },
    );

    test(
      'Sad Path 10: Discrepancia en SHA-256 lanza DropzoneIntegrityMismatchException',
      () {
        final List<int> payload = utf8.encode('contenido real');
        final DropzoneRouteDecision decision = router.route(
          fileName: 'corrupto.txt',
          fileSizeBytes: payload.length,
          sha256:
              'deadbeef00000000000000000000000000000000000000000000000000000000',
        );

        expect(
          () => router.deliverFile(decision: decision, bytes: payload),
          throwsA(isA<DropzoneIntegrityMismatchException>()),
        );
      },
    );
  });
}
