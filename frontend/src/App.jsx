import { BrowserRouter, Routes, Route } from "react-router-dom";

import Header from "./components/Header";
import Footer from "./components/Footer";
import { HomeRoute, GuestRoute, ProtectedRoute } from "./components/RouteGuards";

import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import SignupPage from "./pages/SignupPage";
import ProfilePage from "./pages/ProfilePage";
import AvailabilityPage from "./pages/AvailabilityPage.jsx";
import NotificationsPage from "./pages/NotificationsPage.jsx";
import FriendRequests from "./pages/FriendRequests.jsx";
import Sessions from "./pages/Sessions";
import ChatApp from "./pages/ChatApp";
import CreateSession from "./pages/CreateSession";
import MatchDetailsPage from "./pages/MatchDetailsPage";
import AboutUs from "./pages/AboutUs";
import NotFoundPage from "./pages/NotFoundPage";

import ProfileSetup from "./pages/ProfileSetup";
import StudyPreferences from "./pages/StudyPreferences";
import UserProfile from "./pages/UserProfile";
import Dashboard from "./pages/Dashboard";
import FindBuddyPage from "./pages/recommendations.jsx";

import "./App.css";

function AppContent() {
  return (
    <div className="app-wrapper">
      <Header />

      <main className="app-main">
        <Routes>
          <Route
            path="/"
            element={
              <HomeRoute>
                <LandingPage />
              </HomeRoute>
            }
          />
          <Route
            path="/login"
            element={
              <GuestRoute>
                <LoginPage />
              </GuestRoute>
            }
          />
          <Route
            path="/signup"
            element={
              <GuestRoute>
                <SignupPage />
              </GuestRoute>
            }
          />
          <Route path="/about-us" element={<AboutUs />} />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/availability"
            element={
              <ProtectedRoute>
                <AvailabilityPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/notifications"
            element={
              <ProtectedRoute>
                <NotificationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/find-buddy"
            element={
              <ProtectedRoute>
                <FindBuddyPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/match/:userId"
            element={
              <ProtectedRoute>
                <MatchDetailsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile-setup"
            element={
              <ProtectedRoute>
                <ProfileSetup />
              </ProtectedRoute>
            }
          />
          <Route
            path="/study-preferences"
            element={
              <ProtectedRoute>
                <StudyPreferences />
              </ProtectedRoute>
            }
          />
          <Route
            path="/user-profile"
            element={
              <ProtectedRoute>
                <UserProfile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/friends"
            element={
              <ProtectedRoute>
                <FriendRequests />
              </ProtectedRoute>
            }
          />
          <Route
            path="/requests"
            element={
              <ProtectedRoute>
                <FriendRequests />
              </ProtectedRoute>
            }
          />
          <Route
            path="/sessions"
            element={
              <ProtectedRoute>
                <Sessions />
              </ProtectedRoute>
            }
          />
          <Route
            path="/create-session"
            element={
              <ProtectedRoute>
                <CreateSession />
              </ProtectedRoute>
            }
          />
          <Route
            path="/chat"
            element={
              <ProtectedRoute>
                <ChatApp />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>

      <Footer />
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}

export default App;
