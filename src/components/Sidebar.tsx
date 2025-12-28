import React, { useState, useMemo } from 'react';
import { History, Clock, Tag, ShieldCheck, Users, Heart, LogOut, LogIn } from 'lucide-react';
import { User, HistoryPhoto, Language } from '../../types';
import { useAuth } from '../context/AuthContext';

interface SidebarProps {
    photos: HistoryPhoto[];
    users: User[];
    onFocusPhoto: (photo: HistoryPhoto) => void;
    selectedTag: string | null;
    onSelectTag: (tag: string | null) => void;
    lang: Language;
    onApproveUser: (userId: string) => void;
    onOpenAuth: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
    photos,
    users,
    onFocusPhoto,
    selectedTag,
    onSelectTag,
    lang,
    onApproveUser,
    onOpenAuth
}) => {
    const { currentUser, logout, updateUserPass } = useAuth();
    const [passwordChange, setPasswordChange] = useState('');

    const t = (tr: string, en: string) => lang === Language.TR ? tr : en;

    const isAdmin = currentUser?.role === 'admin';

    const tagCloud = useMemo(() => {
        const tags: Record<string, number> = {};
        photos.forEach(p => p.tags.forEach(t => tags[t] = (tags[t] || 0) + 1));
        return Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 8);
    }, [photos]);

    const handleChangePassword = async () => {
        if (!passwordChange || passwordChange.length < 6) return alert("Password too short");

        const { error } = await updateUserPass(passwordChange);
        if (error) alert(error);
        else {
            alert("Password updated!");
            setPasswordChange('');
        }
    };

    return (
        <div className="w-80 bg-white border-r border-slate-200 z-[1000] flex flex-col shadow-2xl relative shrink-0">
            <div className="p-6 border-b flex items-center gap-3 bg-slate-50">
                <div className="bg-amber-100 p-2 rounded-xl"><History className="text-amber-600" size={24} /></div>
                <div>
                    <h1 className="text-lg font-black tracking-tight text-slate-800 uppercase">{t("Tarih Haritası", "History Map")}</h1>
                    <p className="text-[10px] text-slate-500 font-medium tracking-widest uppercase">Keşfet & Paylaş</p>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar">
                {/* Recent Photos */}
                <div className="p-5 border-b">
                    <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                        <Clock size={14} /> {t("SON FOTOĞRAFLAR", "RECENT PHOTOS")}
                    </h3>
                    <div className="space-y-3">
                        {photos.slice(0, 5).map(photo => (
                            <div key={photo.id} className="flex gap-3 cursor-pointer group hover:bg-slate-50 p-2 rounded-xl transition-all -mx-2" onClick={() => onFocusPhoto(photo)}>
                                <img src={photo.imageUrl} className="w-12 h-12 rounded-lg object-cover shadow-sm bg-slate-200" />
                                <div className="flex-1 min-w-0">
                                    <h4 className="font-bold text-sm text-slate-700 truncate group-hover:text-amber-600 transition-colors">{photo.title}</h4>
                                    <span className="text-[10px] font-bold px-1.5 py-0.5 bg-slate-100 text-slate-500 rounded-md mt-1 inline-block">{photo.year}</span>
                                    {photo.status === 'pending' && <span className="text-[10px] font-bold px-1.5 py-0.5 bg-amber-100 text-amber-600 rounded-md mt-1 inline-block ml-2">Wait</span>}
                                </div>
                            </div>
                        ))}
                        {photos.length === 0 && <p className="text-sm text-slate-400 italic">Henüz fotoğraf yok.</p>}
                    </div>
                </div>

                {/* Popular Tags */}
                <div className="p-5 border-b">
                    <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                        <Tag size={14} /> {t("POPÜLER ETİKETLER", "POPULAR TAGS")}
                    </h3>
                    <div className="flex flex-wrap gap-2">
                        {tagCloud.map(([tag, count]) => (
                            <button key={tag} onClick={() => onSelectTag(selectedTag === tag ? null : tag)}
                                style={{ fontFamily: "'Cinzel', serif" }}
                                className={`text-[11px] px-3 py-1.5 rounded-full font-bold border transition-all ${selectedTag === tag ? 'bg-amber-600 text-white border-amber-600 shadow-md transform scale-105' : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-amber-300 hover:text-amber-600'}`}>
                                #{tag} <span className="opacity-50 ml-1 text-[9px] font-sans">{count}</span>
                            </button>
                        ))}
                    </div>
                </div>

                {/* Admin Dashboard: Pending Members - ONLY for Admin */}
                {isAdmin && (
                    <div className="p-5 border-b bg-amber-50">
                        <h3 className="text-xs font-black text-amber-800 uppercase tracking-widest mb-4 flex items-center gap-2">
                            <ShieldCheck size={14} /> {t("ONAY BEKLEYENLER", "PENDING MEMBERS")}
                        </h3>
                        <div className="space-y-3">
                            {users.filter(u => u.status === 'pending').map(user => (
                                <div key={user.id} className="flex items-center justify-between bg-white p-3 rounded-xl shadow-sm">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <img src={user.avatar} className="w-8 h-8 rounded-full" />
                                        <span className="text-xs font-bold truncate">{user.name}</span>
                                    </div>
                                    <button
                                        onClick={() => onApproveUser(user.id)}
                                        className="bg-green-500 text-white px-3 py-1 rounded-lg text-[10px] font-bold hover:bg-green-600"
                                    >
                                        ONAYLA
                                    </button>
                                </div>
                            ))}
                            {users.filter(u => u.status === 'pending').length === 0 && <p className="text-xs text-amber-600/50 italic">Bekleyen üye yok.</p>}
                        </div>
                    </div>
                )}

                {/* Members */}
                <div className="p-5">
                    <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                        <Users size={14} /> {t("ÜYELER", "MEMBERS")}
                    </h3>
                    <div className="space-y-3">
                        {users.slice(0, 5).map(user => (
                            <div key={user.id} className="flex items-center gap-3 group cursor-pointer hover:bg-slate-50 p-2 rounded-xl transition-all -mx-2">
                                <img src={user.avatar} className="w-8 h-8 rounded-full object-cover ring-2 ring-white shadow-sm" />
                                <div className="flex-1 min-w-0">
                                    <h4 className="font-bold text-xs text-slate-700 truncate">{user.name}</h4>
                                    <p className="text-[10px] text-slate-400 truncate">{user.views} views</p>
                                </div>
                                <button className="p-1.5 text-slate-300 hover:text-rose-500 rounded-full hover:bg-rose-50 transition-colors"><Heart size={14} /></button>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Auth & Profile Settings in Sidebar */}
            <div className="p-4 border-t space-y-3 bg-slate-50">
                {currentUser ? (
                    <div className="space-y-3">
                        <div className="p-3 bg-white rounded-xl border border-slate-200">
                            <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">{t("ŞİFRE DEĞİŞTİR", "CHANGE PASSWORD")}</h4>
                            <div className="flex gap-2">
                                <input
                                    type="password"
                                    className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs outline-none focus:border-amber-500"
                                    placeholder="******"
                                    value={passwordChange}
                                    onChange={e => setPasswordChange(e.target.value)}
                                />
                                <button onClick={handleChangePassword} className="bg-slate-900 text-white px-3 py-1 rounded-lg text-[10px] font-bold hover:bg-slate-700">OK</button>
                            </div>
                        </div>

                        <button onClick={logout} className="w-full bg-red-50 text-red-600 py-3 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-red-100 transition-colors">
                            <LogOut size={16} />
                            {t("ÇIKIŞ YAP", "LOGOUT")} ({currentUser.name})
                        </button>
                    </div>
                ) : (
                    <button onClick={onOpenAuth} className="w-full bg-slate-900 text-white py-3 rounded-xl font-bold hover:bg-slate-800 transition-colors flex items-center justify-center gap-2 shadow-lg shadow-slate-900/20">
                        <LogIn size={16} />
                        {t("GİRİŞ YAP / LOGIN", "LOGIN / SIGNUP")}
                    </button>
                )}
            </div>
        </div>
    );
};
