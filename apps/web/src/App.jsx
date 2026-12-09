import { AuthProvider, SessionStatus, useAuth } from './context/AuthContext';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import MemberDashboard from './pages/MemberDashboard';
import MemberAccount from './pages/MemberAccount';
import PlansPage from './pages/PlansPage';
import BookSlotPage from './pages/BookSlotPage';

function HomeRoute() {
  const { user, status } = useAuth();
  if (status !== 'ready') return <SessionStatus />;
  return user ? <Navigate to="/portal" replace /> : <LandingPage />;
}

function ProtectedRoute() {
  const { user, status } = useAuth();
  if (status !== 'ready') return <SessionStatus />;
  if (!user) return <Navigate to="/login" replace />;
  return <Outlet />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<HomeRoute />} />
          <Route path="/login" element={<LoginPage key="login" />} />
          <Route path="/signup" element={<LoginPage key="signup" mode="signup" />} />
          <Route path="/verify-otp" element={<LoginPage key="verify" mode="verify" />} />

          <Route element={<ProtectedRoute />}>
            <Route path="/portal" element={<MemberDashboard />} />
            <Route path="/portal/plans" element={<PlansPage />} />
            <Route path="/portal/book" element={<BookSlotPage />} />
            <Route path="/portal/account" element={<MemberAccount />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
