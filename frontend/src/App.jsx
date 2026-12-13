import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext.jsx';
import { ProtectedRoute } from './auth/ProtectedRoute.jsx';
import { ErrorBoundary } from './components/ErrorBoundary.jsx';
import { LocaleProvider } from './i18n/LocaleContext.jsx';
import { PublicLayout } from './layouts/PublicLayout.jsx';
import { TeacherLayout } from './layouts/TeacherLayout.jsx';
import { CreateExperimentPage } from './pages/CreateExperimentPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { EditExperimentPage } from './pages/EditExperimentPage.jsx';
import { ExperimentDetailsPage } from './pages/ExperimentDetailsPage.jsx';
import { ExperimentHistoryPage } from './pages/ExperimentHistoryPage.jsx';
import { ExperimentReviewPage } from './pages/ExperimentReviewPage.jsx';
import { ExplanationEditorPage } from './pages/ExplanationEditorPage.jsx';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage.jsx';
import { LandingPage } from './pages/LandingPage.jsx';
import { LearnerSelectionPage } from './pages/LearnerSelectionPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { ProfileSettingsPage } from './pages/ProfileSettingsPage.jsx';
import { RegisterPage } from './pages/RegisterPage.jsx';
import { ResetPasswordPage } from './pages/ResetPasswordPage.jsx';
import { RunStatusPage } from './pages/RunStatusPage.jsx';
import { ResultsDashboardPage } from './pages/ResultsDashboardPage.jsx';
import { ExplanationComparisonPage } from './pages/ExplanationComparisonPage.jsx';
import { LearnerAnalysisPage } from './pages/LearnerAnalysisPage.jsx';
import { RecommendationsPage } from './pages/RecommendationsPage.jsx';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
      </Route>

      <Route
        element={
          <ProtectedRoute>
            <TeacherLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/profile" element={<ProfileSettingsPage />} />
        <Route path="/experiments/new" element={<CreateExperimentPage />} />
        <Route path="/experiments/:id" element={<ExperimentDetailsPage />} />
        <Route path="/experiments/:id/edit" element={<EditExperimentPage />} />
        <Route path="/experiments/:id/explanations" element={<ExplanationEditorPage />} />
        <Route path="/experiments/:id/learners" element={<LearnerSelectionPage />} />
        <Route path="/experiments/:id/review" element={<ExperimentReviewPage />} />
        <Route path="/runs/:runId" element={<RunStatusPage />} />
        <Route path="/runs/:runId/results" element={<ResultsDashboardPage />} />
        <Route path="/runs/:runId/comparison" element={<ExplanationComparisonPage />} />
        <Route path="/runs/:runId/learners" element={<LearnerAnalysisPage />} />
        <Route path="/runs/:runId/learners/:learnerId" element={<LearnerAnalysisPage />} />
        <Route path="/runs/:runId/recommendations" element={<RecommendationsPage />} />
        <Route path="/history" element={<ExperimentHistoryPage />} />
      </Route>

      <Route element={<PublicLayout />}>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LocaleProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </LocaleProvider>
    </ErrorBoundary>
  );
}
