import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Home } from './src/pages/Home';

// Lazy load secondary pages for faster initial load
const Admin = lazy(() => import('./src/pages/Admin').then(m => ({ default: m.Admin })));
const Profile = lazy(() => import('./src/pages/Profile').then(m => ({ default: m.Profile })));
const PhotoDetail = lazy(() => import('./src/pages/PhotoDetail').then(m => ({ default: m.PhotoDetail })));
const UserDashboard = lazy(() => import('./src/pages/UserDashboard').then(m => ({ default: m.UserDashboard })));
const About = lazy(() => import('./src/pages/About').then(m => ({ default: m.About })));
const EditPhoto = lazy(() => import('./src/pages/EditPhoto').then(m => ({ default: m.EditPhoto })));

// Loading fallback
const PageLoader = () => (
  <div style={{
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100vh',
    background: '#F5F0E1',
    fontFamily: "'Playfair Display', serif",
    color: '#5C4A32',
    fontSize: '1.2rem'
  }}>
    <div style={{ textAlign: 'center' }}>
      <div style={{
        width: 40, height: 40,
        border: '4px solid #D4C4A8',
        borderTop: '4px solid #D4764E',
        borderRadius: '50%',
        animation: 'spin 0.8s linear infinite',
        margin: '0 auto 1rem'
      }} />
      Yükleniyor...
    </div>
  </div>
);

const App: React.FC = () => {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/dashboard" element={<UserDashboard />} />
          <Route path="/profile/:username" element={<Profile />} />
          <Route path="/user/:username" element={<Profile />} />
          <Route path="/photo/:id" element={<PhotoDetail />} />
          <Route path="/edit/:id" element={<EditPhoto />} />
          <Route path="/about" element={<About />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
};

export default App;
