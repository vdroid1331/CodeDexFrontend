import { QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import { BrowserRouter, Link, Outlet, Route, Routes } from "react-router";

import { queryClient } from "./api/queries";
import DailyVisit from "./components/DailyVisit";
import ErrorBoundary from "./components/ErrorBoundary";
import Navbar from "./components/Navbar";
import RequireUser from "./components/RequireUser";
import SiteBanner from "./components/SiteBanner";
import SocketProvider from "./components/SocketProvider";
import { Loading } from "./components/States";
import WarningNotice from "./components/WarningNotice";
import LoginPage from "./pages/Account/LoginPage";
import { ForgotPasswordPage, ResetPasswordPage } from "./pages/Account/PasswordPages";
import RegisterPage from "./pages/Account/RegisterPage";
import VerifyEmailPage from "./pages/Account/VerifyEmailPage";
import ProblemPage from "./pages/Description/ProblemPage";
import HomePage from "./pages/Home/HomePage";
import ProblemList from "./pages/Problems/ProblemList";

const AdminPages = lazy(() => import("./pages/Admin/AdminPages"));
const CoinsPage = lazy(() => import("./pages/Coins/CoinsPage"));
const ArticlePage = lazy(() => import("./pages/Learn/ArticlePage"));
const ContestPage = lazy(() => import("./pages/Contests/ContestPage"));
const ContestProblemPage = lazy(() => import("./pages/Contests/ContestProblemPage"));
const ContestsPage = lazy(() => import("./pages/Contests/ContestsPage"));
const DiscussPage = lazy(() => import("./pages/Discuss/DiscussPage"));
const EditListPage = lazy(() => import("./pages/Practice/EditListPage"));
const EditPostPage = lazy(() => import("./pages/Discuss/WritePostPage").then(({ EditPostPage }) => ({ default: EditPostPage })));
const InterviewPage = lazy(() => import("./pages/Interviews/InterviewPage"));
const InterviewProblemPage = lazy(() => import("./pages/Interviews/InterviewProblemPage"));
const InterviewsPage = lazy(() => import("./pages/Interviews/InterviewsPage"));
const LearnPage = lazy(() => import("./pages/Learn/LearnPage"));
const ListPage = lazy(() => import("./pages/Practice/ListPage"));
const ListsPage = lazy(() => import("./pages/Practice/ListsPage"));
const LoopPage = lazy(() => import("./pages/Loops/LoopPage"));
const LoopRunPage = lazy(() => import("./pages/Loops/LoopRunPage"));
const LoopsPage = lazy(() => import("./pages/Loops/LoopsPage"));
const NewPostPage = lazy(() => import("./pages/Discuss/WritePostPage").then(({ NewPostPage }) => ({ default: NewPostPage })));
const NotesPage = lazy(() => import("./pages/Practice/NotesPage"));
const NotificationsPage = lazy(() => import("./pages/Account/NotificationsPage"));
const PairPage = lazy(() => import("./pages/Pair/PairPage"));
const PostPage = lazy(() => import("./pages/Discuss/PostPage"));
const PremiumPage = lazy(() => import("./pages/Premium/PremiumPage"));
const ProfilePage = lazy(() => import("./pages/Profile/ProfilePage"));
const RatingsPage = lazy(() => import("./pages/Contests/RatingsPage"));
const ProjectPage = lazy(() => import("./pages/Learn/ProjectPage"));
const ProjectsPage = lazy(() => import("./pages/Learn/ProjectsPage"));
const RoadmapPage = lazy(() => import("./pages/Learn/RoadmapPage"));
const SettingsPage = lazy(() => import("./pages/Account/SettingsPage"));
const StoriesPage = lazy(() => import("./pages/Stories/StoriesPage"));
const StoryPage = lazy(() => import("./pages/Stories/StoryPage"));
const SubmissionPage = lazy(() => import("./pages/Submissions/SubmissionPage"));
const SubmissionsPage = lazy(() => import("./pages/Submissions/SubmissionsPage"));
const WorkspacePage = lazy(() => import("./pages/Workspace/WorkspacePage"));
const TestPage = lazy(() => import("./pages/Questions/TestPage"));
const TestsPage = lazy(() => import("./pages/Questions/TestsPage"));

/** The problem pages are not in here: they use the whole window. */
function WithNavbar() {
  return (
    <>
      <SiteBanner />
      <WarningNotice />
      <Navbar />
      <Suspense
        fallback={
          <main className="page">
            <Loading />
          </main>
        }
      >
        <Outlet />
      </Suspense>
    </>
  );
}

function NotFound() {
  return (
    <main className="page">
      <h1>Page not found</h1>
      <Link className="btn btn-sm mt-4" to="/problems">
        Go to the problems
      </Link>
    </main>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <SocketProvider>
          <DailyVisit />
          <BrowserRouter>
            <Routes>
              <Route path="/problems/:idOrSlug" element={<ProblemPage />} />
              <Route
                element={
                  <Suspense fallback={<p className="p-8">Loading…</p>}>
                    <Outlet />
                  </Suspense>
                }
              >
                <Route path="/contests/:id/problems/:problemId" element={<ContestProblemPage />} />
                <Route path="/interviews/:id/problems/:problemId" element={<InterviewProblemPage />} />
                <Route path="/pair/:roomId" element={<PairPage />} />
                <Route path="/projects/:slug/workspace" element={<WorkspacePage />} />
              </Route>
              <Route element={<WithNavbar />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/problems" element={<ProblemList />} />
                <Route path="/lists" element={<ListsPage />} />
                <Route path="/lists/:id" element={<ListPage />} />
                <Route path="/learn" element={<LearnPage />} />
                <Route path="/learn/:slug" element={<ArticlePage />} />
                <Route path="/roadmaps/:slug" element={<RoadmapPage />} />
                <Route path="/projects" element={<ProjectsPage />} />
                <Route path="/projects/:slug" element={<ProjectPage />} />
                <Route path="/loops" element={<LoopsPage />} />
                <Route path="/loops/:slug" element={<LoopPage />} />
                <Route path="/contests" element={<ContestsPage />} />
                <Route path="/contests/:id" element={<ContestPage />} />
                <Route path="/ratings" element={<RatingsPage />} />
                <Route path="/premium" element={<PremiumPage />} />
                <Route path="/coins" element={<CoinsPage />} />
                <Route path="/discuss" element={<DiscussPage />} />
                <Route path="/discuss/:id" element={<PostPage />} />
                <Route path="/u/:username" element={<ProfilePage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/verify-email" element={<VerifyEmailPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route element={<RequireUser />}>
                  <Route path="/interviews" element={<InterviewsPage />} />
                  <Route path="/interviews/:id" element={<InterviewPage />} />
                  <Route path="/loops/runs/:id" element={<LoopRunPage />} />
                  <Route path="/tests" element={<TestsPage />} />
                  <Route path="/tests/:id" element={<TestPage />} />
                  <Route path="/stories" element={<StoriesPage />} />
                  <Route path="/stories/new" element={<StoryPage />} />
                  <Route path="/stories/:id" element={<StoryPage />} />
                  <Route path="/submissions" element={<SubmissionsPage />} />
                  <Route path="/submissions/:id" element={<SubmissionPage />} />
                  <Route path="/lists/:id/edit" element={<EditListPage />} />
                  <Route path="/discuss/new" element={<NewPostPage />} />
                  <Route path="/discuss/:id/edit" element={<EditPostPage />} />
                  <Route path="/notes" element={<NotesPage />} />
                  <Route path="/notifications" element={<NotificationsPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/admin/*" element={<AdminPages />} />
                </Route>
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </SocketProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
