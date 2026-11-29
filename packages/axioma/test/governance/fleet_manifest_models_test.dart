// test/governance/fleet_manifest_models_test.dart — Suite de Certificación de FleetManifest Models (§4, §6, §39, §48).
import 'package:axioma/src/crypto/canonical_jcs.dart';
import 'package:axioma/src/governance/fleet_manifest_models.dart';
import 'package:test/test.dart';

void main() {
  const String validYamlManifest = '''
version: "3.4.0"
governance_spec: "G-SPEC-7"
topology: "FEDERATED_TRIPARTITE"

nodes:
  conext_core:
    axis: "Platform"
    bunker_type: "kernel"
    jurisdiction:
      - "/home/opc/code/conext_core"
  Automa:
    axis: "Operations"
    bunker_type: "control_plane"
    jurisdiction:
      - "/home/opc/code/automa"

jurisdictions:
  - prefix: "/home/opc/code/automa/tools/"
    owner: "Automa"
    class: "SOURCE"
    expected_dirty: false
    severity: "HIGH"
  - prefix: "/home/opc/code/automa/presets/"
    owner: "PO"
    class: "GENERATED"
    expected_dirty: true
    generator: "tools/harvest.sh"

vocabulary:
  allowed_task_types:
    - "PURGE"
    - "PATCH"

invariants:
  I1: "manifest_digest_unique_and_signed"
  I2: "sprint_grammar_qualified_single_writer"
  I3: "cryptographic_envelope_on_fleet_bus"
  I4: "single_writer_per_domain"
  I5: "mandatory_physical_preconditions_on_audit_directives"
''';

  group('FleetManifest Models — Happy Paths (§4, §6, §48)', () {
    test(
      'HP-01: Parseo de YAML válido y construcción de entidades inmutables',
      () {
        final FleetManifest manifest = FleetManifest.fromSource(
          validYamlManifest,
        );

        expect(manifest.version, equals('3.4.0'));
        expect(manifest.governanceSpec, equals('G-SPEC-7'));
        expect(manifest.topology, equals('FEDERATED_TRIPARTITE'));
        expect(manifest.nodes.length, equals(2));
        expect(manifest.nodes['conext_core']?.axis, equals('Platform'));
        expect(manifest.nodes['conext_core']?.bunkerType, equals('kernel'));
        expect(manifest.invariants.length, equals(5));
        expect(
          manifest.invariants['I1'],
          equals('manifest_digest_unique_and_signed'),
        );
        expect(manifest.jurisdictions.length, equals(2));
        expect(
          manifest.jurisdictions[0].classification,
          equals(JurisdictionClass.source),
        );
        expect(manifest.jurisdictions[0].expectedDirty, isFalse);
        expect(
          manifest.jurisdictions[1].classification,
          equals(JurisdictionClass.generated),
        );
        expect(manifest.jurisdictions[1].expectedDirty, isTrue);
        expect(manifest.jurisdictions[1].generator, equals('tools/harvest.sh'));
        expect(manifest.allowedTaskTypes, contains('PURGE'));
      },
    );

    test(
      'HP-02: Parseo desde Map/JSON directo y compatibilidad con canonicalJcs',
      () {
        final Map<String, dynamic> rawMap = <String, dynamic>{
          'version': '3.4.0',
          'governance_spec': 'G-SPEC-7',
          'topology': 'FEDERATED_TRIPARTITE',
          'invariants': <String, dynamic>{
            'I1': 'v1',
            'I2': 'v2',
            'I3': 'v3',
            'I4': 'v4',
            'I5': 'v5',
          },
          'jurisdictions': <dynamic>[
            <String, dynamic>{
              'prefix': '/foo/',
              'owner': 'Core',
              'class': 'STORAGE',
            },
          ],
        };

        final FleetManifest manifest = FleetManifest.fromMap(rawMap);
        expect(
          manifest.jurisdictions.first.classification,
          equals(JurisdictionClass.storage),
        );

        final String jcs = canonicalJcs(manifest.toJson());
        expect(jcs, contains('"version":"3.4.0"'));
      },
    );
  });

  group('FleetManifest Models — Sad Paths Mandatorios con throwsA (§4, §6, §48)', () {
    test(
      'SP-01 (§6): Fuente vacía arroja ManifestModelException con throwsA',
      () {
        expect(
          () => FleetManifest.fromSource(''),
          throwsA(
            isA<ManifestModelException>().having(
              (ManifestModelException e) => e.message,
              'message',
              contains('no puede estar vacío'),
            ),
          ),
        );
      },
    );

    test(
      'SP-02 (§6): Clave obligatoria ausente arroja ManifestModelException con throwsA',
      () {
        final Map<String, dynamic> incompleteMap = <String, dynamic>{
          'version': '3.4.0',
          'invariants': <String, dynamic>{
            'I1': 'a',
            'I2': 'b',
            'I3': 'c',
            'I4': 'd',
            'I5': 'e',
          },
          // falta governance_spec y jurisdictions
        };
        expect(
          () => FleetManifest.fromMap(incompleteMap),
          throwsA(
            isA<ManifestModelException>().having(
              (ManifestModelException e) => e.message,
              'message',
              contains('Clave obligatoria'),
            ),
          ),
        );
      },
    );

    test(
      'SP-03 (§6): Menos de 5 invariantes nucleares arroja ManifestModelException con throwsA',
      () {
        final Map<String, dynamic> map = <String, dynamic>{
          'version': '3.4.0',
          'governance_spec': 'G-SPEC-7',
          'jurisdictions': <dynamic>[],
          'invariants': <String, dynamic>{'I1': 'v1', 'I2': 'v2'},
        };
        expect(
          () => FleetManifest.fromMap(map),
          throwsA(
            isA<ManifestModelException>().having(
              (ManifestModelException e) => e.message,
              'message',
              contains('al menos los 5 invariantes nucleares'),
            ),
          ),
        );
      },
    );

    test(
      'SP-04 (§6): Formato no válido arroja ManifestModelException con throwsA',
      () {
        expect(
          () => FleetManifest.fromSource('- item1\n- item2'),
          throwsA(
            isA<ManifestModelException>().having(
              (ManifestModelException e) => e.message,
              'message',
              contains('manifiesto debe ser un mapa/objeto raíz'),
            ),
          ),
        );
      },
    );
  });
}
