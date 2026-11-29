// 🎯 SprintPromotionEngine Tests — Auto-Promoción de Sprints Zombie (§4, §6, §39, §48, §51)

import 'dart:io';
import 'package:test/test.dart';
import 'package:axioma/src/governance/sprint_promotion_engine.dart';

void main() {
  group('TASK-N184-02: SprintPromotionEngine Tests (§6, §48, §51)', () {
    test(
      'Happy Path: Auto-promueve de sprint vacío o reconciliado al siguiente sprint PLANNED',
      () {
        final Map<String, dynamic> backlog = <String, dynamic>{
          'current_sprint': 'S17',
          'active_sprint': null,
          'sprints': <Map<String, Object>>[
            <String, Object>{
              'id': 'S17',
              'name': 'Sprint S17: [RECONCILED]',
              'status': 'IN_PROGRESS',
              'tasks': <dynamic>[],
            },
            <String, Object>{
              'id': 'S18',
              'name': 'Sprint S18: Studio Migration',
              'status': 'PLANNED',
              'goal': 'Portar Chromium desde levita',
              'tasks': <Map<String, String>>[
                <String, String>{
                  'id': 'TASK-S18-01',
                  'title': 'Portar Chromium',
                  'status': 'PLANNED',
                },
              ],
            },
          ],
        };

        final SprintPromotionResult result =
            SprintPromotionEngine.evaluateAndPromote(backlogData: backlog);

        expect(result.promoted, isTrue);
        expect(result.previousSprintId, equals('S17'));
        expect(result.activeSprintId, equals('S18'));
        expect(result.firstTaskId, equals('TASK-S18-01'));
        expect(backlog['active_sprint'], equals('S18'));
        expect(backlog['current_sprint'], equals('S18'));
        expect(backlog['current_task'], equals('TASK-S18-01'));

        final Map<String, dynamic> s17 =
            (backlog['sprints'] as List)[0] as Map<String, dynamic>;
        final Map<String, dynamic> s18 =
            (backlog['sprints'] as List)[1] as Map<String, dynamic>;
        expect(s17['status'], equals('COMPLETED'));
        expect(s18['status'], equals('ACTIVE'));
      },
    );

    test(
      'Happy Path: No promueve si el sprint actual ya tiene tareas activas pendientes',
      () {
        final Map<String, dynamic> backlog = <String, dynamic>{
          'current_sprint': 'S18',
          'sprints': <Map<String, Object>>[
            <String, Object>{
              'id': 'S18',
              'status': 'ACTIVE',
              'tasks': <Map<String, String>>[
                <String, String>{'id': 'TASK-S18-01', 'status': 'IN_PROGRESS'},
              ],
            },
          ],
        };

        final SprintPromotionResult result =
            SprintPromotionEngine.evaluateAndPromote(backlogData: backlog);

        expect(result.promoted, isFalse);
        expect(result.activeSprintId, equals('S18'));
        expect(result.message, contains('cuenta con tareas activas'));
      },
    );

    test('Happy Path: Sincroniza task.md al promover de sprint', () {
      final Directory tempDir = Directory.systemTemp.createTempSync(
        'promotion_test_',
      );
      try {
        final File taskMd = File('${tempDir.path}/task.md');
        final Map<String, dynamic> backlog = <String, dynamic>{
          'current_sprint': 'S17',
          'sprints': <Map<String, Object>>[
            <String, Object>{
              'id': 'S17',
              'status': 'COMPLETED',
              'tasks': <dynamic>[],
            },
            <String, Object>{
              'id': 'S18',
              'name': 'Studio S18',
              'status': 'PLANNED',
              'goal': 'Migrar componentes',
              'tasks': <Map<String, String>>[
                <String, String>{
                  'id': 'TASK-01',
                  'title': 'Hacer algo',
                  'status': 'PLANNED',
                },
              ],
            },
          ],
        };

        final SprintPromotionResult result =
            SprintPromotionEngine.evaluateAndPromote(
              backlogData: backlog,
              taskMdFile: taskMd,
            );

        expect(result.promoted, isTrue);
        expect(taskMd.existsSync(), isTrue);
        final String content = taskMd.readAsStringSync();
        expect(content, contains('# SPRINT S18 - Studio S18'));
        expect(content, contains('- [ ] **TASK-01**: Hacer algo'));
      } finally {
        tempDir.deleteSync(recursive: true);
      }
    });

    test(
      'Sad Path: lanza NoActionableSprintsException si no existen sprints en el backlog',
      () {
        final Map<String, dynamic> backlog = <String, dynamic>{
          'current_sprint': null,
          'sprints': <dynamic>[],
        };

        expect(
          () => SprintPromotionEngine.evaluateAndPromote(
            backlogData: backlog,
            throwOnEmpty: true,
          ),
          throwsA(isA<NoActionableSprintsException>()),
        );
      },
    );

    test(
      'Sad Path: lanza NoActionableSprintsException si todos los sprints futuros están completados',
      () {
        final Map<String, dynamic> backlog = <String, dynamic>{
          'current_sprint': 'S17',
          'sprints': <Map<String, Object>>[
            <String, Object>{
              'id': 'S17',
              'status': 'COMPLETED',
              'tasks': <dynamic>[],
            },
            <String, Object>{
              'id': 'S18',
              'status': 'COMPLETED',
              'tasks': <Map<String, String>>[
                <String, String>{'id': 'T1', 'status': 'DONE'},
              ],
            },
          ],
        };

        expect(
          () => SprintPromotionEngine.evaluateAndPromote(
            backlogData: backlog,
            throwOnEmpty: true,
          ),
          throwsA(isA<NoActionableSprintsException>()),
        );
      },
    );
  });
}
