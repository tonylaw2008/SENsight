import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, Navigate, Outlet, useLocation } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';

// Layout
import AppLayout from '@/components/layout/AppLayout';

// Pages
import Dashboard from '@/pages/Dashboard';
import StudentList from '@/pages/StudentList';
import StudentProfile from '@/pages/StudentProfile';
import Notifications from '@/pages/Notifications';
import AdminPermissions from '@/pages/AdminPermissions';
import TrainingLibrary from '@/pages/TrainingLibrary';
import StudentGoals from '@/pages/StudentGoals';
import ContactBook from '@/pages/ContactBook';
import TherapyDashboard from '@/pages/TherapyDashboard';
import WatchlistDashboard from '@/pages/WatchlistDashboard';
import SkillDimensionsAdmin from '@/pages/SkillDimensionsAdmin';
import UserManagement from '@/pages/UserManagement';
import AnnualReport from '@/pages/AnnualReport';
import SignIn from '@/pages/SignIn';
const ProtectedRoutes = () => {
  const location = useLocation();
  const { isAuthenticated, isLoadingAuth, isLoadingPublicSettings } = useAuth();

  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-sm text-muted-foreground">載入中...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth/sign-in" replace state={{ from: location }} />;
  }

  return <Outlet />;
};

const AuthenticatedApp = () => {
  return (
    <Routes>
      <Route path="/auth/sign-in" element={<SignIn />} />
      <Route element={<ProtectedRoutes />}>
        <Route path="/" element={<Navigate to="/Dashboard" replace />} />
        <Route element={<AppLayout />}>
          <Route path="/Dashboard" element={<Dashboard />} />
          <Route path="/StudentList" element={<StudentList />} />
          <Route path="/StudentProfile" element={<StudentProfile />} />
          <Route path="/Notifications" element={<Notifications />} />
          <Route path="/AdminPermissions" element={<AdminPermissions />} />
          <Route path="/SkillDimensions" element={<SkillDimensionsAdmin />} />
          <Route path="/TrainingLibrary" element={<TrainingLibrary />} />
          <Route path="/StudentGoals" element={<StudentGoals />} />
          <Route path="/ContactBook" element={<ContactBook />} />
          <Route path="/TherapyDashboard" element={<TherapyDashboard />} />
          <Route path="/Watchlist" element={<WatchlistDashboard />} />
          <Route path="/UserManagement" element={<UserManagement />} />
          <Route path="/AnnualReport" element={<AnnualReport />} />
        </Route>
      </Route>
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};

function App() {
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <AuthenticatedApp />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App