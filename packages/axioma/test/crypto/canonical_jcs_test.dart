// test/crypto/canonical_jcs_test.dart — Suite de Certificación JCS RFC 8785 (§4, §6, §39, §48).
import 'package:axioma/src/crypto/canonical_jcs.dart';
import 'package:test/test.dart';

class _UnsupportedType {}

void main() {
  group('Canonical JCS (RFC 8785) — Happy Paths (§4, §6, §48)', () {
    test(
      'HP-01: Determinismo de ordenación lexicográfica independiente del orden de inserción',
      () {
        final Map<String, dynamic> mapA = <String, dynamic>{
          'b': 2,
          'a': 1,
          'c': <String, dynamic>{'z': 26, 'y': 25},
        };
        final Map<String, dynamic> mapB = <String, dynamic>{
          'a': 1,
          'c': <String, dynamic>{'y': 25, 'z': 26},
          'b': 2,
        };

        final String jcsA = canonicalJcs(mapA);
        final String jcsB = canonicalJcs(mapB);

        expect(jcsA, equals(jcsB));
        expect(jcsA, equals('{"a":1,"b":2,"c":{"y":25,"z":26}}'));
      },
    );

    test('HP-02: Normalización de números IEEE 754 y enteros', () {
      expect(canonicalJcs(0), equals('0'));
      expect(canonicalJcs(-0.0), equals('0'));
      expect(canonicalJcs(0.0), equals('0'));
      expect(canonicalJcs(42), equals('42'));
      expect(canonicalJcs(42.0), equals('42'));
      expect(canonicalJcs(3.14159), equals('3.14159'));
    });

    test(
      'HP-03: Primitivos booleanos, nulos y cadenas con caracteres de escape',
      () {
        expect(canonicalJcs(true), equals('true'));
        expect(canonicalJcs(false), equals('false'));
        expect(canonicalJcs(null), equals('null'));
        expect(
          canonicalJcs('hello "world"\n\t\\'),
          equals(r'"hello \"world\"\n\t\\"'),
        );
        // Carácter de control U+0001
        expect(canonicalJcs(String.fromCharCode(1)), equals(r'"\u0001"'));
      },
    );

    test(
      'HP-04: Determinismo en listas y estructuras heterogéneas anidadas',
      () {
        final List<dynamic> list = <dynamic>[
          3,
          <String, dynamic>{'beta': false, 'alpha': null},
          'text',
        ];
        expect(
          canonicalJcs(list),
          equals('[3,{"alpha":null,"beta":false},"text"]'),
        );
      },
    );

    test(
      'HP-05: Cálculo de digest SHA-256 criptográfico con paridad exacta',
      () {
        final Map<String, dynamic> obj = <String, dynamic>{
          'foo': 'bar',
          'baz': 123,
        };
        final String jcs = canonicalJcs(obj);
        expect(jcs, equals('{"baz":123,"foo":"bar"}'));

        final String hash = computeSha256(jcs);
        expect(
          hash,
          equals(
            'fdf216617c29ad5894de2528e51f783392a864c38ab4d0411a0ac59435621afd',
          ),
        );
      },
    );
  });

  group(
    'Canonical JCS (RFC 8785) — Sad Paths Mandatorios con throwsA (§4, §6, §48)',
    () {
      test(
        'SP-01 (§6): double.nan arroja CanonicalJcsException con throwsA',
        () {
          expect(
            () => canonicalJcs(double.nan),
            throwsA(
              isA<CanonicalJcsException>().having(
                (CanonicalJcsException e) => e.message,
                'message',
                contains('NaN'),
              ),
            ),
          );
        },
      );

      test(
        'SP-02 (§6): double.infinity arroja CanonicalJcsException con throwsA',
        () {
          expect(
            () => canonicalJcs(double.infinity),
            throwsA(
              isA<CanonicalJcsException>().having(
                (CanonicalJcsException e) => e.message,
                'message',
                contains('Infinity'),
              ),
            ),
          );
        },
      );

      test(
        'SP-03 (§6): Referencia circular en Map arroja CanonicalJcsException con throwsA',
        () {
          final Map<String, dynamic> map = <String, dynamic>{'key': 'val'};
          map['self'] = map;
          expect(
            () => canonicalJcs(map),
            throwsA(
              isA<CanonicalJcsException>().having(
                (CanonicalJcsException e) => e.message,
                'message',
                contains('Referencia circular'),
              ),
            ),
          );
        },
      );

      test(
        'SP-04 (§6): Referencia circular en List arroja CanonicalJcsException con throwsA',
        () {
          final List<dynamic> list = <dynamic>[1, 2];
          list.add(list);
          expect(
            () => canonicalJcs(list),
            throwsA(
              isA<CanonicalJcsException>().having(
                (CanonicalJcsException e) => e.message,
                'message',
                contains('Referencia circular'),
              ),
            ),
          );
        },
      );

      test(
        'SP-05 (§6): Objeto no serializable sin toJson() arroja CanonicalJcsException con throwsA',
        () {
          expect(
            () => canonicalJcs(_UnsupportedType()),
            throwsA(
              isA<CanonicalJcsException>().having(
                (CanonicalJcsException e) => e.message,
                'message',
                contains('Tipo de dato no serializable'),
              ),
            ),
          );
        },
      );
    },
  );
}
