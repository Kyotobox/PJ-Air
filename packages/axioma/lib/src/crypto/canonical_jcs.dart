/// canonical_jcs.dart — Implementación Canónica de JCS (RFC 8785) en Pure Dart (§4, §6, §39, §48).
///
/// Garantiza determinismo estricto de serialización JSON entre Kernel, Smart y Automa:
/// 1. Claves ordenadas lexicográficamente por unidades de código UTF-16.
/// 2. Eliminación absoluta de espacios en blanco superfluos.
/// 3. Normalización de números IEEE 754 (cero negativo normalizado a 0, enteros sin decimal).
/// 4. Escape canónico estricto de cadenas UTF-8.
library;

import 'dart:convert';
import 'package:crypto/crypto.dart' as crypto;

/// Excepción formal arrojada cuando un objeto viola las restricciones de JCS (RFC 8785).
class CanonicalJcsException implements Exception {
  final String message;
  final dynamic offendingValue;

  const CanonicalJcsException(this.message, [this.offendingValue]);

  @override
  String toString() => offendingValue != null
      ? 'CanonicalJcsException: $message (Valor: $offendingValue)'
      : 'CanonicalJcsException: $message';
}

/// Serializa [value] al formato canónico según RFC 8785 (JSON Canonicalization Scheme).
String canonicalJcs(dynamic value) {
  final StringBuffer buffer = StringBuffer();
  _serialize(value, buffer, <dynamic>{});
  return buffer.toString();
}

/// Calcula el hash criptográfico SHA-256 en formato hexadecimal en minúsculas.
String computeSha256(String data) {
  final List<int> bytes = utf8.encode(data);
  return crypto.sha256.convert(bytes).toString();
}

void _serialize(dynamic val, StringBuffer buffer, Set<dynamic> visited) {
  if (val == null) {
    buffer.write('null');
    return;
  }

  if (val is bool) {
    buffer.write(val ? 'true' : 'false');
    return;
  }

  if (val is int) {
    buffer.write(val.toString());
    return;
  }

  if (val is double) {
    if (val.isNaN || val.isInfinite) {
      throw CanonicalJcsException(
        'Números NaN e Infinity están prohibidos en JCS RFC 8785',
        val,
      );
    }
    // Normalizar -0.0 a 0
    if (val == 0.0) {
      buffer.write('0');
      return;
    }
    // Si el double representa un entero exacto (ej. 42.0), serializar como entero sin punto
    if (val.truncateToDouble() == val &&
        !val.toString().toLowerCase().contains('e')) {
      buffer.write(val.toInt().toString());
      return;
    }
    buffer.write(val.toString());
    return;
  }

  if (val is String) {
    _serializeString(val, buffer);
    return;
  }

  if (val is List) {
    if (!visited.add(val)) {
      throw CanonicalJcsException(
        'Referencia circular detectada en lista',
        val,
      );
    }
    buffer.write('[');
    for (int i = 0; i < val.length; i++) {
      if (i > 0) buffer.write(',');
      _serialize(val[i], buffer, visited);
    }
    buffer.write(']');
    visited.remove(val);
    return;
  }

  if (val is Map) {
    if (!visited.add(val)) {
      throw CanonicalJcsException('Referencia circular detectada en mapa', val);
    }
    buffer.write('{');
    // RFC 8785: Orden lexicográfico estricto de claves por UTF-16 code units
    final List<String> sortedKeys = val.keys.map((dynamic k) {
      if (k == null) {
        throw const CanonicalJcsException('Clave nula en objeto JSON');
      }
      return k.toString();
    }).toList()..sort();

    for (int i = 0; i < sortedKeys.length; i++) {
      if (i > 0) buffer.write(',');
      final String k = sortedKeys[i];
      _serializeString(k, buffer);
      buffer.write(':');
      _serialize(val[k], buffer, visited);
    }
    buffer.write('}');
    visited.remove(val);
    return;
  }

  // Soporte para objetos con método toJson()
  try {
    // ignore: avoid_dynamic_calls
    final dynamic jsonVal = (val as dynamic).toJson();
    _serialize(jsonVal, buffer, visited);
    return;
  } catch (_) {
    // INTENTIONAL: Si no tiene toJson(), se lanza CanonicalJcsException.
  }

  throw CanonicalJcsException(
    'Tipo de dato no serializable en JCS RFC 8785',
    val,
  );
}

void _serializeString(String str, StringBuffer buffer) {
  buffer.write('"');
  for (int i = 0; i < str.length; i++) {
    final int codeUnit = str.codeUnitAt(i);
    switch (codeUnit) {
      case 0x22: // "
        buffer.write(r'\"');
        break;
      case 0x5C: // \
        buffer.write(r'\\');
        break;
      case 0x08: // \b
        buffer.write(r'\b');
        break;
      case 0x0C: // \f
        buffer.write(r'\f');
        break;
      case 0x0A: // \n
        buffer.write(r'\n');
        break;
      case 0x0D: // \r
        buffer.write(r'\r');
        break;
      case 0x09: // \t
        buffer.write(r'\t');
        break;
      default:
        if (codeUnit < 0x20) {
          // Caracteres de control U+0000 a U+001F en formato \u00xx
          buffer.write(r'\u');
          buffer.write(codeUnit.toRadixString(16).padLeft(4, '0'));
        } else {
          buffer.writeCharCode(codeUnit);
        }
        break;
    }
  }
  buffer.write('"');
}
