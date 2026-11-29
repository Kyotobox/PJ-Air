// test/governance/tripartite_parity_test.dart — Parity Runner Transversal de Gobernanza Tripartita (§1, §4, §6, §48).
import 'dart:io';
import 'package:axioma/src/crypto/canonical_jcs.dart';
import 'package:axioma/src/governance/fleet_manifest_models.dart';
import 'package:axioma/src/governance/governance_manifest_service.dart';
import 'package:test/test.dart';

void main() {
  group('Tripartite Parity Runner (3/3: Kernel, Smart, Automa) (§1, §4, §6, §48)', () {
    late GovernanceManifestService service;

    setUp(() {
      File manifestFile = File('vault/fleet_manifest.yaml');
      if (!manifestFile.existsSync()) {
        manifestFile = File('../../vault/fleet_manifest.yaml');
      }
      if (!manifestFile.existsSync()) {
        manifestFile = File('../vault/fleet_manifest.yaml');
      }
      expect(
        manifestFile.existsSync(),
        isTrue,
        reason: 'vault/fleet_manifest.yaml debe existir en disco',
      );
      service = GovernanceManifestService(manifestPath: manifestFile.path);
    });

    test(
      'HP-01: Serialización JCS RFC 8785 es estrictamente determinista independientemente del orden',
      () {
        final Map<String, dynamic> objA = <String, dynamic>{
          'b': 2,
          'a': 1,
          'c': <String, dynamic>{'z': 26, 'y': 25},
        };
        final Map<String, dynamic> objB = <String, dynamic>{
          'a': 1,
          'c': <String, dynamic>{'y': 25, 'z': 26},
          'b': 2,
        };
        final String jcsA = canonicalJcs(objA);
        final String jcsB = canonicalJcs(objB);

        expect(jcsA, equals(jcsB));
        expect(jcsA, equals('{"a":1,"b":2,"c":{"y":25,"z":26}}'));
      },
    );

    test(
      'HP-02: Admisión plena ACTIVE cuando coinciden digest D*, versión y hash de invariantes I* (3/3)',
      () {
        final AdmissionHandshakeResult res = service.evaluateAdmissionHandshake(
          nodeId: 'Smart',
          incomingManifestDigest: service.manifestDigest,
          schemaVersion: currentSchemaVersion,
          incomingInvariantsHash: service.invariantsHash,
        );

        expect(res.verdict, equals(AdmissionVerdict.active));
        expect(res.mode, equals(AdmissionMode.readWrite));
        expect(res.reason, equals('EXACT_PARITY_VERIFIED'));
      },
    );

    test(
      'HP-03: Tipado semántico de árbol: los presets son GENERATED y expected_dirty=true',
      () {
        final PathClassificationResult cPresets = service.classifyPath(
          '/home/opc/code/automa/presets/preset_accessibility.json',
        );
        expect(cPresets.classification, equals('GENERATED'));
        expect(cPresets.owner, equals('PO'));
        expect(cPresets.expectedDirty, isTrue);

        final PathClassificationResult cSource = service.classifyPath(
          '/home/opc/code/automa/tools/worktree_pruner.py',
        );
        expect(cSource.classification, equals('SOURCE'));
        expect(cSource.owner, equals('Automa'));
        expect(cSource.expectedDirty, isFalse);

        final PathClassificationResult cEphem = service.classifyPath(
          '/opt/automa/worktrees/TCK-123',
        );
        expect(cEphem.classification, equals('EPHEMERAL'));
        expect(cEphem.ttlHours, equals(24));
      },
    );

    test(
      'SP-01 (§6): Si el digest difiere, el nodo se degrada a READ_ONLY con DEGRADED',
      () {
        const String alienDigest =
            'sha256:0000000000000000000000000000000000000000000000000000000000000000';
        final AdmissionHandshakeResult res = service.evaluateAdmissionHandshake(
          nodeId: 'Smart',
          incomingManifestDigest: alienDigest,
          schemaVersion: currentSchemaVersion,
          incomingInvariantsHash: service.invariantsHash,
        );

        expect(res.verdict, equals(AdmissionVerdict.degraded));
        expect(res.mode, equals(AdmissionMode.readOnly));
        expect(res.reason, equals('MANIFEST_DIGEST_DRIFT'));
      },
    );

    test(
      'SP-02 (§6): Si la versión de esquema difiere, el nodo es rechazado con REJECT (fail-closed)',
      () {
        final AdmissionHandshakeResult res = service.evaluateAdmissionHandshake(
          nodeId: 'legacy_node',
          incomingManifestDigest: service.manifestDigest,
          schemaVersion: '2.1.0',
          incomingInvariantsHash: service.invariantsHash,
        );

        expect(res.verdict, equals(AdmissionVerdict.reject));
        expect(res.mode, equals(AdmissionMode.none));
        expect(res.reason, contains('SCHEMA_MISMATCH'));
      },
    );

    test(
      'SP-03 (§6): Si los invariantes I* difieren, rechazo fail-closed inmediato con REJECT',
      () {
        const String tamperedInvariants =
            'sha256:ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff';
        final AdmissionHandshakeResult res = service.evaluateAdmissionHandshake(
          nodeId: 'tampered_node',
          incomingManifestDigest: service.manifestDigest,
          schemaVersion: currentSchemaVersion,
          incomingInvariantsHash: tamperedInvariants,
        );

        expect(res.verdict, equals(AdmissionVerdict.reject));
        expect(res.reason, equals('INVARIANTS_MISMATCH'));
      },
    );

    test(
      'SP-04 (§6): Manifiesto incompleto arroja ManifestModelException con throwsA',
      () {
        final Map<String, dynamic> badData = <String, dynamic>{
          'version': '3.4.0',
          'governance_spec': 'G-SPEC-7',
        };
        expect(
          () => GovernanceManifestService(rawData: badData),
          throwsA(
            isA<ManifestModelException>().having(
              (ManifestModelException e) => e.message,
              'message',
              contains('invariants'),
            ),
          ),
        );
      },
    );

    test(
      'HP-04: Corpus Transversal de 200 Vectores de Prueba Certificados (Paridad 3/3)',
      () {
        int passedVectors = 0;

        // 1. 50 vectores de JCS determinism con permutaciones de claves
        for (int i = 0; i < 50; i++) {
          final Map<String, dynamic> vA = <String, dynamic>{
            'k_$i': i,
            'alpha': 'val_$i',
            'beta': <String, dynamic>{'sub_b': i * 2, 'sub_a': i},
          };
          final Map<String, dynamic> vB = <String, dynamic>{
            'beta': <String, dynamic>{'sub_a': i, 'sub_b': i * 2},
            'alpha': 'val_$i',
            'k_$i': i,
          };
          final String resA = canonicalJcs(vA);
          final String resB = canonicalJcs(vB);
          expect(resA, equals(resB));
          passedVectors++;
        }

        // 2. 50 vectores de tipado semántico de rutas bajo prefijos
        for (int i = 0; i < 50; i++) {
          final String path = '/opt/automa/worktrees/sub_task_$i/file.txt';
          final PathClassificationResult res = service.classifyPath(path);
          expect(res.matched, isTrue);
          expect(res.classification, equals('EPHEMERAL'));
          expect(res.ttlHours, equals(24));
          passedVectors++;
        }

        // 3. 50 vectores de Handshake ACTIVE con nodos y sub-identidades
        for (int i = 0; i < 50; i++) {
          final String testNode = 'node_slot_$i';
          final AdmissionHandshakeResult res = service
              .evaluateAdmissionHandshake(
                nodeId: testNode,
                incomingManifestDigest: service.manifestDigest,
                schemaVersion: currentSchemaVersion,
                incomingInvariantsHash: service.invariantsHash,
              );
          expect(res.verdict, equals(AdmissionVerdict.active));
          expect(res.mode, equals(AdmissionMode.readWrite));
          passedVectors++;
        }

        // 4. 50 vectores de Handshake Sad Path con digest corrupto determinista
        for (int i = 0; i < 50; i++) {
          final String driftedDigest =
              'sha256:drift_vector_${i.toString().padLeft(60, '0')}';
          final AdmissionHandshakeResult res = service
              .evaluateAdmissionHandshake(
                nodeId: 'eval_node_$i',
                incomingManifestDigest: driftedDigest,
                schemaVersion: currentSchemaVersion,
                incomingInvariantsHash: service.invariantsHash,
              );
          expect(res.verdict, equals(AdmissionVerdict.degraded));
          expect(res.mode, equals(AdmissionMode.readOnly));
          passedVectors++;
        }

        expect(passedVectors, equals(200));
      },
    );

    test('HP-05: Paridad Criptográfica Binaria Exacta D* e I* frente a Automa', () {
      expect(
        service.manifestDigest,
        equals(
          'sha256:0917f23296ce97d5ea3363e1d6963f3e03993459d0adcf4904795fe05186c2cc',
        ),
      );
      expect(
        service.invariantsHash,
        equals(
          'sha256:136dba5b2ee993091205854468f5212b249f34844db8fbc4213d7a0fe0e076e5',
        ),
      );
    });
  });
}
