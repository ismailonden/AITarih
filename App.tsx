import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Home } from './src/pages/Home';
import { Admin } from './src/pages/Admin';
import { Profile } from './src/pages/Profile';
import { PhotoDetail } from './src/pages/PhotoDetail';
import { UserDashboard } from './src/pages/UserDashboard';
import { About } from './src/pages/About';
import { EditPhoto } from './src/pages/EditPhoto';

const App: React.FC = () => {
  return (
    <BrowserRouter>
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
    </BrowserRouter>
  );
};

export default App;
