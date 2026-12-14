import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import 'core/theme/app_theme.dart';
import 'providers/auth_provider.dart';
import 'screens/auth/auth_portal_screen.dart';
import 'screens/home/main_shell_screen.dart';
import 'screens/splash/splash_screen.dart';
import 'services/firebase_service.dart';

class CommSkillApp extends StatelessWidget {
  const CommSkillApp({super.key});

  @override
  Widget build(BuildContext context) {
    return ChangeNotifierProvider(
      create: (_) => AppAuthProvider(firebaseService: FirebaseService()),
      child: MaterialApp(
        title: 'SkillVox AI',
        debugShowCheckedModeBanner: false,
        theme: AppTheme.lightTheme,
        home: const _AuthGate(),
      ),
    );
  }
}

class _AuthGate extends StatefulWidget {
  const _AuthGate();

  @override
  State<_AuthGate> createState() => _AuthGateState();
}

class _AuthGateState extends State<_AuthGate> {
  bool _minSplashDone = false;

  @override
  void initState() {
    super.initState();
    Future<void>.delayed(const Duration(milliseconds: 900), () {
      if (mounted) setState(() => _minSplashDone = true);
    });
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AppAuthProvider>();
    final currentUser = auth.user ?? auth.firebaseService.currentUser;

    if (!_minSplashDone || (!auth.isInitialized && currentUser == null)) {
      return const SplashScreen();
    }

    if (currentUser != null) {
      return const MainShellScreen();
    }

    return const AuthPortalScreen();
  }
}
