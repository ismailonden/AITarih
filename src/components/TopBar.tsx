import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { LogIn, User as UserIcon, Settings, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../services/supabase';

export const TopBar: React.FC = () => {
    const { currentUser } = useAuth();
    const [showLoginModal, setShowLoginModal] = useState(false);
    const [loginEmail, setLoginEmail] = useState('');
    const [loginPassword, setLoginPassword] = useState('');
    const [loginLoading, setLoginLoading] = useState(false);

    const isAdmin = currentUser?.role === 'admin';

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoginLoading(true);
        const { error } = await supabase.auth.signInWithPassword({
            email: loginEmail,
            password: loginPassword
        });
        if (error) {
            alert(error.message);
        } else {
            setShowLoginModal(false);
            window.location.reload();
        }
        setLoginLoading(false);
    };

    return (
        <>
            <header
                className="fixed top-0 left-0 right-0 z-[1000] px-4 py-2 flex items-center justify-between"
                style={{
                    background: 'linear-gradient(to right, #3d3529, #5c4f3d, #3d3529)',
                    fontFamily: "'Special Elite', cursive"
                }}
            >
                {/* Logo */}
                <Link to="/" className="text-[#d4c4a8] text-lg font-bold hover:text-white transition-colors">
                    AI Tarih
                </Link>

                {/* Right Actions */}
                <div className="flex items-center gap-3">
                    {currentUser ? (
                        <>
                            {/* Admin Link */}
                            {isAdmin && (
                                <Link
                                    to="/admin"
                                    className="flex items-center gap-1 px-3 py-1.5 bg-[#8b7355] text-white rounded text-xs hover:bg-[#6d5a44] transition-colors"
                                >
                                    <Settings size={14} /> Admin
                                </Link>
                            )}

                            {/* User Avatar */}
                            <Link
                                to="/dashboard"
                                className="flex items-center gap-2"
                            >
                                <div className="w-8 h-8 rounded-full border-2 border-[#d4c4a8] overflow-hidden bg-[#5c4f3d] flex items-center justify-center">
                                    {currentUser.avatar ? (
                                        <img src={currentUser.avatar} alt={currentUser.name} className="w-full h-full object-cover" />
                                    ) : (
                                        <UserIcon size={16} className="text-[#d4c4a8]" />
                                    )}
                                </div>
                                <span className="text-[#d4c4a8] text-sm hidden sm:block">{currentUser.name}</span>
                            </Link>
                        </>
                    ) : (
                        <button
                            onClick={() => setShowLoginModal(true)}
                            className="flex items-center gap-2 px-4 py-2 bg-[#d4764e] text-white rounded hover:bg-[#c44536] transition-colors text-sm"
                        >
                            <LogIn size={16} /> GİRİŞ YAP
                        </button>
                    )}
                </div>
            </header>

            {/* Login Modal */}
            {showLoginModal && (
                <div className="fixed inset-0 bg-black/50 z-[2000] flex items-center justify-center p-4">
                    <div className="bg-white rounded-xl p-6 w-full max-w-sm shadow-2xl">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-xl font-bold text-slate-800">Giriş Yap</h2>
                            <button onClick={() => setShowLoginModal(false)} className="text-slate-400 hover:text-slate-600">
                                <X size={20} />
                            </button>
                        </div>
                        <form onSubmit={handleLogin}>
                            <input
                                type="email"
                                placeholder="E-posta"
                                value={loginEmail}
                                onChange={e => setLoginEmail(e.target.value)}
                                className="w-full p-3 border rounded mb-3 focus:outline-none focus:ring-2 focus:ring-amber-500"
                                required
                            />
                            <input
                                type="password"
                                placeholder="Şifre"
                                value={loginPassword}
                                onChange={e => setLoginPassword(e.target.value)}
                                className="w-full p-3 border rounded mb-4 focus:outline-none focus:ring-2 focus:ring-amber-500"
                                required
                            />
                            <button
                                type="submit"
                                disabled={loginLoading}
                                className="w-full py-3 bg-amber-500 text-white font-bold rounded hover:bg-amber-600 transition-colors"
                            >
                                {loginLoading ? 'Giriş yapılıyor...' : 'GİRİŞ YAP'}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
};
