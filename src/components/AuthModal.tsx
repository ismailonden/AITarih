import React, { useState } from 'react';
import { LogIn, UserPlus, X, AlertCircle } from 'lucide-react';
import { ImageUpload } from './ImageUpload';
import { useAuth } from '../context/AuthContext';
import { Language } from '../../types';

interface AuthModalProps {
    isOpen: boolean;
    onClose: () => void;
    lang: Language;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, lang }) => {
    const { login, signup, verifyOtp, loading } = useAuth();

    const [authMode, setAuthMode] = useState<'login' | 'signup' | 'verify'>('login');
    const [authError, setAuthError] = useState<string | null>(null);
    const [authData, setAuthData] = useState({ name: '', email: '', password: '', bio: '', avatar: '', code: '' });

    const t = (tr: string, en: string) => lang === Language.TR ? tr : en;

    const handleAuthSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setAuthError(null);

        // SignUp
        if (authMode === 'signup') {
            if (!authData.name.trim()) return setAuthError(t("İsim gerekli.", "Name required."));
            if (!authData.email.trim()) return setAuthError(t("E-posta gerekli.", "Email required."));
            if (!authData.password || authData.password.length < 6) return setAuthError(t("Şifre en az 6 karakter olmalı.", "Password must be at least 6 chars."));

            const { error, session } = await signup(authData.email, authData.password, {
                name: authData.name,
                avatar: authData.avatar,
                bio: authData.bio
            });

            if (error) {
                setAuthError(error);
            } else if (session) {
                alert(t("Kayıt başarılı! Giriş yapılıyor.", "Signup successful! Logging in."));
                onClose();
            } else {
                // OTP/Email confirmation required or Supabase setting
                // For this app logic based on current App.tsx, it falls through here often if email confirm is on
                // But with the new Context we return session if successful.
                // If session is null but no error, it usually means "check email"
                alert(t("Lütfen e-postanızı kontrol edin ve doğrulama bağlantısına tıklayın.", "Please check your email and click the verification link."));
                onClose();
            }
            return;
        }

        // Login
        if (authMode === 'login') {
            if (!authData.email.trim()) return setAuthError(t("E-posta gerekli.", "Email required."));
            if (!authData.password) return setAuthError(t("Şifre gerekli.", "Password required."));

            console.log('Attempting login with:', authData.email);
            const { error } = await login(authData.email, authData.password);
            console.log('Login result:', { error });

            if (error) {
                console.error('Login error:', error);
                setAuthError(error);
            } else {
                console.log('Login successful, closing modal');
                onClose();
            }
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[11000] flex items-center justify-center bg-black/60 backdrop-blur-md p-4 animate-in fade-in duration-300">
            <div className="bg-white w-full max-w-sm rounded-[30px] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 text-sm max-h-[85vh] flex flex-col">
                <div className="p-5 border-b bg-slate-50/50 flex justify-between items-center shrink-0">
                    <h2 className="text-xl font-black uppercase tracking-tight flex items-center gap-2">
                        {authMode === 'login' ? <LogIn className="text-amber-600" size={20} /> : <UserPlus className="text-amber-600" size={20} />}
                        {authMode === 'login' ? t("Giriş Yap", "Login") : t("Kayıt Ol", "Sign Up")}
                    </h2>
                    <button onClick={() => { onClose(); setAuthError(null); }} className="p-2 hover:bg-slate-200 rounded-full transition-colors"><X size={20} /></button>
                </div>

                <div className="overflow-y-auto p-5 scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent">
                    <form onSubmit={handleAuthSubmit} className="space-y-4">
                        {authError && <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs font-bold flex items-center gap-2"><AlertCircle size={14} /> {authError}</div>}

                        {authMode !== 'verify' && (
                            <div className="space-y-3">
                                <div className="space-y-1">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">
                                        {authMode === 'login'
                                            ? t("E-POSTA VEYA KULLANICI ADI", "EMAIL OR USERNAME")
                                            : t("E-POSTA", "EMAIL")
                                        }
                                    </label>
                                    <input
                                        required
                                        type={authMode === 'login' ? 'text' : 'email'}
                                        className="w-full p-3 bg-slate-50 border rounded-xl focus:ring-2 focus:ring-amber-500 outline-none transition-all"
                                        value={authData.email}
                                        onChange={e => setAuthData({ ...authData, email: e.target.value })}
                                        placeholder={authMode === 'login'
                                            ? t("email@example.com veya kullaniciadi", "email@example.com or username")
                                            : "email@example.com"
                                        }
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">{t("ŞİFRE", "PASSWORD")}</label>
                                    <input
                                        required
                                        type="password"
                                        className="w-full p-3 bg-slate-50 border rounded-xl focus:ring-2 focus:ring-amber-500 outline-none transition-all"
                                        value={authData.password}
                                        onChange={e => setAuthData({ ...authData, password: e.target.value })}
                                        placeholder="******"
                                    />
                                </div>
                            </div>
                        )}

                        {authMode === 'verify' && (
                            <div className="space-y-1">
                                {/* Verification logic not fully in context yet but keeping UI */}
                                <div className="bg-amber-50 p-3 rounded-xl border border-amber-100 mb-4">
                                    <p className="text-xs text-amber-800 font-medium">
                                        {t(`Kod: 123456`, `Code: 123456`)}
                                    </p>
                                </div>
                            </div>
                        )}

                        {authMode === 'signup' && (
                            <>
                                <div className="space-y-1 mt-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">{t("KULLANICI ADI", "USERNAME")}</label>
                                    <input
                                        required
                                        type="text"
                                        className="w-full p-3 bg-slate-50 border rounded-xl focus:ring-2 focus:ring-amber-500 outline-none transition-all"
                                        value={authData.name}
                                        onChange={e => setAuthData({ ...authData, name: e.target.value })}
                                        placeholder="e.g. AhmetGezgin"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">{t("BİYO", "BIO")}</label>
                                    <textarea
                                        className="w-full p-3 bg-slate-50 border rounded-xl focus:ring-2 focus:ring-amber-500 outline-none transition-all resize-none h-20"
                                        value={authData.bio}
                                        onChange={e => setAuthData({ ...authData, bio: e.target.value })}
                                        placeholder={t("Kendinden bahset...", "Tell us about yourself...")}
                                    />
                                </div>
                                <ImageUpload
                                    label={t("PROFİL FOTOĞRAFI", "PROFILE PICTURE")}
                                    value={authData.avatar}
                                    onChange={(val) => setAuthData({ ...authData, avatar: val })}
                                />
                            </>
                        )}

                        <button type="submit" disabled={loading} className="w-full py-3 rounded-2xl bg-slate-900 text-white font-black uppercase tracking-widest hover:bg-slate-800 transition-all shadow-xl shadow-slate-900/10 mt-2 disabled:opacity-50 disabled:cursor-not-allowed">
                            {loading ? <span className="animate-spin">...</span> : (authMode === 'login' ? t("GİRİŞ YAP", "LOGIN") : (authMode === 'verify' ? t("DOĞRULA", "VERIFY") : t("KAYIT OL", "SIGN UP")))}
                        </button>

                        <div className="text-center pt-2 border-t mt-2">
                            <button
                                type="button"
                                onClick={() => { setAuthMode(authMode === 'login' ? 'signup' : 'login'); setAuthError(null); }}
                                className="text-xs font-black text-amber-600 uppercase hover:underline underline-offset-4"
                            >
                                {authMode === 'login' ? t("Hala üye değil misin? Kayıt Ol", "Not a member? Sign Up") : t("Zaten üye misin? Giriş Yap", "Already a member? Login")}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};
