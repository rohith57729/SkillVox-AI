import 'package:flutter_test/flutter_test.dart';

import 'package:comm_skill_android/config/app_navigation.dart';
import 'package:comm_skill_android/core/theme/app_theme.dart';

void main() {
  test('Navigation categories match the 7 SkillVox AI sections', () {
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
    expect(appNavigationCategories.first.items.map((i) => i.title).toList(), [
      'User Profile',
      'Settings',
      'Language Preferences',
    ]);
    expect(AppColors.primaryNavy.value, isNonZero);
  });
}
