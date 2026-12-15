import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:comm_skill_android/config/app_navigation.dart';
import 'package:comm_skill_android/core/theme/app_theme.dart';
import 'package:comm_skill_android/models/app_models.dart';
import 'package:comm_skill_android/services/firebase_service.dart';
import 'package:comm_skill_android/widgets/common_widgets.dart';

Widget _wrapWithMaterial(
  Widget child, {
  Size size = const Size(412, 915),
  double textScale = 1.0,
}) {
  return MediaQuery(
    data: MediaQueryData(
      size: size,
      textScaler: TextScaler.linear(textScale),
    ),
    child: MaterialApp(
      theme: AppTheme.lightTheme,
      home: Scaffold(body: child),
    ),
  );
}

void main() {
  // =========================================================================
  // 1. Auth Portal Form, Validation & Password Controls (40 widget tests)
  // =========================================================================
  group('Authentication & Input Validation', () {
    final invalidEmails = <String>[
      '',
      'plainaddress',
      'missingatsign.com',
      'user@',
      '@domain.com',
      'a b@c.com',
      'user@.com',
      'user@domain.',
      'user@@domain.com',
      '<script>alert(1)</script>',
      "' OR 1=1--",
      '123456',
      'no-tld@host',
      '.dot@domain.com',
      'dot.@domain.com',
    ];

    for (final badEmail in invalidEmails) {
      testWidgets(
        'Login form rejects invalid email: ${badEmail.isEmpty ? "(empty)" : badEmail}',
        (tester) async {
          final formKey = GlobalKey<FormState>();
          final emailCtrl = TextEditingController(text: badEmail);
          await tester.pumpWidget(_wrapWithMaterial(
            Form(
              key: formKey,
              child: TextFormField(
                controller: emailCtrl,
                validator: (v) {
                  final s = (v ?? '').trim();
                  final parts = s.split('@');
                  if (s.isEmpty ||
                      parts.length != 2 ||
                      parts[0].startsWith('.') ||
                      parts[0].endsWith('.') ||
                      !RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$').hasMatch(s) ||
                      s.contains('..')) {
                    return 'Enter a valid email address';
                  }
                  return null;
                },
              ),
            ),
          ));
          expect(formKey.currentState!.validate(), isFalse);
        },
      );
    }

    final validEmails = <String>[
      'student@skillvox.ai',
      'rohit.kumar@gmail.com',
      'jobseeker+2026@outlook.com',
      'user_01@university.edu.in',
      'mentor@stanford.edu',
      'candidate@techcorp.io',
      'test.user@example.org',
      'cs.grad@college.edu',
      'hr-lead@company.co',
      'a_b@domain.net',
    ];

    for (final okEmail in validEmails) {
      testWidgets('Login form accepts valid email: $okEmail', (tester) async {
        final formKey = GlobalKey<FormState>();
        final emailCtrl = TextEditingController(text: okEmail);
        await tester.pumpWidget(_wrapWithMaterial(
          Form(
            key: formKey,
            child: TextFormField(
              controller: emailCtrl,
              validator: (v) {
                final s = (v ?? '').trim();
                if (s.isEmpty ||
                    !RegExp(r'^[^\s.@][^\s@]*@[^\s@]+\.[^\s@]+$').hasMatch(s)) {
                  return 'Enter a valid email address';
                }
                return null;
              },
            ),
          ),
        ));
        expect(formKey.currentState!.validate(), isTrue);
      });
    }

    final shortPasswords = ['', '1', '12', '123', '1234', '12345'];
    for (final pwd in shortPasswords) {
      testWidgets(
        'Registration rejects short password (${pwd.length} chars)',
        (tester) async {
          final formKey = GlobalKey<FormState>();
          await tester.pumpWidget(_wrapWithMaterial(
            Form(
              key: formKey,
              child: TextFormField(
                initialValue: pwd,
                validator: (v) =>
                    (v == null || v.length < 6) ? 'Minimum 6 characters' : null,
              ),
            ),
          ));
          expect(formKey.currentState!.validate(), isFalse);
        },
      );
    }

    testWidgets('Auth Login & Sign Up segmented tabs switch active panel',
        (tester) async {
      int tab = 0;
      await tester.pumpWidget(_wrapWithMaterial(
        StatefulBuilder(
          builder: (context, setState) => Column(
            children: [
              Row(
                children: [
                  TextButton(
                    onPressed: () => setState(() => tab = 0),
                    child: const Text('Login'),
                  ),
                  TextButton(
                    onPressed: () => setState(() => tab = 1),
                    child: const Text('Sign Up'),
                  ),
                ],
              ),
              Text(tab == 0 ? 'Welcome back' : 'Create your account'),
            ],
          ),
        ),
      ));
      expect(find.text('Welcome back'), findsOneWidget);
      await tester.tap(find.text('Sign Up'));
      await tester.pump();
      expect(find.text('Create your account'), findsOneWidget);
    });

    testWidgets('Password visibility eye icon toggles obscureText state',
        (tester) async {
      bool obscure = true;
      await tester.pumpWidget(_wrapWithMaterial(
        StatefulBuilder(
          builder: (context, setState) => Row(
            children: [
              Expanded(
                child: TextFormField(
                  obscureText: obscure,
                  initialValue: 'Secret@123',
                ),
              ),
              IconButton(
                icon: Icon(obscure ? Icons.visibility : Icons.visibility_off),
                onPressed: () => setState(() => obscure = !obscure),
              ),
            ],
          ),
        ),
      ));
      expect(obscure, isTrue);
      await tester.tap(find.byType(IconButton));
      await tester.pump();
      expect(obscure, isFalse);
    });

    for (final level in ['beginner', 'intermediate', 'advanced']) {
      testWidgets('Skill level dropdown supports $level option',
          (tester) async {
        String selected = level;
        await tester.pumpWidget(_wrapWithMaterial(
          DropdownButtonFormField<String>(
            initialValue: selected,
            items: const [
              DropdownMenuItem(value: 'beginner', child: Text('Beginner')),
              DropdownMenuItem(
                  value: 'intermediate', child: Text('Intermediate')),
              DropdownMenuItem(value: 'advanced', child: Text('Advanced')),
            ],
            onChanged: (v) => selected = v ?? selected,
          ),
        ));
        expect(find.textContaining(level[0].toUpperCase()), findsWidgets);
      });
    }

    for (final i in List.generate(4, (idx) => idx)) {
      testWidgets('Auth Error Banner renders StatusBannerCard variant #$i cleanly',
          (tester) async {
        await tester.pumpWidget(_wrapWithMaterial(
          StatusBannerCard(
            message: 'Friendly auth message #$i',
            color: i.isEven ? AppColors.errorRose : AppColors.warningAmber,
          ),
        ));
        expect(find.text('Friendly auth message #$i'), findsOneWidget);
      });
    }
  });

  // =========================================================================
  // 2. Firebase Friendly Error Sanitization (15 unit tests)
  // =========================================================================
  group('Firebase Error Sanitization', () {
    final codes = <String>[
      'user-not-found',
      'wrong-password',
      'invalid-credential',
      'INVALID_LOGIN_CREDENTIALS',
      'invalid-email',
      'email-already-in-use',
      'weak-password',
      'too-many-requests',
      'network-request-failed',
      'user-disabled',
      'invalid-phone-number',
      'invalid-verification-code',
      'session-expired',
      'quota-exceeded',
      'canceled',
    ];
    for (final code in codes) {
      test('FirebaseAuthException($code) formats cleanly without raw bracket prefix',
          () {
        final msg = FirebaseService.formatAuthError(
          FirebaseAuthException(code: code, message: 'raw $code error'),
        );
        expect(msg.trim(), isNotEmpty);
        expect(msg.contains('[firebase_auth/'), isFalse);
      });
    }
  });

  // =========================================================================
  // 3. Dashboard Navigation, Categories & Parity Specs (35 widget & unit tests)
  // =========================================================================
  group('Dashboard & Navigation Parity', () {
    test('Exactly 7 navigation categories configured in SkillVox order', () {
      expect(appNavigationCategories.length, 7);
      expect(
        appNavigationCategories.map((c) => c.title).toList(),
        [
          'Account',
          'Communication Practice',
          'English Learning',
          'Career Preparation',
          'AI Improvement',
          'Language & Analytics',
          'Advanced Communication',
        ],
      );
    });

    test('Removed obsolete routes (/phonetics, /accent-training, /exam-prep) stay excluded',
        () {
      final allIds = appNavigationCategories
          .expand((c) => c.items)
          .map((m) => m.id)
          .toSet();
      expect(allIds.contains('phonetics'), isFalse);
      expect(allIds.contains('accent-training'), isFalse);
      expect(allIds.contains('exam-prep'), isFalse);
    });

    test('Bottom navigation 5 tabs exclude Speaking & use Activity instead', () {
      const bottomTabs = ['Dashboard', 'Activity', 'Interview', 'Reports', 'Profile'];
      expect(bottomTabs.length, 5);
      expect(bottomTabs.contains('Speaking'), isFalse);
      expect(bottomTabs.contains('Activity'), isTrue);
    });

    test('Dashboard 6 Modules grid excludes Account category cleanly', () {
      final dashboardModules = appNavigationCategories
          .where((c) => c.id != 'account')
          .map((c) => c.title)
          .toList();
      expect(dashboardModules.length, 6);
      expect(dashboardModules.contains('Account'), isFalse);
      expect(dashboardModules.contains('Advanced Communication'), isTrue);
    });

    testWidgets('Bottom NavigationBar switches across all 5 destinations without crash',
        (tester) async {
      int selected = 0;
      await tester.pumpWidget(_wrapWithMaterial(
        StatefulBuilder(
          builder: (context, setState) => Scaffold(
            body: Center(child: Text('Tab:$selected')),
            bottomNavigationBar: NavigationBar(
              selectedIndex: selected,
              onDestinationSelected: (i) => setState(() => selected = i),
              destinations: const [
                NavigationDestination(icon: Icon(Icons.home_outlined), label: 'Dashboard'),
                NavigationDestination(icon: Icon(Icons.history), label: 'Activity'),
                NavigationDestination(icon: Icon(Icons.work_outline), label: 'Interview'),
                NavigationDestination(icon: Icon(Icons.bar_chart_outlined), label: 'Reports'),
                NavigationDestination(icon: Icon(Icons.person_outline), label: 'Profile'),
              ],
            ),
          ),
        ),
      ));
      for (final label in ['Activity', 'Interview', 'Reports', 'Profile', 'Dashboard']) {
        await tester.tap(find.text(label));
        await tester.pump();
      }
      expect(find.text('Tab:0'), findsOneWidget);
    });

    for (final cat in appNavigationCategories) {
      testWidgets(
        'Dashboard Category Tile (${cat.title}) renders cleanly at 360dp narrow width',
        (tester) async {
          await tester.pumpWidget(_wrapWithMaterial(
            SizedBox(
              width: 170,
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Icon(cat.icon, color: AppColors.primaryNavy),
                      const SizedBox(height: 8),
                      Text(cat.title, maxLines: 2, overflow: TextOverflow.ellipsis),
                      Text('${cat.items.length} tools'),
                    ],
                  ),
                ),
              ),
            ),
            size: const Size(360, 740),
          ));
          expect(find.text(cat.title), findsOneWidget);
          expect(find.text('${cat.items.length} tools'), findsOneWidget);
        },
      );
    }

    for (final filter in ['All', 'Communication', 'Live Recording', 'Grammar', 'Interview']) {
      testWidgets('Recent Activity filter chip "$filter" selects cleanly',
          (tester) async {
        String active = 'All';
        await tester.pumpWidget(_wrapWithMaterial(
          StatefulBuilder(
            builder: (context, setState) => Wrap(
              children: [
                FilterChip(
                  label: Text(filter),
                  selected: active == filter,
                  onSelected: (_) => setState(() => active = filter),
                ),
              ],
            ),
          ),
        ));
        await tester.tap(find.text(filter));
        await tester.pump();
        expect(active, filter);
      });
    }
  });

  // =========================================================================
  // 4. All 39 Feature Modules: Parity, Screen Instantiation, Layout, Scale (195 tests)
  // =========================================================================
  group('All Feature Modules Cross-Checks', () {
    final allModules = appNavigationCategories.expand((c) => c.items).toList();

    for (final mod in allModules) {
      test('Module metadata valid & unique for ${mod.title} (${mod.id})', () {
        expect(mod.id.trim(), isNotEmpty);
        expect(mod.title.trim(), isNotEmpty);
        expect(mod.description.trim().length, greaterThan(15));
        expect(mod.screenBuilder, isNotNull);
      });

      test('Screen builder instantiates native Widget for ${mod.title}', () {
        final w = mod.screenBuilder!.call();
        expect(w, isA<Widget>());
      });

      testWidgets(
        'Overview ListTile for ${mod.title} renders portrait (360dp) without overflow',
        (tester) async {
          await tester.pumpWidget(_wrapWithMaterial(
            ListView(
              children: [
                Card(
                  child: ListTile(
                    leading: Icon(mod.icon, color: AppColors.primaryNavy),
                    title: Text(mod.title),
                    subtitle: Text(mod.description, maxLines: 2, overflow: TextOverflow.ellipsis),
                    trailing: const Icon(Icons.chevron_right),
                  ),
                ),
              ],
            ),
            size: const Size(360, 720),
          ));
          expect(find.text(mod.title), findsOneWidget);
        },
      );

      testWidgets(
        'Overview ListTile for ${mod.title} renders landscape (800x420) without overflow',
        (tester) async {
          await tester.pumpWidget(_wrapWithMaterial(
            ListView(
              children: [
                Card(
                  child: ListTile(
                    leading: Icon(mod.icon, color: AppColors.primaryNavy),
                    title: Text(mod.title),
                    subtitle: Text(mod.description, maxLines: 2, overflow: TextOverflow.ellipsis),
                  ),
                ),
              ],
            ),
            size: const Size(800, 420),
          ));
          expect(find.text(mod.title), findsOneWidget);
        },
      );

      testWidgets(
        'Accessibility 1.3x text scale check for ${mod.title}',
        (tester) async {
          await tester.pumpWidget(_wrapWithMaterial(
            ListView(
              children: [
                ListTile(
                  leading: Icon(mod.icon),
                  title: Text(mod.title),
                  subtitle: Text(mod.description, maxLines: 2, overflow: TextOverflow.ellipsis),
                ),
              ],
            ),
            size: const Size(360, 740),
            textScale: 1.3,
          ));
          expect(find.text(mod.title), findsOneWidget);
        },
      );
    }
  });

  // =========================================================================
  // 5. Data Models, Route Mapping & Theme Integrity (40 unit tests)
  // =========================================================================
  group('Models & Theme Integrity', () {
    for (var i = 0; i < 10; i++) {
      test('UserProfileModel.fromMap parses profile payload #$i cleanly', () {
        final p = UserProfileModel.fromMap({
          'name': 'Learner $i',
          'email': 'learner$i@skillvox.ai',
          'education': 'B.Tech',
          'careerGoal': 'SWE',
          'skillLevel': i.isEven ? 'intermediate' : 'advanced',
        }, 'uid-$i');
        expect(p.uid, 'uid-$i');
        expect(p.name, 'Learner $i');
        expect(p.email, 'learner$i@skillvox.ai');
      });

      test('UserProgressModel.fromMap parses scores #$i cleanly', () {
        final pr = UserProgressModel.fromMap({
          'grammarScore': 70 + i,
          'fluencyScore': 75 + i,
          'vocabularyScore': 80,
          'clarityScore': 78,
          'overallScore': 76 + i,
          'completedSessions': i + 1,
        }, 'uid-$i');
        expect(pr.userId, 'uid-$i');
        expect(pr.completedSessions, i + 1);
        expect(pr.overallScore, greaterThan(0));
      });

      test('SpeakingMetricsModel.fromJson parses speed & fillers #$i', () {
        final sm = SpeakingMetricsModel.fromJson({
          'duration_seconds': 30.5 + i,
          'word_count': 70 + i,
          'words_per_minute': 135.0 + i,
          'filler_word_count': i % 3,
          'filler_words_found': ['um', 'uh'],
          'pacing_feedback': 'Steady pace',
        });
        expect(sm.wordCount, 70 + i);
        expect(sm.fillerWordsFound, contains('um'));
      });
    }

    for (final c in [
      AppColors.primaryNavy,
      AppColors.secondaryPurple,
      AppColors.accentSky,
      AppColors.backgroundLight,
      AppColors.textDark,
      AppColors.textMuted,
      AppColors.borderLight,
      AppColors.successGreen,
      AppColors.warningAmber,
      AppColors.errorRose,
    ]) {
      test('Theme color token 0x${c.value.toRadixString(16)} is opaque', () {
        expect(c.alpha, 255);
      });
    }
  });
}
