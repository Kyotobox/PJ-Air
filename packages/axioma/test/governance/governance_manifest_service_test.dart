// test/governance/governance_manifest_service_test.dart — Suite de Certificación de GovernanceManifestService (§4, §6, §39, §48).
import 'package:axioma/src/governance/fleet_manifest_models.dart';
import 'package:axioma/src/governance/governance_manifest_service.dart';
import 'package:test/test.dart';

void main() {
  final Map<String, dynamic> mockManifestData = <String, dynamic>{
    'version': currentSchemaVersion,
    'governance_spec': currentGovernanceSpec,
    'topology': 'FEDERATED_TRIPARTITE',
    'nodes': <String, dynamic>{
      'conext_core': <String, dynamic>{
        'bunker_type': 'kernel',
        'axis': 'Platform',
      },
      'Smart': <String, dynamic>{'bunker_type': 'hub', 'axis': 'Strategy'},
      'Automa': <String, dynamic>{
        'bunker_type': 'control_plane',
        'axis': 'Operations',
      },
    },
    'jurisdictions': <dynamic>[
      <String, dynamic>{
        'prefix': '/home/opc/code/automa/tools/',
        'owner': 'Automa',
        'class': 'SOURCE',
        'expected_dirty': false,
        'severity': 'HIGH',
      },
      <String, dynamic>{
        'prefix': '/home/opc/code/automa/presets/',
        'owner': 'PO',
        'class': 'GENERATED',
        'generator': 'tools/harvest.sh',
        'expected_dirty': true,
        'baseline': 'content-addressed',
      },
      <String, dynamic>{
        'prefix': '/opt/automa/worktrees/',
        'owner': 'Automa',
        'class': 'EPHEMERAL',
        'ttl_hours': 24,
        'pruner': 'tools/pruner.py',
      },
    ],
    'vocabulary': <String, dynamic>{
      'allowed_task_types': <String>[
        'PURGE',
        'PATCH',
        'AUDIT',
        'SYNC',
        'HARVEST',
        'MIGRATE',
        'FEATURE',
        'HOTFIX',
      ],
    },
    'invariants': <String, dynamic>{
      'I1': 'manifest_digest_unique_and_signed',
      'I2': 'sprint_grammar_qualified_single_writer',
      'I3': 'cryptographic_envelope_on_fleet_bus',
      'I4': 'single_writer_per_domain',
      'I5': 'mandatory_physical_preconditions_on_audit_directives',
    },
  };

  group('GovernanceManifestService — Happy Paths (§4, §6, §48)', () {
    test(
      'HP-01: Handshake ACTIVE en coincidencia exacta 3/3 de digest, versión e invariantes',
      () {
        final GovernanceManifestService service = GovernanceManifestService(
          rawData: mockManifestData,
        );

        final AdmissionHandshakeResult result = service
            .evaluateAdmissionHandshake(
              nodeId: 'Smart',
              incomingManifestDigest: service.manifestDigest,
              schemaVersion: currentSchemaVersion,
              incomingInvariantsHash: service.invariantsHash,
            );

        expect(result.verdict, equals(AdmissionVerdict.active));
        expect(result.mode, equals(AdmissionMode.readWrite));
        expect(result.reason, equals('EXACT_PARITY_VERIFIED'));
        expect(result.nodeId, equals('Smart'));
      },
    );

    test(
      'HP-02: Handshake DEGRADED cuando difiere el digest D* pero coinciden versión e invariantes',
      () {
        final GovernanceManifestService service = GovernanceManifestService(
          rawData: mockManifestData,
        );

        final AdmissionHandshakeResult result = service
            .evaluateAdmissionHandshake(
              nodeId: 'Smart',
              incomingManifestDigest:
                  'sha256:different_drifted_digest_value_123',
              schemaVersion: currentSchemaVersion,
              incomingInvariantsHash: service.invariantsHash,
            );

        expect(result.verdict, equals(AdmissionVerdict.degraded));
        expect(result.mode, equals(AdmissionMode.readOnly));
        expect(result.reason, equals('MANIFEST_DIGEST_DRIFT'));
      },
    );

    test(
      'HP-03: Clasificación semántica de ruta mapeada a regla GENERATED con expected_dirty: true',
      () {
        final GovernanceManifestService service = GovernanceManifestService(
          rawData: mockManifestData,
        );

        final PathClassificationResult result = service.classifyPath(
          '/home/opc/code/automa/presets/foo.json',
        );

        expect(result.matched, isTrue);
        expect(result.owner, equals('PO'));
        expect(result.classification, equals('GENERATED'));
        expect(result.expectedDirty, isTrue);
        expect(result.pruner, isNull);
      },
    );

    test(
      'HP-04: Clasificación semántica de ruta EPHEMERAL con ttl_hours y pruner',
      () {
        final GovernanceManifestService service = GovernanceManifestService(
          rawData: mockManifestData,
        );

        final PathClassificationResult result = service.classifyPath(
          '/opt/automa/worktrees/temp_wt_1',
        );

        expect(result.matched, isTrue);
        expect(result.classification, equals('EPHEMERAL'));
        expect(result.ttlHours, equals(24));
        expect(result.pruner, equals('tools/pruner.py'));
      },
    );

    test(
      'HP-05: Clasificación semántica fallback para ruta no tipada (SOURCE, expectedDirty: false)',
      () {
        final GovernanceManifestService service = GovernanceManifestService(
          rawData: mockManifestData,
        );

        final PathClassificationResult result = service.classifyPath(
          '/home/opc/code/automa/unknown/file.dart',
        );

        expect(result.matched, isFalse);
        expect(result.owner, equals('UNKNOWN'));
        expect(result.classification, equals('SOURCE'));
        expect(result.expectedDirty, isFalse);
        expect(result.severity, equals('HIGH'));
      },
    );
  });

  group(
    'GovernanceManifestService — Sad Paths Mandatorios con throwsA (§4, §6, §48)',
    () {
      test(
        'SP-01 (§6): node_id vacío arroja ManifestModelException con throwsA',
        () {
          final GovernanceManifestService service = GovernanceManifestService(
            rawData: mockManifestData,
          );

          expect(
            () => service.evaluateAdmissionHandshake(
              nodeId: '  ',
              incomingManifestDigest: service.manifestDigest,
              schemaVersion: currentSchemaVersion,
              incomingInvariantsHash: service.invariantsHash,
            ),
            throwsA(
              isA<ManifestModelException>().having(
                (ManifestModelException e) => e.message,
                'message',
                contains('node_id no puede ser nulo o vacío'),
              ),
            ),
          );
        },
      );

      test(
        'SP-02 (§6): Desajuste de versión de esquema retorna veredicto REJECT fail-closed',
        () {
          final GovernanceManifestService service = GovernanceManifestService(
            rawData: mockManifestData,
          );

          final AdmissionHandshakeResult result = service
              .evaluateAdmissionHandshake(
                nodeId: 'Automa',
                incomingManifestDigest: service.manifestDigest,
                schemaVersion: '2.0.0', // incompatible
                incomingInvariantsHash: service.invariantsHash,
              );

          expect(result.verdict, equals(AdmissionVerdict.reject));
          expect(result.mode, equals(AdmissionMode.none));
          expect(result.reason, contains('SCHEMA_MISMATCH'));
        },
      );

      test(
        'SP-03 (§6): Desajuste de invariantes I* retorna veredicto REJECT fail-closed',
        () {
          final GovernanceManifestService service = GovernanceManifestService(
            rawData: mockManifestData,
          );

          final AdmissionHandshakeResult result = service
              .evaluateAdmissionHandshake(
                nodeId: 'Automa',
                incomingManifestDigest: service.manifestDigest,
                schemaVersion: currentSchemaVersion,
                incomingInvariantsHash: 'sha256:corrupted_invariants_hash',
              );

          expect(result.verdict, equals(AdmissionVerdict.reject));
          expect(result.mode, equals(AdmissionMode.none));
          expect(result.reason, equals('INVARIANTS_MISMATCH'));
        },
      );

      test(
        'SP-04 (§6): Constructor sin argumentos arroja ManifestModelException con throwsA',
        () {
          expect(
            () => GovernanceManifestService(),
            throwsA(
              isA<ManifestModelException>().having(
                (ManifestModelException e) => e.message,
                'message',
                contains('Debe proveerse manifest, manifestPath o rawData'),
              ),
            ),
          );
        },
      );

      test(
        'SP-05 (§6): Ruta de manifiesto inexistente arroja ManifestModelException con throwsA',
        () {
          expect(
            () => GovernanceManifestService(
              manifestPath: '/non/existent/manifest.yaml',
            ),
            throwsA(
              isA<ManifestModelException>().having(
                (ManifestModelException e) => e.message,
                'message',
                contains('Manifiesto no encontrado en'),
              ),
            ),
          );
        },
      );
    },
  );
}
