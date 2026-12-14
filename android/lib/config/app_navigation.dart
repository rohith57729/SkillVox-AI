import 'package:flutter/material.dart';

import '../widgets/common_widgets.dart';
import '../screens/comparison/comparison_screen.dart';
import '../screens/daily_challenges/daily_challenges_screen.dart';
import '../screens/grammar/grammar_screen.dart';
import '../screens/group_discussion/group_discussion_screen.dart';
import '../screens/lab/advanced_lab_hub_screen.dart';
import '../screens/lab/digital_twin_heatmap_screen.dart';
import '../screens/lab/impromptu_listening_screen.dart';
import '../screens/lab/lab_conversation_screen.dart';
import '../screens/live_recording/live_recording_screen.dart';
import '../screens/mock_interview/mock_interview_screen.dart';
import '../screens/performance_report/performance_report_screen.dart';
import '../screens/platform/elsa_studio_screen.dart';
import '../screens/platform/language_tutor_screen.dart';
import '../screens/platform/presentation_coach_screen.dart';
import '../screens/platform/recordings_analytics_screen.dart';
import '../screens/platform/roleplay_studio_screen.dart';
import '../screens/platform/vocabulary_study_screen.dart';
import '../screens/profile/profile_screen.dart';
import '../screens/pronunciation/pronunciation_screen.dart';
import '../screens/regional_coach/regional_coach_screen.dart';
import '../screens/resume_interview/resume_interview_screen.dart';
import '../screens/settings/settings_screen.dart';
import '../screens/speaking_practice/speaking_practice_screen.dart';
import '../screens/star_analyzer/star_analyzer_screen.dart';
import '../screens/weakness_detector/weakness_detector_screen.dart';

class AppModuleItem {
  final String id;
  final String title;
  final String description;
  final IconData icon;
  final int? bottomTabIndex;
  final Widget Function()? screenBuilder;

  const AppModuleItem({
    required this.id,
    required this.title,
    required this.description,
    required this.icon,
    this.bottomTabIndex,
    this.screenBuilder,
  });
}

class AppCategory {
  final String id;
  final String title;
  final String description;
  final IconData icon;
  final List<AppModuleItem> items;

  const AppCategory({
    required this.id,
    required this.title,
    required this.description,
    required this.icon,
    required this.items,
  });
}

final List<AppCategory> appNavigationCategories = [
  AppCategory(
    id: 'account',
    title: 'Account',
    description:
        'Manage your student/job-seeker profile, adjust preferences, and set languages.',
    icon: Icons.manage_accounts_outlined,
    items: [
      AppModuleItem(
        id: 'profile',
        title: 'User Profile',
        description:
            'Update your name, education background, career goal, and current communication skill level.',
        icon: Icons.person_outline,
        bottomTabIndex: 4,
        screenBuilder: () => const ProfileScreen(),
      ),
      AppModuleItem(
        id: 'settings',
        title: 'Settings',
        description:
            'Manage account behavior, microphone/coaching preferences, and privacy settings.',
        icon: Icons.settings_outlined,
        screenBuilder: () => const SettingsScreen(),
      ),
      AppModuleItem(
        id: 'language-preferences',
        title: 'Language Preferences',
        description:
            'Choose your native language and target learning language for multilingual coaching.',
        icon: Icons.tune,
        screenBuilder: () =>
            const LanguageTutorScreen(initialSection: 'preferences'),
      ),
    ],
  ),
  AppCategory(
    id: 'practice',
    title: 'Communication Practice',
    description:
        'Practice live speaking, interactive AI roleplays, public speeches, pitches, and high-pressure conversations.',
    icon: Icons.chat_bubble_outline,
    items: [
      AppModuleItem(
        id: 'live-recording',
        title: 'Live Voice Recording',
        description:
            'Record with Pause/Resume, live audio waveform, real-time transcription, AI analysis, and Before vs After progress.',
        icon: Icons.graphic_eq,
        screenBuilder: () => const LiveRecordingScreen(),
      ),
      AppModuleItem(
        id: 'practice',
        title: 'AI Speaking Practice',
        description:
            'Answer communication prompts via microphone with real speech-to-text, pace metrics, and AI coaching.',
        icon: Icons.mic_none,
        screenBuilder: () => const SpeakingPracticeScreen(),
      ),
      AppModuleItem(
        id: 'roleplay',
        title: 'AI Roleplay Simulator',
        description:
            'Practice realistic multi-turn conversations with customizable AI personas that remember context.',
        icon: Icons.forum_outlined,
        screenBuilder: () =>
            const RoleplayStudioScreen(initialMode: 'roleplay'),
      ),
      AppModuleItem(
        id: 'public-speaking',
        title: 'Public Speaking Coach',
        description:
            'Rehearse speeches with timers, clarity scoring, filler tracking, and audience Q&A.',
        icon: Icons.present_to_all,
        screenBuilder: () =>
            const PresentationCoachScreen(initialType: 'public_speaking'),
      ),
      AppModuleItem(
        id: 'pitch-practice',
        title: 'Presentation & Pitch',
        description:
            'Practice pitching key messages within a target duration with audience engagement feedback.',
        icon: Icons.track_changes,
        screenBuilder: () =>
            const PresentationCoachScreen(initialType: 'pitch'),
      ),
      AppModuleItem(
        id: 'open-conversation',
        title: 'Open-Ended Chat',
        description:
            'Discuss any topic freely with an AI partner that checks grammar, vocabulary, and fluency.',
        icon: Icons.chat_outlined,
        screenBuilder: () =>
            const RoleplayStudioScreen(initialMode: 'open_conversation'),
      ),
      AppModuleItem(
        id: 'challenging-conversation',
        title: 'Challenging Conversations',
        description:
            'Handle objections, disagreements, and tough workplace dialogues calmly and clearly.',
        icon: Icons.shield_outlined,
        screenBuilder: () =>
            const RoleplayStudioScreen(initialMode: 'challenging'),
      ),
    ],
  ),
  AppCategory(
    id: 'english',
    title: 'English Learning',
    description:
        'Build crisp English pronunciation, natural rhythm & intonation, shadowing fluency, grammar mastery, and vocabulary.',
    icon: Icons.menu_book_outlined,
    items: [
      AppModuleItem(
        id: 'pronunciation',
        title: 'Pronunciation Coach',
        description:
            'Read prompts aloud, inspect word-by-word accuracy comparisons, and get targeted pronunciation tips.',
        icon: Icons.volume_up_outlined,
        screenBuilder: () => const PronunciationScreen(),
      ),
      AppModuleItem(
        id: 'intonation',
        title: 'Word Stress & Intonation',
        description:
            'Master stressed syllables, sentence rhythm, and rising or falling intonation patterns.',
        icon: Icons.show_chart,
        screenBuilder: () => const ElsaStudioScreen(initialMode: 'intonation'),
      ),
      AppModuleItem(
        id: 'shadowing',
        title: 'Shadowing Practice',
        description:
            'Listen to reference sentences, repeat in real time, and compare speaking speed and clarity.',
        icon: Icons.repeat,
        screenBuilder: () => const ElsaStudioScreen(initialMode: 'shadowing'),
      ),
      AppModuleItem(
        id: 'grammar',
        title: 'Grammar Coach',
        description:
            'Check sentences for grammatical mistakes, understand clear rules, and practice stronger phrasing.',
        icon: Icons.spellcheck,
        screenBuilder: () => const GrammarScreen(),
      ),
      AppModuleItem(
        id: 'vocabulary',
        title: 'Vocabulary Coach',
        description:
            'Learn daily and professional vocabulary with meanings, synonyms, and workplace sentences.',
        icon: Icons.auto_stories_outlined,
        screenBuilder: () =>
            const VocabularyStudyScreen(initialSection: 'vocabulary'),
      ),
      AppModuleItem(
        id: 'study-sets',
        title: 'Personalized Study Sets',
        description:
            'Save tricky words and expressions into personal study lists for focused speaking practice.',
        icon: Icons.bookmarks_outlined,
        screenBuilder: () =>
            const VocabularyStudyScreen(initialSection: 'study_sets'),
      ),
    ],
  ),
  AppCategory(
    id: 'career',
    title: 'Career Preparation',
    description:
        'Get interview-ready with mock interviews, resume & job description parsing, AI group discussions, and STAR scoring.',
    icon: Icons.work_outline,
    items: [
      AppModuleItem(
        id: 'interview',
        title: 'AI Interview Practice',
        description:
            'Practice technical, HR, and general interview questions with detailed AI evaluations.',
        icon: Icons.work_outline,
        bottomTabIndex: 2,
        screenBuilder: () => const MockInterviewScreen(),
      ),
      AppModuleItem(
        id: 'resume-interview',
        title: 'Resume-Based Interview',
        description:
            'Upload your PDF or DOCX resume to practice questions tailored to your actual skills and projects.',
        icon: Icons.description_outlined,
        screenBuilder: () =>
            const ResumeInterviewScreen(initialFocus: 'resume'),
      ),
      AppModuleItem(
        id: 'jd-interview',
        title: 'JD-Based Interview',
        description:
            'Paste a target job description to generate role-specific mock interview questions.',
        icon: Icons.fact_check_outlined,
        screenBuilder: () => const ResumeInterviewScreen(initialFocus: 'jd'),
      ),
      AppModuleItem(
        id: 'group-discussion',
        title: 'AI Group Discussion',
        description:
            'Participate with multiple distinct AI panelists and review turn-taking, listening & argument quality.',
        icon: Icons.groups_outlined,
        screenBuilder: () => const GroupDiscussionScreen(),
      ),
      AppModuleItem(
        id: 'star-analyzer',
        title: 'STAR Answer Analyzer',
        description:
            'Evaluate behavioral answers across Situation, Task, Action, and Result with improved rewrites.',
        icon: Icons.layers_outlined,
        screenBuilder: () => const StarAnalyzerScreen(),
      ),
    ],
  ),
  AppCategory(
    id: 'improvement',
    title: 'AI Improvement',
    description:
        'Spot recurring weak areas automatically, tackle adaptive daily challenges, and measure before-and-after growth.',
    icon: Icons.auto_awesome_outlined,
    items: [
      AppModuleItem(
        id: 'weakness-detector',
        title: 'Weakness Detector',
        description:
            'Analyze your recent sessions to uncover repeated grammar errors, filler words, and pacing gaps.',
        icon: Icons.assignment_turned_in_outlined,
        screenBuilder: () => const WeaknessDetectorScreen(),
      ),
      AppModuleItem(
        id: 'challenges',
        title: 'Daily Challenges',
        description:
            'Complete adaptive speaking, grammar, and interview tasks tailored to your weak spots to grow streaks.',
        icon: Icons.local_fire_department_outlined,
        screenBuilder: () => const DailyChallengesScreen(),
      ),
      AppModuleItem(
        id: 'learning-path',
        title: 'Personalized Learning Path',
        description:
            'Follow a step-by-step adaptive training plan that adjusts difficulty as your scores improve.',
        icon: Icons.explore_outlined,
        screenBuilder: () =>
            const RecordingsAnalyticsScreen(initialSection: 'learning_path'),
      ),
      AppModuleItem(
        id: 'comparison',
        title: 'Before vs After',
        description:
            'Compare earlier sessions against your latest performance with visual score deltas and WPM changes.',
        icon: Icons.compare_arrows,
        screenBuilder: () => const ComparisonScreen(),
      ),
      AppModuleItem(
        id: 'communication-coach',
        title: 'Communication Coach',
        description:
            'Get personalized weekly summaries and guided recommendations on what to practice next.',
        icon: Icons.trending_up,
        screenBuilder: () =>
            const RecordingsAnalyticsScreen(initialSection: 'coach'),
      ),
    ],
  ),
  AppCategory(
    id: 'analytics',
    title: 'Language & Analytics',
    description:
        'Translate regional thoughts into natural English, practice with a bilingual tutor, replay recordings, and track charts.',
    icon: Icons.bar_chart_outlined,
    items: [
      AppModuleItem(
        id: 'regional-coach',
        title: 'Regional-to-English',
        description:
            'Enter sentences in Telugu, Hindi, Tamil, Kannada, Malayalam, or other languages and speak natural English.',
        icon: Icons.translate,
        screenBuilder: () => const RegionalCoachScreen(),
      ),
      AppModuleItem(
        id: 'language-learning',
        title: 'Multilingual Tutor',
        description:
            'Get bilingual explanations, grammar help, and conversation practice across 12 supported languages.',
        icon: Icons.language,
        screenBuilder: () => const LanguageTutorScreen(initialSection: 'tutor'),
      ),
      AppModuleItem(
        id: 'recordings',
        title: 'Recording Library',
        description:
            'Browse, search, and inspect transcripts of your saved speaking practice sessions.',
        icon: Icons.folder_copy_outlined,
        screenBuilder: () =>
            const RecordingsAnalyticsScreen(initialSection: 'recordings'),
      ),
      AppModuleItem(
        id: 'reports',
        title: 'Progress Reports',
        description:
            'Explore longitudinal metrics covering overall score, grammar accuracy, fluency, and clarity history.',
        icon: Icons.bar_chart_outlined,
        bottomTabIndex: 3,
        screenBuilder: () => const PerformanceReportScreen(),
      ),
      AppModuleItem(
        id: 'speech-analytics',
        title: 'Communication Analytics',
        description:
            'Inspect deep speech metrics including WPM, filler counts, hedging language, and clarity.',
        icon: Icons.insights_outlined,
        screenBuilder: () =>
            const RecordingsAnalyticsScreen(initialSection: 'analytics'),
      ),
    ],
  ),
  AppCategory(
    id: 'lab',
    title: 'Advanced Communication',
    description:
        '8 specialized AI simulations, adaptive diagnostics, and real-time coaching labs for students and job seekers.',
    icon: Icons.memory_outlined,
    items: [
      AppModuleItem(
        id: 'lab-overview',
        title: 'Lab Overview',
        description:
            'Launch any Advanced Communication Lab module and manage saved lab reports.',
        icon: Icons.memory_outlined,
        screenBuilder: () => const AdvancedLabHubScreen(),
      ),
      AppModuleItem(
        id: 'lab-debate',
        title: 'AI Debate Arena',
        description:
            'Debate opposite AI stances across categories with rebuttal & logic scoring.',
        icon: Icons.gavel,
        screenBuilder: () =>
            const LabConversationScreen(mode: LabSimMode.debate),
      ),
      AppModuleItem(
        id: 'lab-impromptu',
        title: '60s Impromptu Challenge',
        description:
            '10s prep + 60s timed speaking drill with fluency, grammar & speed feedback.',
        icon: Icons.timer_outlined,
        screenBuilder: () => const ImpromptuChallengeScreen(),
      ),
      AppModuleItem(
        id: 'lab-listening',
        title: 'Active Listening Trainer',
        description:
            'Listen to spoken passages and answer comprehension MCQs + open questions.',
        icon: Icons.headphones_outlined,
        screenBuilder: () => const ActiveListeningScreen(),
      ),
      AppModuleItem(
        id: 'lab-viva',
        title: 'AI Viva Simulator',
        description:
            'Defend your project or subject in front of an AI college examiner.',
        icon: Icons.school_outlined,
        screenBuilder: () => const LabConversationScreen(mode: LabSimMode.viva),
      ),
      AppModuleItem(
        id: 'lab-digital-twin',
        title: 'Communication Digital Twin',
        description:
            'Adaptive coaching profile built from your real patterns (no voice cloning).',
        icon: Icons.psychology_outlined,
        screenBuilder: () =>
            const DigitalTwinHeatmapScreen(showHeatmapFocus: false),
      ),
      AppModuleItem(
        id: 'lab-salary',
        title: 'Salary Negotiation',
        description:
            'Practice counteroffers, benefits & expectations with an HR hiring manager.',
        icon: Icons.attach_money,
        screenBuilder: () =>
            const LabConversationScreen(mode: LabSimMode.salary),
      ),
      AppModuleItem(
        id: 'lab-meeting',
        title: 'Workplace Meeting',
        description:
            'Practice updates & teamwork with AI Manager, Teammate, and Client Lead.',
        icon: Icons.meeting_room_outlined,
        screenBuilder: () =>
            const LabConversationScreen(mode: LabSimMode.meeting),
      ),
      AppModuleItem(
        id: 'lab-heatmap',
        title: 'Weakness Heatmap',
        description:
            '8-skill color-coded visual heatmap updated automatically after each session.',
        icon: Icons.grid_view,
        screenBuilder: () =>
            const DigitalTwinHeatmapScreen(showHeatmapFocus: true),
      ),
    ],
  ),
];

/// Maps any backend module_route (such as `/practice`, `/intonation`, `/star-analyzer`, `/roleplay`)
/// directly to the corresponding native Android screen.
void openSkillvoxRoute(BuildContext context, String rawRoute) {
  final route = rawRoute.trim().toLowerCase();
  Widget screen;
  if (route.contains('live-recording')) {
    screen = const LiveRecordingScreen();
  } else if (route.contains('speaking') || route == '/practice') {
    screen = const SpeakingPracticeScreen();
  } else if (route.contains('phonetics') || route.contains('intonation')) {
    screen = const ElsaStudioScreen(initialMode: 'intonation');
  } else if (route.contains('shadowing')) {
    screen = const ElsaStudioScreen(initialMode: 'shadowing');
  } else if (route.contains('pronunciation')) {
    screen = const PronunciationScreen();
  } else if (route.contains('star')) {
    screen = const StarAnalyzerScreen();
  } else if (route.contains('open-conversation')) {
    screen = const RoleplayStudioScreen(initialMode: 'open_conversation');
  } else if (route.contains('challenging')) {
    screen = const RoleplayStudioScreen(initialMode: 'challenging');
  } else if (route.contains('roleplay')) {
    screen = const RoleplayStudioScreen(initialMode: 'roleplay');
  } else if (route.contains('public-speaking')) {
    screen = const PresentationCoachScreen(initialType: 'public_speaking');
  } else if (route.contains('pitch')) {
    screen = const PresentationCoachScreen(initialType: 'pitch');
  } else if (route.contains('grammar')) {
    screen = const GrammarScreen();
  } else if (route.contains('study-sets') || route.contains('study_sets')) {
    screen = const VocabularyStudyScreen(initialSection: 'study_sets');
  } else if (route.contains('vocabulary')) {
    screen = const VocabularyStudyScreen(initialSection: 'vocabulary');
  } else if (route.contains('resume-interview')) {
    screen = const ResumeInterviewScreen(initialFocus: 'resume');
  } else if (route.contains('jd-interview')) {
    screen = const ResumeInterviewScreen(initialFocus: 'jd');
  } else if (route.contains('group-discussion')) {
    screen = const GroupDiscussionScreen();
  } else if (route.contains('interview')) {
    screen = const MockInterviewScreen();
  } else if (route.contains('weakness-heatmap')) {
    screen = const DigitalTwinHeatmapScreen(showHeatmapFocus: true);
  } else if (route.contains('weakness')) {
    screen = const WeaknessDetectorScreen();
  } else if (route.contains('challenge')) {
    screen = const DailyChallengesScreen();
  } else if (route.contains('comparison')) {
    screen = const ComparisonScreen();
  } else if (route.contains('regional')) {
    screen = const RegionalCoachScreen();
  } else if (route.contains('language')) {
    screen = const LanguageTutorScreen(initialSection: 'tutor');
  } else if (route.contains('speech-analytics')) {
    screen = const RecordingsAnalyticsScreen(initialSection: 'analytics');
  } else if (route.contains('recordings')) {
    screen = const RecordingsAnalyticsScreen(initialSection: 'recordings');
  } else if (route.contains('reports')) {
    screen = const PerformanceReportScreen();
  } else if (route.contains('lab/debate')) {
    screen = const LabConversationScreen(mode: LabSimMode.debate);
  } else if (route.contains('lab/viva')) {
    screen = const LabConversationScreen(mode: LabSimMode.viva);
  } else if (route.contains('lab/salary')) {
    screen = const LabConversationScreen(mode: LabSimMode.salary);
  } else if (route.contains('lab/meeting')) {
    screen = const LabConversationScreen(mode: LabSimMode.meeting);
  } else if (route.contains('lab/impromptu')) {
    screen = const ImpromptuChallengeScreen();
  } else if (route.contains('lab/listening')) {
    screen = const ActiveListeningScreen();
  } else if (route.contains('lab/digital-twin')) {
    screen = const DigitalTwinHeatmapScreen(showHeatmapFocus: false);
  } else if (route.contains('lab')) {
    screen = const AdvancedLabHubScreen();
  } else {
    screen = const SpeakingPracticeScreen();
  }
  Navigator.of(context).push(smoothFadeSlideRoute(screen));
}
