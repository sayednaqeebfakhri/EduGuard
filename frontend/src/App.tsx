import { useState, useEffect, lazy, Suspense } from 'react';

import { AuthProvider, useAuth } from './contexts/AuthContext';

import { Navigation } from './components/Navigation';



const Home = lazy(() => import('./pages/Home').then((m) => ({ default: m.Home })));

const Login = lazy(() => import('./pages/Login').then((m) => ({ default: m.Login })));

const Register = lazy(() => import('./pages/Register').then((m) => ({ default: m.Register })));

const Dashboard = lazy(() => import('./pages/Dashboard').then((m) => ({ default: m.Dashboard })));

const StudentDashboard = lazy(() =>

  import('./pages/StudentDashboard').then((m) => ({ default: m.StudentDashboard })),

);

const GpaPredictionPage = lazy(() =>

  import('./pages/GpaPredictionPage').then((m) => ({ default: m.GpaPredictionPage })),

);

const AdminLogin = lazy(() => import('./pages/AdminLogin').then((m) => ({ default: m.AdminLogin })));

const AdminDashboard = lazy(() =>

  import('./pages/AdminDashboard').then((m) => ({ default: m.AdminDashboard })),

);



type Page = 'home' | 'login' | 'register' | 'dashboard' | 'gpa-predictor' | 'admin-login' | 'admin-dashboard';



const ADMIN_PAGES: Page[] = ['admin-login', 'admin-dashboard'];



function readInitialPageFromHash(): Page | null {

  if (typeof window === 'undefined') return null;

  const hash = window.location.hash.replace('#', '').toLowerCase();

  if (hash === 'admin' || hash === 'admin-login' || hash === '/admin') {

    return 'admin-login';

  }

  return null;

}



function PageLoader() {

  return (

    <div className="min-h-[40vh] flex items-center justify-center">

      <div className="text-center">

        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-teal-500 mx-auto" />

        <p className="mt-3 text-sm text-slate-400">Loading…</p>

      </div>

    </div>

  );

}



function AppContent() {

  const { user, profile, loading } = useAuth();

  const [currentPage, setCurrentPage] = useState<Page>(() => readInitialPageFromHash() ?? 'home');



  const isAdmin = profile?.role === 'admin';

  const isStudent = profile?.role === 'student';



  useEffect(() => {

    if (!user) return;

    if (isAdmin) {

      if (currentPage !== 'admin-dashboard') {

        setCurrentPage('admin-dashboard');

      }

      return;

    }

    if (currentPage === 'admin-login' || currentPage === 'admin-dashboard') {

      setCurrentPage('dashboard');

      return;

    }

    if (['login', 'register', 'home'].includes(currentPage)) {

      setCurrentPage('dashboard');

    }

  }, [user, isAdmin]);



  useEffect(() => {

    if (!user && currentPage === 'admin-dashboard') {

      setCurrentPage('admin-login');

    }

  }, [user, currentPage]);



  const handleNavigate = (page: string) => {

    setCurrentPage(page as Page);

  };



  if (loading) {

    return (

      <div className="min-h-screen bg-edu-bg flex items-center justify-center">

        <div className="text-center">

          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-500 mx-auto"></div>

          <p className="mt-4 text-slate-400">Loading...</p>

        </div>

      </div>

    );

  }



  const hideChrome = ADMIN_PAGES.includes(currentPage);



  if (currentPage === 'admin-login') {

    if (user && isAdmin) {

      return (

        <Suspense fallback={<PageLoader />}>

          <AdminDashboard onNavigate={handleNavigate} />

        </Suspense>

      );

    }

    return (

      <Suspense fallback={<PageLoader />}>

        <AdminLogin onNavigate={handleNavigate} />

      </Suspense>

    );

  }



  if (currentPage === 'admin-dashboard') {

    if (!user || !isAdmin) {

      return (

        <Suspense fallback={<PageLoader />}>

          <AdminLogin onNavigate={handleNavigate} />

        </Suspense>

      );

    }

    return (

      <Suspense fallback={<PageLoader />}>

        <AdminDashboard onNavigate={handleNavigate} />

      </Suspense>

    );

  }



  return (

    <div className="min-h-screen bg-edu-bg">

      {!hideChrome && <Navigation currentPage={currentPage} onNavigate={handleNavigate} />}



      <Suspense fallback={<PageLoader />}>

        {currentPage === 'home' && <Home onNavigate={handleNavigate} />}

        {currentPage === 'login' && <Login onNavigate={handleNavigate} />}

        {currentPage === 'register' && <Register onNavigate={handleNavigate} />}

        {currentPage === 'dashboard' && user && (isStudent ? <StudentDashboard /> : <Dashboard />)}

        {currentPage === 'gpa-predictor' && user && isStudent && <GpaPredictionPage />}

      </Suspense>

    </div>

  );

}



function App() {

  return (

    <AuthProvider>

      <AppContent />

    </AuthProvider>

  );

}



export default App;

