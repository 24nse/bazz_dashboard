import 'package:jaspr/dom.dart';
import 'package:jaspr/jaspr.dart';
import 'package:jaspr_riverpod/jaspr_riverpod.dart';
import 'package:web/web.dart' as web;

import '../services/operator_session.dart';

class OperatorGate extends StatelessComponent {
  const OperatorGate(this.session, {super.key});

  final SessionState session;

  @override
  Component build(BuildContext context) {
    final controller = context.read(sessionProvider.notifier);
    final access = session.access;
    const field =
        'w-full h-11 rounded-xl border-surface-container-high bg-surface-container-low focus:ring-primary text-on-surface';
    const action = 'w-full h-11 rounded-full bg-primary text-on-primary font-bold hover:bg-primary-container';
    return main_(
      id: 'operator-gate',
      classes: 'w-full h-full flex items-center justify-center bg-background font-body-md p-6',
      [
        div(
          classes:
              'w-full max-w-md max-h-full overflow-y-auto p-8 rounded-2xl shadow-sm bg-surface-container-lowest space-y-5',
          [
            div(classes: 'flex items-center gap-3', [
              span(classes: 'material-symbols-outlined bg-primary text-on-primary p-3 rounded-xl', [
                Component.text('shopping_bag'),
              ]),
              h1(classes: 'text-headline-sm font-headline-sm font-bold', [Component.text('متجر نبض')]),
            ]),
            if (session.message != null)
              p(
                id: 'session-message',
                classes: 'text-error',
                attributes: {'role': 'alert'},
                [Component.text(session.message!)],
              ),
            if (session.phase == SessionPhase.checking)
              p(
                id: 'session-checking',
                attributes: {'role': 'status'},
                [Component.text('جارٍ التحقق من الجلسة…')],
              )
            else if (session.phase == SessionPhase.login)
              form(
                id: 'login-form',
                classes: 'space-y-4',
                events: {
                  'submit': (event) {
                    event.preventDefault();
                    String value(String id) =>
                        (web.document.getElementById(id) as web.HTMLInputElement).value;
                    controller.login(value('login-email'), value('login-password'));
                  },
                },
                [
                  h2(classes: 'font-bold text-on-surface', [Component.text('تسجيل الدخول إلى لوحة الإدارة')]),
                  for (final password in [false, true])
                    label(classes: 'block space-y-2', [
                      span(classes: 'text-body-sm', [
                        Component.text(password ? 'كلمة المرور' : 'البريد الإلكتروني'),
                      ]),
                      input(
                        id: password ? 'login-password' : 'login-email',
                        classes: field,
                        type: password ? InputType.password : InputType.email,
                        attributes: {
                          'required': '',
                          'dir': 'ltr',
                          'autocomplete': password ? 'current-password' : 'username',
                        },
                      ),
                    ]),
                  button(id: 'login-submit', type: ButtonType.submit, classes: action, [
                    Component.text('تسجيل الدخول'),
                  ]),
                ],
              )
            else ...[
              if (session.phase == SessionPhase.choose && access != null) ...[
                h2(id: 'choose-store', classes: 'font-bold', [Component.text('اختر متجراً للإدارة')]),
                if (access.admin)
                  button(classes: action, onClick: () => controller.selectStore(null), [
                    Component.text('جميع المتاجر'),
                  ]),
                for (final store in access.stores)
                  button(
                    classes: action,
                    attributes: {'data-store': store.id},
                    onClick: () => controller.selectStore(store.id),
                    [Component.text(store.name)],
                  ),
              ] else if (session.phase == SessionPhase.denied)
                p(id: 'access-denied', classes: 'text-error', [
                  Component.text('لا يملك هذا الحساب صلاحية الدخول إلى لوحة الإدارة'),
                ])
              else ...[
                p(id: 'session-unavailable', [Component.text('تعذر التحقق من صلاحية الجلسة')]),
                button(classes: action, onClick: () => web.window.location.reload(), [
                  Component.text('إعادة المحاولة'),
                ]),
              ],
              button(
                id: 'logout',
                classes: 'w-full text-primary font-bold',
                onClick: () => controller.logout(),
                [Component.text('تسجيل الخروج')],
              ),
            ],
          ],
        ),
      ],
    );
  }
}
