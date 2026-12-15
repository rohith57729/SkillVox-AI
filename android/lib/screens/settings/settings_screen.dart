import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/theme/app_theme.dart';
import '../../providers/auth_provider.dart';
import '../../services/firebase_service.dart';
import '../../widgets/common_widgets.dart';
import '../auth/auth_portal_screen.dart';

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  String? _bannerMsg;

  Future<void> _sendReset() async {
    final auth = context.read<AppAuthProvider>();
    final email = auth.user?.email;
    if (email == null || email.isEmpty) {
      setState(() => _bannerMsg =
          'Password reset is only available for Email & Password accounts.');
      return;
    }
    try {
      await auth.firebaseService.sendPasswordReset(email);
      if (!mounted) return;
      setState(() => _bannerMsg = 'Password reset email sent to $email.');
    } catch (err) {
      if (!mounted) return;
      setState(() => _bannerMsg = FirebaseService.formatAuthError(err));
    }
  }

  Future<void> _logout() async {
    await context.read<AppAuthProvider>().firebaseService.signOut();
    if (!mounted) return;
    Navigator.of(context).pushAndRemoveUntil(
      smoothFadeSlideRoute(const AuthPortalScreen()),
      (_) => false,
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Settings & Privacy')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (_bannerMsg != null) ...[
            StatusBannerCard(
              message: _bannerMsg!,
              color: AppColors.successGreen,
              icon: Icons.check_circle_outline,
            ),
            const SizedBox(height: 12),
          ],
          const Card(
            child: Padding(
              padding: EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Icon(Icons.verified_user_outlined, color: AppColors.secondaryPurple),
                      SizedBox(width: 8),
                      Text(
                        'Privacy & Data Protection',
                        style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15.5),
                      ),
                    ],
                  ),
                  SizedBox(height: 10),
                  Text(
                    '• Microphone and camera access are requested only when you explicitly start recording.',
                    style: TextStyle(fontSize: 13, color: AppColors.textMuted),
                  ),
                  SizedBox(height: 6),
                  Text(
                    '• Your transcripts, resumes, and recordings are restricted to your Firebase UID and can be deleted anytime in Recording Library.',
                    style: TextStyle(fontSize: 13, color: AppColors.textMuted),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: OutlinedButton(
                  onPressed: _sendReset,
                  child: const Text('Reset Password'),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: ElevatedButton.icon(
                  style: ElevatedButton.styleFrom(backgroundColor: AppColors.errorRose),
                  onPressed: _logout,
                  icon: const Icon(Icons.logout, size: 18),
                  label: const Text('Sign Out'),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
