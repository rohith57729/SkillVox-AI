import 'package:flutter/material.dart';

import '../../core/theme/app_theme.dart';

class SplashScreen extends StatelessWidget {
  const SplashScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.primaryNavy,
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  color: AppColors.secondaryPurple,
                  borderRadius: BorderRadius.circular(24),
                ),
                child: const Icon(Icons.record_voice_over,
                    size: 48, color: Colors.white),
              ),
              const SizedBox(height: 24),
              const Text(
                'SkillVox AI',
                style: TextStyle(
                  fontSize: 30,
                  fontWeight: FontWeight.bold,
                  color: Colors.white,
                ),
              ),
              const SizedBox(height: 8),
              const Text(
                'Real-Time Communication Skill Improvement',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 14, color: Color(0xFFBAE6FD)),
              ),
              const SizedBox(height: 32),
              const CircularProgressIndicator(color: AppColors.accentSky),
            ],
          ),
        ),
      ),
    );
  }
}
