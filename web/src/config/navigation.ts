import {
  Activity,
  AudioWaveform,
  BarChart3,
  BookMarked,
  BookOpen,
  BookOpenCheck,
  Brain,
  Briefcase,
  ClipboardCheck,
  Compass,
  Cpu,
  DollarSign,
  FileCheck2,
  FileText,
  Flame,
  FolderOpen,
  GitCompareArrows,
  Globe,
  GraduationCap,
  Grid,
  Headphones,
  Home,
  Languages,
  Layers,
  LayoutDashboard,
  LineChart,
  MessageSquare,
  MessagesSquare,
  Mic,
  Presentation,
  Repeat,
  Settings,
  ShieldAlert,
  Sliders,
  Sparkles,
  Swords,
  Target,
  Timer,
  TrendingUp,
  UserCircle,
  Users,
  Volume2,
} from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  description: string;
  Icon: typeof LayoutDashboard;
}

export interface NavCategory {
  id: string;
  title: string;
  hubPath: string;
  description: string;
  Icon: typeof LayoutDashboard;
  items: NavItem[];
}

export const NAV_CATEGORIES: NavCategory[] = [
  {
    id: "home",
    title: "Home & Account",
    hubPath: "/overview/home",
    description:
      "Access your main performance dashboard, manage your student/job-seeker profile, adjust preferences, and set languages.",
    Icon: Home,
    items: [
      {
        to: "/dashboard",
        label: "Dashboard",
        description:
          "View your overall communication score, speaking & grammar stats, quick actions, and recent sessions.",
        Icon: LayoutDashboard,
      },
      {
        to: "/profile",
        label: "User Profile",
        description:
          "Update your name, education background, career goal, and current communication skill level.",
        Icon: UserCircle,
      },
      {
        to: "/settings",
        label: "Settings",
        description:
          "Manage account behavior, microphone/coaching preferences, and privacy settings.",
        Icon: Settings,
      },
      {
        to: "/language-preferences",
        label: "Language Preferences",
        description:
          "Choose your native language and target learning language for multilingual coaching.",
        Icon: Sliders,
      },
    ],
  },
  {
    id: "practice",
    title: "Communication Practice",
    hubPath: "/overview/practice",
    description:
      "Practice live speaking, interactive AI roleplays, public speeches, pitches, and high-pressure conversations.",
    Icon: MessageSquare,
    items: [
      {
        to: "/live-recording",
        label: "Live Voice Recording",
        description:
          "Record with Pause/Resume, live audio waveform, real-time transcription, AI analysis, and Before vs After progress.",
        Icon: AudioWaveform,
      },
      {
        to: "/practice",
        label: "AI Speaking Practice",
        description:
          "Answer communication prompts via microphone with real speech-to-text, pace metrics, and AI coaching.",
        Icon: Mic,
      },
      {
        to: "/roleplay",
        label: "AI Roleplay Simulator",
        description:
          "Practice realistic multi-turn conversations with customizable AI personas that remember context.",
        Icon: MessagesSquare,
      },
      {
        to: "/public-speaking",
        label: "Public Speaking Coach",
        description:
          "Rehearse speeches with prep & speaking timers, clarity scoring, filler tracking, and audience Q&A.",
        Icon: Presentation,
      },
      {
        to: "/pitch-practice",
        label: "Presentation & Pitch",
        description:
          "Practice pitching key messages within a target duration with audience engagement feedback.",
        Icon: Target,
      },
      {
        to: "/open-conversation",
        label: "Open-Ended Chat",
        description:
          "Discuss any topic freely with an AI partner that checks grammar, vocabulary, and fluency.",
        Icon: MessageSquare,
      },
      {
        to: "/challenging-conversation",
        label: "Challenging Conversations",
        description:
          "Handle objections, disagreements, and tough workplace dialogues calmly and clearly.",
        Icon: ShieldAlert,
      },
    ],
  },
  {
    id: "english",
    title: "English Learning",
    hubPath: "/overview/english",
    description:
      "Build crisp English pronunciation, natural rhythm & intonation, shadowing fluency, grammar mastery, and vocabulary.",
    Icon: BookOpen,
    items: [
      {
        to: "/pronunciation",
        label: "Pronunciation Coach",
        description:
          "Read prompts aloud, inspect word-by-word accuracy comparisons, and get targeted pronunciation tips.",
        Icon: Volume2,
      },
      {
        to: "/intonation",
        label: "Word Stress & Intonation",
        description:
          "Master stressed syllables, sentence rhythm, and rising or falling intonation patterns.",
        Icon: Activity,
      },
      {
        to: "/shadowing",
        label: "Shadowing Practice",
        description:
          "Listen to reference sentences, repeat in real time, and compare speaking speed and clarity.",
        Icon: Repeat,
      },
      {
        to: "/grammar",
        label: "Grammar Coach",
        description:
          "Check sentences for grammatical mistakes, understand clear rules, and practice stronger phrasing.",
        Icon: BookOpenCheck,
      },
      {
        to: "/vocabulary",
        label: "Vocabulary Coach",
        description:
          "Learn daily and professional vocabulary with meanings, synonyms, and workplace sentences.",
        Icon: BookOpen,
      },
      {
        to: "/study-sets",
        label: "Personalized Study Sets",
        description:
          "Save tricky words and expressions into personal study lists for focused speaking practice.",
        Icon: BookMarked,
      },
    ],
  },
  {
    id: "career",
    title: "Career Preparation",
    hubPath: "/overview/career",
    description:
      "Get interview-ready with mock interviews, resume & job description parsing, AI group discussions, and STAR scoring.",
    Icon: Briefcase,
    items: [
      {
        to: "/interview",
        label: "AI Interview Practice",
        description:
          "Practice technical, HR, and general interview questions with detailed AI evaluations.",
        Icon: Briefcase,
      },
      {
        to: "/resume-interview",
        label: "Resume-Based Interview",
        description:
          "Upload your PDF or DOCX resume to practice questions tailored to your actual skills and projects.",
        Icon: FileText,
      },
      {
        to: "/jd-interview",
        label: "JD-Based Interview",
        description:
          "Paste a target job description to generate role-specific mock interview questions.",
        Icon: FileCheck2,
      },
      {
        to: "/group-discussion",
        label: "AI Group Discussion",
        description:
          "Participate with multiple distinct AI panelists and review turn-taking, listening & argument quality.",
        Icon: Users,
      },
      {
        to: "/star-analyzer",
        label: "STAR Answer Analyzer",
        description:
          "Evaluate behavioral answers across Situation, Task, Action, and Result with improved rewrites.",
        Icon: Layers,
      },
    ],
  },
  {
    id: "improvement",
    title: "AI Improvement",
    hubPath: "/overview/improvement",
    description:
      "Spot recurring weak areas automatically, tackle adaptive daily challenges, and measure before-and-after growth.",
    Icon: Sparkles,
    items: [
      {
        to: "/weakness-detector",
        label: "Weakness Detector",
        description:
          "Analyze your recent sessions to uncover repeated grammar errors, filler words, and pacing gaps.",
        Icon: ClipboardCheck,
      },
      {
        to: "/challenges",
        label: "Daily Challenges",
        description:
          "Complete adaptive speaking, grammar, and interview tasks tailored to your weak spots to grow streaks.",
        Icon: Flame,
      },
      {
        to: "/learning-path",
        label: "Personalized Learning Path",
        description:
          "Follow a step-by-step adaptive training plan that adjusts difficulty as your scores improve.",
        Icon: Compass,
      },
      {
        to: "/comparison",
        label: "Before vs After",
        description:
          "Compare earlier sessions against your latest performance with visual score deltas and WPM changes.",
        Icon: GitCompareArrows,
      },
      {
        to: "/communication-coach",
        label: "Communication Coach",
        description:
          "Get personalized weekly summaries and guided recommendations on what to practice next.",
        Icon: TrendingUp,
      },
    ],
  },
  {
    id: "analytics",
    title: "Language & Analytics",
    hubPath: "/overview/analytics",
    description:
      "Translate regional thoughts into natural English, practice with a bilingual tutor, replay recordings, and track charts.",
    Icon: BarChart3,
    items: [
      {
        to: "/regional-coach",
        label: "Regional-to-English",
        description:
          "Enter sentences in Telugu, Hindi, Tamil, Kannada, Malayalam, or other languages and speak natural English.",
        Icon: Languages,
      },
      {
        to: "/language-learning",
        label: "Multilingual Tutor",
        description:
          "Get bilingual explanations, grammar help, and conversation practice across 12 supported languages.",
        Icon: Globe,
      },
      {
        to: "/recordings",
        label: "Recording Library",
        description:
          "Browse, search, replay, rename, and inspect transcripts of your saved speaking practice sessions.",
        Icon: FolderOpen,
      },
      {
        to: "/reports",
        label: "Progress Reports",
        description:
          "Explore longitudinal charts covering overall score, grammar accuracy, fluency, and clarity history.",
        Icon: BarChart3,
      },
      {
        to: "/speech-analytics",
        label: "Communication Analytics",
        description:
          "Inspect deep speech metrics including WPM, filler timestamps, hedging language, and conciseness.",
        Icon: LineChart,
      },
    ],
  },
  {
    id: "lab",
    title: "Advanced Communication",
    hubPath: "/lab",
    description:
      "8 specialized AI simulations, adaptive diagnostics, and real-time coaching labs for students and job seekers.",
    Icon: Cpu,
    items: [
      {
        to: "/lab",
        label: "Lab Overview",
        description: "Launch any Advanced Communication Lab module and manage saved lab reports.",
        Icon: Cpu,
      },
      {
        to: "/lab/debate",
        label: "AI Debate Arena",
        description: "Debate opposite AI stances across categories with rebuttal & logic scoring.",
        Icon: Swords,
      },
      {
        to: "/lab/impromptu",
        label: "60s Impromptu Challenge",
        description: "10s prep + 60s timed speaking drill with fluency, grammar & speed feedback.",
        Icon: Timer,
      },
      {
        to: "/lab/listening",
        label: "Active Listening Trainer",
        description: "Listen to spoken passages and answer comprehension MCQs + open questions.",
        Icon: Headphones,
      },
      {
        to: "/lab/viva",
        label: "AI Viva Simulator",
        description: "Defend your project or subject in front of an AI college examiner.",
        Icon: GraduationCap,
      },
      {
        to: "/lab/digital-twin",
        label: "Communication Digital Twin",
        description: "Adaptive coaching profile built from your real patterns (no voice cloning).",
        Icon: Brain,
      },
      {
        to: "/lab/salary-negotiation",
        label: "Salary Negotiation",
        description: "Practice counteroffers, benefits & expectations with an HR hiring manager.",
        Icon: DollarSign,
      },
      {
        to: "/lab/workplace-meeting",
        label: "Workplace Meeting",
        description: "Practice updates & teamwork with AI Manager, Teammate, and Client Lead.",
        Icon: Users,
      },
      {
        to: "/lab/weakness-heatmap",
        label: "Weakness Heatmap",
        description: "8-skill color-coded visual heatmap updated automatically after each session.",
        Icon: Grid,
      },
    ],
  },
];

export function findCategoryByPath(pathname: string): NavCategory | undefined {
  return NAV_CATEGORIES.find(
    (category) =>
      category.hubPath === pathname || category.items.some((item) => item.to === pathname)
  );
}
