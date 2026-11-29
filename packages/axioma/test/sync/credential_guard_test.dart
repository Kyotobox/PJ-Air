/// credential_guard_test.dart — Suite Física de Pruebas para CredentialGuard (§4, §6, §39).
library;

import 'dart:io' as io;
import 'package:axioma/axioma.dart';
import 'package:path/path.dart' as p;
import 'package:test/test.dart';

void main() {
  group('CredentialGuard Suite Física (§4, §6, §39)', () {
    late io.Directory tempDir;
    late CredentialGuard guard;

    setUp(() {
      tempDir = io.Directory.systemTemp.createTempSync(
        'credential_guard_test_',
      );
      guard = CredentialGuard();
    });

    tearDown(() {
      if (tempDir.existsSync()) {
        tempDir.deleteSync(recursive: true);
      }
    });

    test(
      'Happy Path: Resolución de ruta con APPDATA en Windows y XDG en POSIX',
      () {
        final CredentialGuard winGuard = CredentialGuard(
          platformGuard: PlatformGuard(platform: SupportedPlatform.windows),
        );
        final String winPath = winGuard.resolveConfigPath(
          environment: <String, String>{r'APPDATA': r'C:\MockAppData'},
        );
        expect(winPath, equals(r'C:\MockAppData\rclone\rclone.conf'));

        final CredentialGuard posixGuard = CredentialGuard(
          platformGuard: PlatformGuard(platform: SupportedPlatform.linux),
        );
        final String posixPath = posixGuard.resolveConfigPath(
          environment: <String, String>{'XDG_CONFIG_HOME': '/etc/xdg'},
        );
        expect(posixPath, equals('/etc/xdg/rclone/rclone.conf'));
      },
    );

    test(
      'Happy Path: Valida exitosamente rclone.conf real con sección de remoto',
      () {
        final io.File confFile = io.File(p.join(tempDir.path, 'rclone.conf'));
        confFile.writeAsStringSync('''
[gdrive_origen]
type = drive
client_id = fake_id.apps.googleusercontent.com
token = {"access_token":"super_secret_token"}

[s3_backup]
type = s3
provider = AWS
''');

        final CredentialValidationResult result = guard.validateCredentials(
          explicitPath: confFile.path,
          expectedRemote: 'gdrive_origen:',
        );

        expect(result.isValid, isTrue);
        expect(result.configPath, equals(confFile.path));
        expect(
          result.detectedRemotes,
          containsAll(<String>['gdrive_origen', 's3_backup']),
        );
      },
    );

    test(
      'Happy Path: Sanitiza argv eliminando secretos y tokens de línea de comandos',
      () {
        final List<String> argv = <String>[
          'copy',
          'remote:data',
          'local:data',
          '--drive-token=secret_oauth_token',
          '--password',
          'super_secret_pass',
          '--normal-flag',
        ];

        final List<String> sanitized = guard.sanitizeArgv(argv);

        expect(sanitized, contains('--drive-token=[MASKED]'));
        expect(sanitized, contains('--password'));
        expect(sanitized, contains('[MASKED]'));
        expect(sanitized, contains('--normal-flag'));
        expect(sanitized, isNot(contains('secret_oauth_token')));
        expect(sanitized, isNot(contains('super_secret_pass')));
      },
    );

    test(
      'Sad Path 1 (§6): Archivo inexistente dispara RcloneCredentialsException',
      () {
        final String nonExistentPath = p.join(
          tempDir.path,
          'non_existent.conf',
        );

        expect(
          () => guard.validateCredentials(
            explicitPath: nonExistentPath,
            expectedRemote: 'gdrive_origen',
          ),
          throwsA(
            isA<RcloneCredentialsException>().having(
              (RcloneCredentialsException e) => e.configPath,
              'configPath',
              equals(nonExistentPath),
            ),
          ),
        );
      },
    );

    test(
      'Sad Path 2 (§6): Archivo vacío (0 bytes) dispara RcloneCredentialsException',
      () {
        final io.File emptyFile = io.File(p.join(tempDir.path, 'empty.conf'));
        emptyFile.writeAsStringSync('');

        expect(
          () => guard.validateCredentials(
            explicitPath: emptyFile.path,
            expectedRemote: 'gdrive_origen',
          ),
          throwsA(
            isA<RcloneCredentialsException>().having(
              (RcloneCredentialsException e) => e.message,
              'message',
              contains('se encuentra vacío'),
            ),
          ),
        );
      },
    );

    test(
      'Sad Path 3 (§6): Falta de sección de remoto requerido dispara RcloneCredentialsException',
      () {
        final io.File confFile = io.File(
          p.join(tempDir.path, 'incomplete.conf'),
        );
        confFile.writeAsStringSync('''
[other_remote]
type = local
''');

        expect(
          () => guard.validateCredentials(
            explicitPath: confFile.path,
            expectedRemote: 'gdrive_origen:',
          ),
          throwsA(
            isA<RcloneCredentialsException>().having(
              (RcloneCredentialsException e) => e.message,
              'message',
              contains(
                'no contiene la sección de configuración para el remoto [gdrive_origen]',
              ),
            ),
          ),
        );
      },
    );
  });
}
