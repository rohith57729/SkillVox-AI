class AppConstants {
  /// Default backend URL for Android Emulator (`10.0.2.2` maps to host `localhost`).
  static const String defaultBackendUrl = 'http://10.0.2.2:8000';

  /// Current PC LAN URL detected for physical devices on the same Wi-Fi network.
  static const String lanBackendUrl = 'http://192.168.1.32:8000';

  /// Candidate backend URLs probed automatically at startup in priority order.
  static const List<String> candidateBackendUrls = [
    lanBackendUrl,
    defaultBackendUrl,
    'http://127.0.0.1:8000',
  ];

  static const List<String> speakingPrompts = [
    'Describe a project or assignment you are proud of and explain your role in its success.',
    'Explain a complex topic from your field in simple words for a non-technical listener.',
    'How do you stay organized when managing multiple deadlines at once?',
    'Tell me about a skill you taught yourself recently and how you applied it.',
    'Describe a time clear communication prevented a misunderstanding on your team.',
  ];

  static const List<Map<String, String>> pronunciationDrills = [
    {
      'level': 'Intermediate',
      'text':
          'Effective communication builds trust across technical and non-technical teams.',
    },
    {
      'level': 'Intermediate',
      'text':
          'I thoroughly analyzed the architecture before proposing a scalable solution.',
    },
    {
      'level': 'Advanced',
      'text':
          'Throughout my internship, I collaborated with stakeholders to prioritize deliverables.',
    },
    {
      'level': 'Word Drill',
      'text':
          'Entrepreneurship, thoroughly, pronunciation, schedule, prioritization.',
    },
  ];

  static const List<Map<String, String>> grammarExercises = [
    {
      'title': 'Sentence Correction — Tense & Agreement',
      'prompt': 'Fix any grammar or phrasing issues in this sentence:',
      'starter':
          "She don't have enough experience for working in software company since last two years.",
    },
    {
      'title': 'Vocabulary Upgrade — Professional Tone',
      'prompt': 'Rewrite this message professionally for a recruiter:',
      'starter':
          'I really want this job because I am very good at coding and I learn things super fast.',
    },
    {
      'title': 'Daily Practice Question',
      'prompt':
          'Write 3-4 sentences explaining your key strength with one example:',
      'starter': '',
    },
  ];

  static const List<Map<String, String>> fallbackInterviewQuestions = [
    {
      'id': 'tech-1',
      'category': 'technical',
      'question':
          'Explain a challenging technical bug you debugged recently and how you identified the root cause.',
      'focus_area': 'Problem Solving & Technical Clarity',
    },
    {
      'id': 'hr-1',
      'category': 'hr',
      'question':
          'Tell me about a time you received critical feedback and how you applied it.',
      'focus_area': 'Growth Mindset & Self-Awareness',
    },
    {
      'id': 'gen-1',
      'category': 'general',
      'question':
          'Introduce yourself in 60 seconds, highlighting your background, strengths, and goals.',
      'focus_area': 'Elevator Pitch & Confidence',
    },
  ];
}
