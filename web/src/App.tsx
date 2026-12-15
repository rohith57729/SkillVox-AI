import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ProtectedRoute } from "./components/common/ProtectedRoute";
import { AppLayout } from "./components/layout/AppLayout";
import { LandingPage } from "./pages/Landing/LandingPage";
import { AuthPortalPage } from "./pages/Auth/AuthPortalPage";
import { ForgotPasswordPage } from "./pages/Auth/ForgotPasswordPage";
import { DashboardPage } from "./pages/Dashboard/DashboardPage";
import { CommunicationPracticePage } from "./pages/CommunicationPractice/CommunicationPracticePage";
import { InterviewPrepPage } from "./pages/InterviewPrep/InterviewPrepPage";
import { PronunciationPracticePage } from "./pages/PronunciationPractice/PronunciationPracticePage";
import { GrammarImprovementPage } from "./pages/GrammarImprovement/GrammarImprovementPage";
import { ProgressReportPage } from "./pages/ProgressReport/ProgressReportPage";
import { ProfilePage } from "./pages/Profile/ProfilePage";
import { WeaknessDetectorPage } from "./pages/WeaknessDetector/WeaknessDetectorPage";
import { ResumeInterviewPage } from "./pages/ResumeInterview/ResumeInterviewPage";
import { GroupDiscussionPage } from "./pages/GroupDiscussion/GroupDiscussionPage";
import { ComparisonPage } from "./pages/Comparison/ComparisonPage";
import { DailyChallengesPage } from "./pages/DailyChallenges/DailyChallengesPage";
import { StarAnalyzerPage } from "./pages/StarAnalyzer/StarAnalyzerPage";
import { RegionalCoachPage } from "./pages/RegionalCoach/RegionalCoachPage";
import { RoleplayStudioPage } from "./pages/Platform/RoleplayStudioPage";
import { PresentationCoachPage } from "./pages/Platform/PresentationCoachPage";
import { ElsaStudioPage } from "./pages/Platform/ElsaStudioPage";
import { VocabularyStudyPage } from "./pages/Platform/VocabularyStudyPage";
import { LanguageSystemPage } from "./pages/Platform/LanguageSystemPage";
import { RecordingLibraryPage } from "./pages/Platform/RecordingLibraryPage";
import { SpeechAnalyticsPage } from "./pages/Platform/SpeechAnalyticsPage";
import { LearningPathPage } from "./pages/Platform/LearningPathPage";
import { SettingsPage } from "./pages/Platform/SettingsPage";
import { AdvancedLabHubPage } from "./pages/Lab/AdvancedLabHubPage";
import { DebateArenaPage } from "./pages/Lab/DebateArenaPage";
import { ImpromptuChallengePage } from "./pages/Lab/ImpromptuChallengePage";
import { ActiveListeningPage } from "./pages/Lab/ActiveListeningPage";
import { VivaSimulatorPage } from "./pages/Lab/VivaSimulatorPage";
import { DigitalTwinPage } from "./pages/Lab/DigitalTwinPage";
import { SalaryNegotiationPage } from "./pages/Lab/SalaryNegotiationPage";
import { WorkplaceMeetingPage } from "./pages/Lab/WorkplaceMeetingPage";
import { WeaknessHeatmapPage } from "./pages/Lab/WeaknessHeatmapPage";
import { CategoryOverviewPage } from "./pages/Category/CategoryOverviewPage";
import { LiveRecordingPage } from "./pages/LiveRecording/LiveRecordingPage";
import { RecentActivityPage } from "./pages/RecentActivity/RecentActivityPage";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<AuthPortalPage key="home-login" initialMode="login" />} />
          <Route path="/login" element={<AuthPortalPage key="login" initialMode="login" />} />
          <Route path="/register" element={<AuthPortalPage key="register" initialMode="register" />} />
          <Route path="/landing" element={<LandingPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/overview/:categoryId" element={<CategoryOverviewPage />} />

              {/* Home & Account */}
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/recent-activity" element={<RecentActivityPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route
                path="/language-preferences"
                element={<LanguageSystemPage initialTab="preferences" />}
              />

              {/* Communication Practice */}
              <Route path="/live-recording" element={<LiveRecordingPage />} />
              <Route path="/practice" element={<CommunicationPracticePage />} />
              <Route path="/roleplay" element={<RoleplayStudioPage initialMode="roleplay" />} />
              <Route
                path="/public-speaking"
                element={<PresentationCoachPage initialType="public_speaking" />}
              />
              <Route
                path="/pitch-practice"
                element={<PresentationCoachPage initialType="pitch" />}
              />
              <Route
                path="/open-conversation"
                element={<RoleplayStudioPage initialMode="open_conversation" />}
              />
              <Route
                path="/challenging-conversation"
                element={<RoleplayStudioPage initialMode="challenging" />}
              />

              {/* English Learning */}
              <Route path="/pronunciation" element={<PronunciationPracticePage />} />
              <Route path="/intonation" element={<ElsaStudioPage initialTab="intonation" />} />
              <Route path="/shadowing" element={<ElsaStudioPage initialTab="shadowing" />} />
              <Route path="/grammar" element={<GrammarImprovementPage />} />
              <Route path="/vocabulary" element={<VocabularyStudyPage initialTab="vocabulary" />} />
              <Route path="/study-sets" element={<VocabularyStudyPage initialTab="study-sets" />} />

              {/* Career Preparation */}
              <Route path="/interview" element={<InterviewPrepPage />} />
              <Route path="/resume-interview" element={<ResumeInterviewPage />} />
              <Route path="/jd-interview" element={<ResumeInterviewPage />} />
              <Route path="/group-discussion" element={<GroupDiscussionPage />} />
              <Route path="/star-analyzer" element={<StarAnalyzerPage />} />

              {/* AI Improvement */}
              <Route path="/weakness-detector" element={<WeaknessDetectorPage />} />
              <Route path="/challenges" element={<DailyChallengesPage />} />
              <Route path="/learning-path" element={<LearningPathPage />} />
              <Route path="/comparison" element={<ComparisonPage />} />
              <Route path="/communication-coach" element={<LearningPathPage />} />

              {/* Language & Analytics */}
              <Route path="/regional-coach" element={<RegionalCoachPage />} />
              <Route path="/language-learning" element={<LanguageSystemPage initialTab="tutor" />} />
              <Route path="/recordings" element={<RecordingLibraryPage />} />
              <Route path="/reports" element={<ProgressReportPage />} />
              <Route path="/speech-analytics" element={<SpeechAnalyticsPage />} />

              {/* Advanced Communication */}
              <Route path="/lab" element={<AdvancedLabHubPage />} />
              <Route path="/lab/debate" element={<DebateArenaPage />} />
              <Route path="/lab/impromptu" element={<ImpromptuChallengePage />} />
              <Route path="/lab/listening" element={<ActiveListeningPage />} />
              <Route path="/lab/viva" element={<VivaSimulatorPage />} />
              <Route path="/lab/digital-twin" element={<DigitalTwinPage />} />
              <Route path="/lab/salary-negotiation" element={<SalaryNegotiationPage />} />
              <Route path="/lab/workplace-meeting" element={<WorkplaceMeetingPage />} />
              <Route path="/lab/weakness-heatmap" element={<WeaknessHeatmapPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
