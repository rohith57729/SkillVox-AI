import 'package:flutter/material.dart';
import '../../core/theme/app_theme.dart';
import '../../widgets/common_widgets.dart';
import '../auth/login_screen.dart';
import '../auth/register_screen.dart';

class OnboardingScreen extends StatefulWidget {
  const OnboardingScreen({super.key});

  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  final PageController _controller = PageController();
  int _pageIndex = 0;

  static const _slides = [
    (
      icon: Icons.mic_rounded,
      title: 'Speak & Get Instant AI Feedback',
      body:
          'Practice speaking prompts with real microphone recording, speech-to-text, pacing metrics, and grammar tips.',
    ),
    (
      icon: Icons.work_outline_rounded,
      title: 'Ace Technical & HR Interviews',
      body:
          'Train with curated interview rounds and get structured strengths, improvements, and stronger phrasing.',
    ),
    (
      icon: Icons.sync_rounded,
      title: 'Real-Time Sync Across Web & Android',
      body:
          'Every session and progress score syncs directly with your shared Firebase account.',
    ),
  ];

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            children: [
              Align(
                alignment: Alignment.centerRight,
                child: TextButton(
                  onPressed: () {
                    Navigator.of(context).pushReplacement(
                      smoothFadeSlideRoute(const LoginScreen()),
                    );
                  },
                  child: const Text('Skip'),
                ),
              ),
              Expanded(
                child: PageView.builder(
                  controller: _controller,
                  itemCount: _slides.length,
                  onPageChanged: (idx) => setState(() => _pageIndex = idx),
                  itemBuilder: (_, idx) {
                    final slide = _slides[idx];
                    return Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Container(
                          padding: const EdgeInsets.all(24),
                          decoration: BoxDecoration(
                            color: AppColors.secondaryPurple
                                .withValues(alpha: 0.12),
                            shape: BoxShape.circle,
                          ),
                          child: Icon(slide.icon,
                              size: 64, color: AppColors.secondaryPurple),
                        ),
                        const SizedBox(height: 28),
                        Text(
                          slide.title,
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            fontSize: 22,
                            fontWeight: FontWeight.bold,
                            color: AppColors.primaryNavy,
                          ),
                        ),
                        const SizedBox(height: 12),
                        Text(
                          slide.body,
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            fontSize: 15,
                            color: AppColors.textMuted,
                            height: 1.5,
                          ),
                        ),
                      ],
                    );
                  },
                ),
              ),
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: List.generate(
                  _slides.length,
                  (idx) => Container(
                    margin: const EdgeInsets.symmetric(horizontal: 4),
                    width: _pageIndex == idx ? 22 : 8,
                    height: 8,
                    decoration: BoxDecoration(
                      color: _pageIndex == idx
                          ? AppColors.primaryNavy
                          : AppColors.borderLight,
                      borderRadius: BorderRadius.circular(8),
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 24),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: () {
                    if (_pageIndex < _slides.length - 1) {
                      _controller.nextPage(
                        duration: const Duration(milliseconds: 280),
                        curve: Curves.easeOut,
                      );
                    } else {
                      Navigator.of(context).pushReplacement(
                        smoothFadeSlideRoute(const RegisterScreen()),
                      );
                    }
                  },
                  child: Text(_pageIndex < _slides.length - 1
                      ? 'Next'
                      : 'Create Account'),
                ),
              ),
              const SizedBox(height: 10),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton(
                  onPressed: () {
                    Navigator.of(context).pushReplacement(
                      smoothFadeSlideRoute(const LoginScreen()),
                    );
                  },
                  child: const Text('I Already Have an Account'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
