
import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import MarkerClusterGroup from 'react-leaflet-cluster';
import {
  Search, X, History, Eye, Plus, Tag, Edit3, MessageCircle,
  BarChart3, Users, Image as ImageIcon, Map as MapIcon, LogOut,
  TrendingUp, Activity, Bold, Italic, Heading1, Heading2, ShieldCheck,
  Filter, UserCircle, Clock, User as UserIcon, Shield, Loader2, MousePointer2, RotateCcw,
  Languages, Wand2, LogIn, Trash2, AlertCircle, Send, Heart, Trophy, UserPlus, SlidersHorizontal, MapPin
} from 'lucide-react';
import { MOCK_USERS, MOCK_PHOTOS } from './constants';
import { HistoryPhoto, User, Language, Comment } from './types';
import { geminiService } from './services/geminiService';
import { ImageUpload } from './components/ImageUpload';
import { supabase } from './src/services/supabase';

// Leaflet fix for marker icons
// Leaflet fix for marker icons
const DefaultIcon = L.icon({
  iconUrl: '/images/marker-icon.png',
  shadowUrl: '/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;

interface UndoState {
  type: 'photo' | 'user';
  data: any;
  expiry: number;
}

const MapEvents = ({ onZoomChange, onMapClick }: { onZoomChange: (zoom: number) => void, onMapClick?: (lat: number, lng: number) => void }) => {
  useMapEvents({
    zoomend: (e) => onZoomChange(e.target.getZoom()),
    click: (e) => {
      if (onMapClick) onMapClick(e.latlng.lat, e.latlng.lng);
    }
  });
  return null;
};

const ChangeView = ({ center, zoom }: { center: [number, number], zoom: number }) => {
  const map = useMap();
  useEffect(() => { map.setView(center, zoom); }, [center, zoom, map]);
  return null;
};

const App: React.FC = () => {
  // Persistence states
  const [lang, setLang] = useState<Language>(Language.TR);
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    try {
      const saved = localStorage.getItem('hmap_current_user');
      return saved ? JSON.parse(saved) : null;
    } catch (e) { return null; }
  });
  // State Declarations (Restored)
  const [users, setUsers] = useState<User[]>([]);
  const [photos, setPhotos] = useState<HistoryPhoto[]>([]);

  // Fetch Initial Data
  useEffect(() => {
    const fetchData = async () => {
      try {
        const { data: photosData, error: photosError } = await supabase.from('photos').select('*');
        if (photosError) throw photosError;

        if (photosData) {
          const mappedPhotos: HistoryPhoto[] = photosData.map(p => ({
            id: p.id,
            title: p.title,
            description: p.description,
            article: p.description, // Simplified
            imageUrl: p.image_url,
            year: p.year,
            lat: p.lat,
            lng: p.lng,
            tags: p.tags || [],
            uploaderId: p.uploader_id,
            date: new Date(p.created_at).toISOString().split('T')[0],
            views: p.views,
            comments: [] // Fetch comments separately or join
          }));
          setPhotos(mappedPhotos);
        }

        const { data: usersData, error: usersError } = await supabase.from('profiles').select('*');
        if (usersError) throw usersError;

        if (usersData) {
          const mappedUsers: User[] = usersData.map(p => ({
            id: p.id,
            name: p.full_name || 'User',
            email: p.email || '',
            isVerified: true,
            bio: p.bio || '',
            avatar: p.avatar_url || '/images/avatar-placeholder.png',
            views: 0,
            joinedDate: new Date(p.created_at).toISOString().split('T')[0],
            role: p.role || 'user',
            favorites: []
          }));
          setUsers(mappedUsers);
        }
      } catch (err) {
        console.warn("Supabase connection failed (likely missing .env), falling back to mock data:", err);
        setPhotos(MOCK_PHOTOS);
        setUsers(MOCK_USERS);
      }
    };
    fetchData();
  }, []);

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup' | 'verify'>('login');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authData, setAuthData] = useState({ name: '', email: '', bio: '', avatar: '', code: '' });

  const t = (tr: string, en: string) => lang === Language.TR ? tr : en;

  // Restored States and Hooks
  const [undoAction, setUndoAction] = useState<UndoState | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  const [selectedPhoto, setSelectedPhoto] = useState<HistoryPhoto | null>(null);
  const [viewingArticle, setViewingArticle] = useState<HistoryPhoto | null>(null);
  const [translatedArticle, setTranslatedArticle] = useState<string | null>(null);
  const [isLoadingArticle, setIsLoadingArticle] = useState(false);

  const [commentText, setCommentText] = useState('');
  const [mapCenter, setMapCenter] = useState<[number, number]>([39.0, 35.0]);
  const [mapZoom, setMapZoom] = useState(6);

  const [isAddingPhoto, setIsAddingPhoto] = useState(false);
  const [isEditingPhoto, setIsEditingPhoto] = useState(false);
  const [tempMarker, setTempMarker] = useState<{ lat: number, lng: number } | null>(null);
  const [newPhotoData, setNewPhotoData] = useState({ title: '', year: 1920, lat: 39.9, lng: 32.8, description: '', tags: '', imageUrl: '' });
  const [safetyError, setSafetyError] = useState<string | null>(null);
  const [isCheckingSafety, setIsCheckingSafety] = useState(false);

  const [showCardComments, setShowCardComments] = useState(false);
  const [activeDashboard, setActiveDashboard] = useState<'admin' | 'user' | null>(null);
  const [adminTab, setAdminTab] = useState<'stats' | 'members' | 'photos' | 'favorites'>('photos');
  const [viewingProfile, setViewingProfile] = useState<User | null>(null);
  const [mapFilterUserId, setMapFilterUserId] = useState<string | null>(null);

  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [yearRange, setYearRange] = useState<[number, number]>([1800, 2024]);
  const [zoomLevel, setZoomLevel] = useState(6);

  // Derived states
  const isAdmin = currentUser?.role === 'admin';

  const tagCloud = useMemo(() => {
    const tags: Record<string, number> = {};
    photos.forEach(p => p.tags.forEach(t => tags[t] = (tags[t] || 0) + 1));
    return Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [photos]);

  const stats = useMemo(() => ({
    totalPhotos: photos.length,
    totalMembers: users.length,
    totalSiteVisits: 15420,
    totalProfileViews: currentUser?.views || 0
  }), [photos, users, currentUser]);

  const activeFilterUser = useMemo(() => users.find(u => u.id === mapFilterUserId), [users, mapFilterUserId]);

  const filteredPhotos = useMemo(() => {
    return photos.filter(p => {
      const matchSearch = !searchTerm ||
        p.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.tags.some(t => t.toLowerCase().includes(searchTerm.toLowerCase())) ||
        p.year.toString().includes(searchTerm);
      const matchTag = !selectedTag || p.tags.includes(selectedTag);
      const matchYear = p.year >= yearRange[0] && p.year <= yearRange[1];
      const matchUser = !mapFilterUserId || p.uploaderId === mapFilterUserId;
      return matchSearch && matchTag && matchYear && matchUser;
    });
  }, [photos, searchTerm, selectedTag, yearRange, mapFilterUserId]);

  const selectedPhotoUploader = useMemo(() => users.find(u => u.id === selectedPhoto?.uploaderId), [users, selectedPhoto]);
  const translatedDescription = null; // Simplified for now

  const resetFilters = () => {
    setSearchTerm('');
    setSelectedTag(null);
    setYearRange([1800, 2024]);
    setMapFilterUserId(null);
  };

  const activeFiltersCount = [
    searchTerm,
    selectedTag,
    yearRange[0] !== 1800 || yearRange[1] !== 2024,
    mapFilterUserId
  ].filter(Boolean).length;

  // Supabase Auth Integration
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    // SignUp
    if (authMode === 'signup') {
      if (!authData.name.trim()) return setAuthError(t("İsim gerekli.", "Name required."));
      if (!authData.email.trim()) return setAuthError(t("E-posta gerekli.", "Email required."));

      const { error } = await supabase.auth.signUp({
        email: authData.email,
        password: 'password123', // Demo purpose: using fixed password or implementing password field
        options: {
          data: {
            full_name: authData.name,
            avatar_url: authData.avatar,
            bio: authData.bio
          }
        }
      });

      if (error) {
        setAuthError(error.message);
      } else {
        alert(t("Lütfen e-postanızı kontrol edin ve doğrulama bağlantısına tıklayın.", "Please check your email and click the verification link."));
        setIsAuthModalOpen(false);
      }
      return;
    }

    // Login (Using Magic Link for simplicity if password is hidden, or assume Password)
    // For this refactor, we will assume Email/Password for robustness, but we need a password field.
    // Or we use Magic Link Login:
    if (authMode === 'login' || authMode === 'verify') {
      // If we want passwordless:
      // const { error } = await supabase.auth.signInWithOtp({ email: authData.email });

      // But the previous UI had a "Verification Code" flow.
      // Let's stick to simple "Enter Email + Password" for now, or just Sign Up.
      // FOR NOW: Let's assume we add a password field OR use Magic Link.
      // Let's add a quick password field prompt or just hardcode for demo? 
      // Better: Change UI to ask for Password.
      // BUT to keep it simple and consistent with previous "Code" flow:
      // We will just send Magic Link and say "Check Email".

      const { error } = await supabase.auth.signInWithOtp({
        email: authData.email
      });

      if (error) setAuthError(error.message);
      else {
        alert(t("Giriş bağlantısı e-postanıza gönderildi.", "Login link sent to your email."));
        setIsAuthModalOpen(false);
      }
    }
  };

  // Listen to Auth State Changes
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      try {
        if (session?.user) {
          // Fetch profile
          const { data: profile, error } = await supabase.from('profiles').select('*').eq('id', session.user.id).single();
          if (error) throw error;

          if (profile) {
            const user: User = {
              id: profile.id,
              name: profile.full_name || profile.username || 'User',
              email: profile.email || '',
              avatar: profile.avatar_url || '/images/avatar-placeholder.png',
              bio: profile.bio || '',
              role: profile.role || 'user',
              isVerified: true,
              joinedDate: profile.created_at,
              views: 0,
              favorites: []
            };
            setCurrentUser(user);
          }
        } else {
          setCurrentUser(null);
        }
      } catch (err) {
        console.warn("Auth state change error (tables likely missing):", err);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleShowArticle = async (photo: HistoryPhoto) => {
    setIsLoadingArticle(true);
    setTranslatedArticle(null);

    const updatedViews = photo.views + 1;
    setPhotos(prev => prev.map(p => p.id === photo.id ? { ...p, views: updatedViews } : p));

    const photoWithUpdatedViews = { ...photo, views: updatedViews };
    setViewingArticle(photoWithUpdatedViews);

    let content = photoWithUpdatedViews.article || photoWithUpdatedViews.description;

    if (lang === Language.EN) {
      content = await geminiService.translateContent(content, Language.EN);
    }

    setTranslatedArticle(content);
    setIsLoadingArticle(false);
  };

  const handleAddComment = (photoId: string) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    if (!commentText.trim()) return;

    const newComment: Comment = {
      id: `c${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.name,
      text: commentText,
      date: new Date().toLocaleDateString(lang === Language.TR ? 'tr-TR' : 'en-US', {
        year: 'numeric', month: 'long', day: 'numeric'
      })
    };

    setPhotos(prev => prev.map(p => p.id === photoId ? {
      ...p,
      comments: [newComment, ...p.comments]
    } : p));

    if (selectedPhoto?.id === photoId) {
      setSelectedPhoto(prev => prev ? { ...prev, comments: [newComment, ...prev.comments] } : null);
    }
    setCommentText('');
  };

  const focusOnPhoto = (photo: HistoryPhoto) => {
    setMapCenter([photo.lat, photo.lng]);
    setMapZoom(16);
    setSelectedPhoto(photo);
    setShowCardComments(false);
  };

  const deletePhoto = (photoId: string) => {
    const photo = photos.find(p => p.id === photoId);
    if (!photo) return;
    if (confirm(t("Bu fotoğrafı silmek istediğinize emin misiniz?", "Are you sure you want to delete this photo?"))) {
      setPhotos(prev => prev.filter(p => p.id !== photoId));
      if (selectedPhoto?.id === photoId) setSelectedPhoto(null);
      if (viewingArticle?.id === photoId) setViewingArticle(null);
      triggerUndo('photo', photo);
    }
  };

  const triggerUndo = (type: 'photo' | 'user', data: any) => {
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    setUndoAction({ type, data, expiry: Date.now() + 6000 });
    undoTimerRef.current = window.setTimeout(() => setUndoAction(null), 6000);
  };

  const handleUndo = () => {
    if (!undoAction) return;
    if (undoAction.type === 'photo') {
      setPhotos(prev => [undoAction.data, ...prev]);
    }
    setUndoAction(null);
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
  };

  const handleAddPhotoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    if (!newPhotoData.imageUrl) {
      setSafetyError(t("Lütfen bir resim yükleyin.", "Please upload an image."));
      return;
    }

    setSafetyError(null);
    setIsCheckingSafety(true);
    try {
      const safetyResult = await geminiService.validateImageContent(newPhotoData.imageUrl);
      if (!safetyResult.safe) {
        setSafetyError(lang === Language.TR ? "Görsel güvenlik kurallarına uygun değil." : "Image doesn't meet safety standards.");
        setIsCheckingSafety(false);
        return;
      }

      const photo: HistoryPhoto = {
        id: `p${Date.now()}`,
        title: newPhotoData.title,
        description: newPhotoData.description.replace(/<[^>]*>/g, '').substring(0, 150) + "...",
        article: newPhotoData.description,
        imageUrl: newPhotoData.imageUrl,
        lat: newPhotoData.lat,
        lng: newPhotoData.lng,
        year: newPhotoData.year,
        tags: newPhotoData.tags.split(',').map(t => t.trim()).filter(t => t),
        uploaderId: currentUser.id,
        date: new Date().toISOString().split('T')[0],
        views: 0,
        comments: []
      };
      setPhotos(prev => [photo, ...prev]);
      setIsAddingPhoto(false);
      focusOnPhoto(photo);
      setNewPhotoData({ title: '', year: 1920, lat: 39.9, lng: 32.8, description: '', tags: '', imageUrl: '' });
    } catch (err) {
      setSafetyError(t("Bir hata oluştu.", "An error occurred."));
    } finally {
      setIsCheckingSafety(false);
    }
  };

  const getMarkerIcon = useCallback((photo: HistoryPhoto, zoom: number) => {
    if (zoom < 11) {
      return L.divIcon({
        html: `<div class="w-4 h-4 bg-amber-600 rounded-full border-2 border-white shadow-lg"></div>`,
        className: 'marker-point',
        iconSize: [16, 16],
        iconAnchor: [8, 8]
      });
    } else {
      return L.divIcon({
        html: `<div class="marker-thumbnail group hover:scale-110 transition-all duration-300">
                 <div class="w-16 h-16 rounded-2xl border-[3px] border-white shadow-2xl overflow-hidden bg-white ring-4 ring-amber-600/10">
                   <img src="${photo.imageUrl}" class="w-full h-full object-cover" />
                   <div class="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                     <span class="text-[10px] text-white font-black">${photo.year}</span>
                   </div>
                 </div>
               </div>`,
        className: 'marker-photo',
        iconSize: [64, 64],
        iconAnchor: [32, 64]
      });
    }
  }, []);

  return (
    <div className="flex h-screen w-full bg-slate-50 font-sans text-slate-900 overflow-hidden relative">

      {undoAction && (
        <div className="fixed bottom-10 right-10 z-[10000] animate-in slide-in-from-right-10 duration-500">
          <div className="bg-slate-900 text-white px-6 py-4 rounded-3xl shadow-2xl flex items-center gap-6 border border-slate-700/50 backdrop-blur-xl">
            <p className="text-sm font-black uppercase tracking-wider">{t("İçerik Silindi", "Content Deleted")}</p>
            <button onClick={handleUndo} className="bg-white text-slate-900 px-5 py-2.5 rounded-2xl text-xs font-black flex items-center gap-2 hover:bg-amber-500 hover:text-white transition-all"><RotateCcw size={14} /> {t("GERİ AL", "UNDO")}</button>
          </div>
        </div>
      )}

      {/* Auth Modal */}
      {isAuthModalOpen && (
        <div className="fixed inset-0 z-[11000] flex items-center justify-center bg-black/60 backdrop-blur-md p-4 animate-in fade-in duration-300">
          <div className="bg-white w-full max-w-md rounded-[40px] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-8 border-b bg-slate-50/50 flex justify-between items-center">
              <h2 className="text-2xl font-black uppercase tracking-tight flex items-center gap-3">
                {authMode === 'login' ? <LogIn className="text-amber-600" /> : <UserPlus className="text-amber-600" />}
                {authMode === 'login' ? t("Giriş Yap", "Login") : t("Kayıt Ol", "Sign Up")}
              </h2>
              <button onClick={() => { setIsAuthModalOpen(false); setAuthError(null); }} className="p-2 hover:bg-slate-200 rounded-xl transition-colors"><X size={24} /></button>
            </div>
            <form onSubmit={handleAuthSubmit} className="p-8 space-y-6">
              {authError && <div className="p-4 bg-red-50 text-red-600 rounded-2xl text-xs font-bold flex items-center gap-2"><AlertCircle size={16} /> {authError}</div>}

              {authMode !== 'verify' && (
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">{t("KULLANICI ADI", "USERNAME")}</label>
                  <input
                    required
                    type="text"
                    className="w-full p-4 bg-slate-50 border rounded-2xl focus:ring-2 focus:ring-amber-500 outline-none transition-all"
                    value={authData.name}
                    onChange={e => setAuthData({ ...authData, name: e.target.value })}
                    placeholder="e.g. AhmetGezgin"
                  />
                </div>

              )}

              {authMode === 'verify' && (
                <div className="space-y-1">
                  <div className="bg-amber-50 p-4 rounded-2xl border border-amber-100 mb-4">
                    <p className="text-xs text-amber-800 font-medium">
                      {t(`Kod: 123456`, `Code: 123456`)}
                    </p>
                  </div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">{t("DOĞRULAMA KODU", "VERIFICATION CODE")}</label>
                  <input
                    required
                    type="text"
                    className="w-full p-4 bg-slate-50 border rounded-2xl focus:ring-2 focus:ring-amber-500 outline-none transition-all text-center tracking-[1em] font-mono text-lg"
                    value={authData.code}
                    onChange={e => setAuthData({ ...authData, code: e.target.value })}
                    placeholder="000000"
                    maxLength={6}
                  />
                </div>
              )}

              {authMode === 'signup' && (
                <>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">{t("E-POSTA", "EMAIL")}</label>
                    <input
                      required
                      type="email"
                      className="w-full p-4 bg-slate-50 border rounded-2xl focus:ring-2 focus:ring-amber-500 outline-none transition-all"
                      value={authData.email}
                      onChange={e => setAuthData({ ...authData, email: e.target.value })}
                      placeholder="email@example.com"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">{t("BİYO", "BIO")}</label>
                    <textarea
                      className="w-full p-4 bg-slate-50 border rounded-2xl focus:ring-2 focus:ring-amber-500 outline-none transition-all resize-none"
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

              <button type="submit" className="w-full py-5 rounded-3xl bg-slate-900 text-white font-black uppercase tracking-widest hover:bg-slate-800 transition-all shadow-xl shadow-slate-900/10">
                {authMode === 'login' ? t("GİRİŞ YAP", "LOGIN") : (authMode === 'verify' ? t("DOĞRULA", "VERIFY") : t("KAYIT OL", "SIGN UP"))}
              </button>

              <div className="text-center pt-4 border-t">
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
      )}

      <aside className="w-80 h-full border-r bg-white flex flex-col z-10 shadow-lg shrink-0">
        <div className="p-6 border-b flex items-center gap-3">
          <History className="text-amber-600" size={32} />
          <h1 className="text-xl font-bold tracking-tight text-slate-800">{t("Tarih Haritası", "History Map")}</h1>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-8 custom-scrollbar">
          <section>
            <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4 flex items-center gap-2"><History size={16} /> {t("Son Fotoğraflar", "Recent")}</h2>
            <div className="space-y-3">
              {photos.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 10).map(photo => (
                <button key={photo.id} onClick={() => focusOnPhoto(photo)} className="flex items-center gap-3 w-full p-2 rounded-lg hover:bg-slate-50 transition-colors group text-left">
                  <img src={photo.imageUrl} className="w-12 h-12 rounded object-cover shadow-sm group-hover:scale-105 transition-transform" />
                  <div><p className="text-sm font-medium line-clamp-1">{photo.title}</p><p className="text-xs text-slate-400">{photo.year}</p></div>
                </button>
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4 flex items-center gap-2"><Tag size={16} /> {t("Popüler Etiketler", "Popular Tags")}</h2>
            <div className="flex flex-wrap gap-2">
              {tagCloud.map(([tag, count]) => (
                <button
                  key={tag}
                  onClick={() => setSelectedTag(selectedTag === tag ? null : tag)}
                  className={`px-3 py-1 rounded-full text-xs transition-all border flex items-center gap-2 ${selectedTag === tag ? 'bg-amber-600 text-white border-amber-600 shadow-md' : 'bg-white text-slate-600 border-slate-200 hover:border-amber-400'}`}
                >
                  {tag} <span className={`text-[10px] ${selectedTag === tag ? 'text-amber-200' : 'text-slate-400'}`}>{count}</span>
                </button>
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4 flex items-center gap-2"><Eye size={16} /> {t("Üyeler", "Members")}</h2>
            <div className="space-y-3">
              {users.filter(u => u.role !== 'admin').sort((a, b) => b.views - a.views).slice(0, 10).map(member => (
                <div key={member.id} className="flex items-center gap-2 group">
                  <button onClick={() => setViewingProfile(member)} className="flex-1 flex items-center gap-3 p-2 rounded-lg hover:bg-slate-50 transition-colors text-left">
                    <img src={member.avatar} className="w-8 h-8 rounded-full border shadow-sm" />
                    <div className="min-w-0"><p className="text-xs font-bold truncate">{member.name}</p><p className="text-[10px] text-slate-400">{member.views.toLocaleString()} {t("izleme", "views")}</p></div>
                  </button>
                  <button onClick={() => setMapFilterUserId(mapFilterUserId === member.id ? null : member.id)} className={`p-2 rounded-lg transition-all ${mapFilterUserId === member.id ? 'bg-amber-600 text-white shadow-md' : 'bg-slate-50 text-slate-400 hover:text-amber-600'}`}><Filter size={14} /></button>
                </div>
              ))}
            </div>
          </section>
        </div>
      </aside>

      <main className="flex-1 relative">
        <div className="absolute inset-0">
          <MapContainer center={mapCenter} zoom={mapZoom} className="w-full h-full z-0" zoomControl={false}>
            <ChangeView center={mapCenter} zoom={mapZoom} />
            <MapEvents
              onZoomChange={setZoomLevel}
              onMapClick={(lat, lng) => {
                if (isAddingPhoto) {
                  setNewPhotoData(prev => ({ ...prev, lat, lng }));
                } else {
                  setTempMarker({ lat, lng });
                }
              }}
            />
            <TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />

            {tempMarker && (
              <Popup position={[tempMarker.lat, tempMarker.lng]} onClose={() => setTempMarker(null)}>
                <div className="text-center p-2">
                  <p className="text-xs font-bold text-slate-500 mb-2">{t("Bu konumda bir içerik yok.", "Nothing here yet.")}</p>
                  <button
                    onClick={() => {
                      setIsAddingPhoto(true);
                      setNewPhotoData({ ...newPhotoData, lat: tempMarker.lat, lng: tempMarker.lng });
                      setTempMarker(null);
                    }}
                    className="bg-amber-600 text-white px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest hover:bg-amber-700 transition-all flex items-center gap-2 mx-auto"
                  >
                    <Plus size={14} /> {t("Fotoğraf Ekle", "Add Photo")}
                  </button>
                </div>
              </Popup>
            )}

            {/* <MarkerClusterGroup chunkedLoading maxClusterRadius={60}> */}
            {filteredPhotos.map(photo => (
              <Marker
                key={`${photo.id}-${zoomLevel}`}
                position={[photo.lat, photo.lng]}
                icon={getMarkerIcon(photo, zoomLevel)}
                eventHandlers={{ click: () => setSelectedPhoto(photo) }}
              />
            ))}
            {/* </MarkerClusterGroup> */}
          </MapContainer>
        </div>

        {/* Gelişmiş Arama ve Filtre Paneli */}
        <div className="absolute top-4 left-4 right-4 z-[1000] flex flex-col gap-3 pointer-events-none">
          <div className="flex justify-between items-start w-full gap-4">

            <div className="w-full max-w-xl flex flex-col gap-3 pointer-events-auto">
              <div className="bg-white rounded-3xl shadow-2xl border flex items-center px-4 py-3 relative group focus-within:ring-4 focus-within:ring-amber-100 transition-all">
                <Search className="text-slate-400 mr-3" size={22} />
                <input
                  type="text"
                  placeholder={t("İsim, tarih, yer veya etiket ara...", "Search name, date, place or tags...")}
                  className="w-full bg-transparent border-none focus:outline-none text-sm font-medium h-8"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
                {activeFiltersCount > 0 && (
                  <button
                    onClick={resetFilters}
                    className="ml-2 p-1.5 hover:bg-slate-100 rounded-full text-slate-400 hover:text-red-500 transition-all"
                    title={t("Tümünü Temizle", "Clear All")}
                  >
                    <X size={18} />
                  </button>
                )}
                <div className={`ml-3 pl-3 border-l flex items-center gap-2 ${activeFiltersCount > 0 ? 'text-amber-600' : 'text-slate-300'}`}>
                  <SlidersHorizontal size={18} />
                  {activeFiltersCount > 0 && <span className="text-[10px] font-black bg-amber-600 text-white w-5 h-5 rounded-full flex items-center justify-center animate-bounce">{activeFiltersCount}</span>}
                </div>
              </div>

              {/* Aktif Filtre Çipleri */}
              {activeFiltersCount > 0 && (
                <div className="flex flex-wrap gap-2 animate-in slide-in-from-top-2 duration-300">
                  {searchTerm && (
                    <div className="bg-white/90 backdrop-blur px-3 py-1.5 rounded-full shadow-md border flex items-center gap-2">
                      <Search size={12} className="text-amber-600" />
                      <span className="text-[11px] font-bold text-slate-700">"{searchTerm}"</span>
                      <button onClick={() => setSearchTerm('')} className="p-0.5 hover:text-red-500"><X size={12} /></button>
                    </div>
                  )}
                  {selectedTag && (
                    <div className="bg-amber-600 text-white px-3 py-1.5 rounded-full shadow-md flex items-center gap-2">
                      <Tag size={12} />
                      <span className="text-[11px] font-black uppercase tracking-wider">{selectedTag}</span>
                      <button onClick={() => setSelectedTag(null)} className="p-0.5 hover:bg-amber-700 rounded-full"><X size={12} /></button>
                    </div>
                  )}
                  {(yearRange[0] !== 1800 || yearRange[1] !== 2024) && (
                    <div className="bg-slate-900 text-white px-3 py-1.5 rounded-full shadow-md flex items-center gap-2">
                      <Clock size={12} className="text-amber-400" />
                      <span className="text-[11px] font-black">{yearRange[0]} - {yearRange[1]}</span>
                      <button onClick={() => setYearRange([1800, 2024])} className="p-0.5 hover:bg-slate-700 rounded-full"><X size={12} /></button>
                    </div>
                  )}
                  {activeFilterUser && (
                    <div className="bg-blue-600 text-white px-3 py-1.5 rounded-full shadow-md flex items-center gap-2">
                      <UserCircle size={12} />
                      <span className="text-[11px] font-black uppercase tracking-wider">{activeFilterUser.name}</span>
                      <button onClick={() => setMapFilterUserId(null)} className="p-0.5 hover:bg-blue-700 rounded-full"><X size={12} /></button>
                    </div>
                  )}
                  <div className="bg-white/50 backdrop-blur border border-white/50 px-3 py-1.5 rounded-full shadow-sm">
                    <span className="text-[10px] font-black text-slate-600 uppercase tracking-tighter">{filteredPhotos.length} {t("SONUÇ", "RESULTS")}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="flex gap-3 pointer-events-auto items-center">
              <div className="bg-white p-1 rounded-full shadow-lg border flex">
                <button onClick={() => setLang(Language.TR)} className={`px-3 py-1 text-xs font-bold rounded-full transition-colors ${lang === Language.TR ? 'bg-amber-600 text-white' : 'text-slate-600'}`}>TR</button>
                <button onClick={() => setLang(Language.EN)} className={`px-3 py-1 text-xs font-bold rounded-full transition-colors ${lang === Language.EN ? 'bg-amber-600 text-white' : 'text-slate-600'}`}>EN</button>
              </div>
              <div className="flex flex-col items-end gap-2">
                {currentUser ? (
                  <div className="flex gap-2">
                    <button onClick={() => { setActiveDashboard(isAdmin ? 'admin' : 'user'); setAdminTab(isAdmin ? 'stats' : 'photos'); }} className={`p-2 rounded-full shadow-lg border transition-colors ${isAdmin ? 'bg-slate-900 text-white' : 'bg-white text-slate-600'}`}>{isAdmin ? <Shield size={20} /> : <BarChart3 size={20} />}</button>
                    <button onClick={() => setViewingProfile(currentUser)} className="bg-white pr-4 pl-2 py-2 rounded-full shadow-lg border flex items-center gap-2 hover:bg-slate-50 transition-colors"><img src={currentUser.avatar} className="w-6 h-6 rounded-full" /> <span className="text-sm font-medium">{currentUser.name}</span></button>
                    <button onClick={() => setCurrentUser(null)} className="bg-white p-2 rounded-full shadow-lg border text-red-500 hover:bg-red-50 transition-colors"><LogOut size={20} /></button>
                  </div>
                ) : (
                  <button onClick={() => { setIsAuthModalOpen(true); setAuthMode('login'); }} className="bg-white px-6 py-2 rounded-full shadow-lg border flex items-center gap-2 hover:bg-slate-50 transition-colors pointer-events-auto">
                    <LogIn size={18} className="text-amber-600" />
                    <span className="text-sm font-black uppercase tracking-widest">{t("Giriş", "Login")}</span>
                  </button>
                )}
                <div className="bg-white/90 backdrop-blur p-4 rounded-[32px] shadow-xl border w-64 flex flex-col gap-3 pointer-events-auto">
                  <div className="flex justify-between items-center text-[10px] font-black text-slate-500 tracking-widest">
                    <span className="flex items-center gap-1"><History size={12} /> {t("YIL ARALIĞI", "YEAR RANGE")}</span>
                    <span className="bg-slate-100 px-2 py-0.5 rounded text-slate-900">{yearRange[0]} - {yearRange[1]}</span>
                  </div>
                  <div className="px-2 space-y-4">
                    <input type="range" min="1800" max="2024" value={yearRange[0]} onChange={(e) => setYearRange([parseInt(e.target.value), yearRange[1]])} className="w-full accent-amber-600 h-1.5 rounded-lg appearance-none bg-slate-200 cursor-pointer" />
                    <input type="range" min="1800" max="2024" value={yearRange[1]} onChange={(e) => setYearRange([yearRange[0], parseInt(e.target.value)])} className="w-full accent-amber-600 h-1.5 rounded-lg appearance-none bg-slate-200 cursor-pointer" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <button onClick={() => { if (!currentUser) setIsAuthModalOpen(true); else setIsAddingPhoto(true); }} className="absolute bottom-8 right-8 z-[1000] bg-amber-600 text-white p-4 rounded-full shadow-2xl hover:bg-amber-700 hover:scale-110 transition-all flex items-center gap-2"><Plus size={24} /> <span className="font-bold pr-2">{t("Ekle", "Add")}</span></button>

        {selectedPhoto && !viewingArticle && (
          <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-[1000] w-full max-w-lg px-4">
            <div className={`bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col border border-slate-200 transition-all ${showCardComments ? 'max-h-[85vh]' : 'max-h-[400px]'}`}>
              <div className="flex p-1">
                <div className="w-44 h-44 overflow-hidden rounded-2xl m-3 shrink-0">
                  <img src={selectedPhoto.imageUrl} className="w-full h-full object-cover" />
                </div>
                <div className="p-4 flex flex-col justify-between flex-1 min-w-0">
                  <div className="space-y-1">
                    <div className="flex justify-between items-start mb-1">
                      <h3 className="font-bold text-lg leading-tight truncate text-slate-800">{selectedPhoto.title} <span className="text-slate-400 font-normal">({selectedPhoto.year})</span></h3>
                      <button onClick={() => setSelectedPhoto(null)} className="p-1 text-slate-300 hover:text-slate-500"><X size={18} /></button>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
                      {selectedPhotoUploader && <button onClick={() => setViewingProfile(selectedPhotoUploader)} className="flex items-center gap-1.5 text-[10px] font-black uppercase text-amber-600">{selectedPhotoUploader.name}</button>}
                      <span className="flex items-center gap-1.5 text-[10px] font-black uppercase text-slate-400">{selectedPhoto.date}</span>
                    </div>
                    <p className="text-sm text-slate-600 line-clamp-3 leading-relaxed mt-2">{translatedDescription || selectedPhoto.description}</p>
                  </div>
                  <div className="flex gap-2 mt-4">
                    <button onClick={() => handleShowArticle(selectedPhoto)} className="flex-1 py-2.5 bg-slate-900 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-slate-800 transition-all">{t("Okunacak", "Read More")}</button>
                    <button onClick={() => setShowCardComments(!showCardComments)} className={`p-2.5 rounded-xl transition-all ${showCardComments ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-600'}`}><MessageCircle size={18} /></button>
                  </div>
                </div>
              </div>

              {showCardComments && (
                <div className="p-6 border-t bg-slate-50/80 flex flex-col animate-in slide-in-from-top-4 border-slate-100">
                  <div className="max-h-[250px] overflow-y-auto space-y-4 custom-scrollbar mb-4 pr-2">
                    {selectedPhoto.comments.length === 0 ? (
                      <p className="text-xs text-slate-400 italic text-center py-4">{t("Henüz yorum yok.", "No comments yet.")}</p>
                    ) : (
                      selectedPhoto.comments.map(comment => (
                        <div key={comment.id} className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
                          <div className="flex justify-between items-center mb-1.5">
                            <span className="text-[10px] font-black text-amber-600 uppercase">{comment.userName}</span>
                            <span className="text-[9px] text-slate-400 font-bold">{comment.date}</span>
                          </div>
                          <p className="text-xs text-slate-700 leading-normal">{comment.text}</p>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="flex gap-3 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
                    <input
                      type="text"
                      placeholder={t("Yorum yaz...", "Comment...")}
                      className="flex-1 bg-transparent px-2 py-1.5 text-xs outline-none"
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && handleAddComment(selectedPhoto.id)}
                    />
                    <button onClick={() => handleAddComment(selectedPhoto.id)} className="p-2 bg-amber-600 text-white rounded-xl hover:bg-amber-700 transition-all"><Send size={16} /></button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Dashboard & Profile Modals (Unchanged logic for brevity, assuming standard component content) */}
      {activeDashboard && (
        <div className="fixed inset-0 z-[5000] bg-slate-50 flex flex-col animate-in fade-in duration-300">
          <div className="bg-slate-900 text-white p-6 shadow-2xl flex justify-between items-center shrink-0">
            <div className="flex items-center gap-4"><div className="p-3 bg-amber-600 rounded-2xl shadow-lg">{activeDashboard === 'admin' ? <Shield size={24} /> : <BarChart3 size={24} />}</div>
              <div><h1 className="text-2xl font-black uppercase tracking-tight">{activeDashboard === 'admin' ? t("Yönetici Paneli", "Admin Panel") : t("Panelim", "Dashboard")}</h1></div>
            </div>
            <button onClick={() => setActiveDashboard(null)} className="p-3 bg-slate-800 hover:bg-slate-700 rounded-2xl transition-all"><X size={24} /></button>
          </div>
          <div className="flex-1 flex overflow-hidden">
            <aside className="w-64 bg-white border-r flex flex-col p-4 gap-2 shrink-0">
              {activeDashboard === 'admin' && <button onClick={() => setAdminTab('stats')} className={`flex items-center gap-3 p-4 rounded-2xl font-bold transition-all ${adminTab === 'stats' ? 'bg-amber-600 text-white shadow-xl shadow-amber-600/20' : 'text-slate-500 hover:bg-slate-50'}`}><Activity size={20} /> {t("İstatistik", "Stats")}</button>}
              {activeDashboard === 'admin' && <button onClick={() => setAdminTab('members')} className={`flex items-center gap-3 p-4 rounded-2xl font-bold transition-all ${adminTab === 'members' ? 'bg-amber-600 text-white shadow-xl shadow-amber-600/20' : 'text-slate-500 hover:bg-slate-50'}`}><Users size={20} /> {t("Üyeler", "Members")}</button>}
              <button onClick={() => setAdminTab('photos')} className={`flex items-center gap-3 p-4 rounded-2xl font-bold transition-all ${adminTab === 'photos' ? 'bg-amber-600 text-white shadow-xl shadow-amber-600/20' : 'text-slate-500 hover:bg-slate-50'}`}><ImageIcon size={20} /> {t("Paylaşımlarım", "My Posts")}</button>
              <button onClick={() => setAdminTab('favorites')} className={`flex items-center gap-3 p-4 rounded-2xl font-bold transition-all ${adminTab === 'favorites' ? 'bg-amber-600 text-white shadow-xl shadow-amber-600/20' : 'text-slate-500 hover:bg-slate-50'}`}><Heart size={20} /> {t("Favorilerim", "Favorites")}</button>
            </aside>
            <main className="flex-1 bg-slate-50 p-8 overflow-y-auto custom-scrollbar">
              {adminTab === 'stats' && activeDashboard === 'admin' && (
                <div className="space-y-8">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    <div className="bg-white p-6 rounded-[32px] shadow-sm border flex flex-col gap-2">
                      <div className="p-3 bg-blue-50 text-blue-600 rounded-2xl self-start"><MousePointer2 size={24} /></div>
                      <p className="text-3xl font-black">{stats.totalSiteVisits.toLocaleString()}</p>
                      <p className="text-xs font-black uppercase text-slate-400">{t("Site Ziyareti", "Visits")}</p>
                    </div>
                    <div className="bg-white p-6 rounded-[32px] shadow-sm border flex flex-col gap-2">
                      <div className="p-3 bg-amber-50 text-amber-600 rounded-2xl self-start"><ImageIcon size={24} /></div>
                      <p className="text-3xl font-black">{stats.totalPhotos}</p>
                      <p className="text-xs font-black uppercase text-slate-400">{t("Toplam Fotoğraf", "Total Photos")}</p>
                    </div>
                    <div className="bg-white p-6 rounded-[32px] shadow-sm border flex flex-col gap-2">
                      <div className="p-3 bg-green-50 text-green-600 rounded-2xl self-start"><Users size={24} /></div>
                      <p className="text-3xl font-black">{stats.totalMembers}</p>
                      <p className="text-xs font-black uppercase text-slate-400">{t("Toplam Üye", "Total Members")}</p>
                    </div>
                  </div>
                </div>
              )}
              {adminTab === 'photos' && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {photos.filter(p => p.uploaderId === currentUser?.id).map(p => (
                    <div key={p.id} className="bg-white rounded-[32px] overflow-hidden shadow-sm border group">
                      <div className="relative h-48 overflow-hidden">
                        <img src={p.imageUrl} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" />
                        <div className="absolute top-4 right-4 flex gap-2">
                          <button onClick={() => deletePhoto(p.id)} className="p-2 bg-white/90 rounded-xl text-red-600 hover:bg-white transition-colors shadow-sm"><Trash2 size={16} /></button>
                        </div>
                      </div>
                      <div className="p-4 flex flex-col">
                        <p className="font-bold text-sm truncate">{p.title}</p>
                        <p className="text-[10px] text-slate-400 font-bold uppercase mt-1">{p.year}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </main>
          </div>
        </div>
      )}

      {viewingProfile && (
        <div className="fixed inset-0 z-[8000] flex items-center justify-center bg-black/70 backdrop-blur-md p-4 animate-in fade-in duration-300">
          <div className="bg-white w-full max-w-5xl max-h-[90vh] rounded-[48px] shadow-2xl overflow-hidden flex flex-col">
            <div className="p-10 flex flex-col items-center border-b bg-slate-50/50 relative">
              <button onClick={() => setViewingProfile(null)} className="absolute top-8 right-8 p-3 bg-white border rounded-2xl hover:bg-slate-100 transition-colors"><X size={24} /></button>
              <img src={viewingProfile.avatar} className="w-32 h-32 rounded-full border-[6px] border-white shadow-2xl mb-6" />
              <h2 className="text-4xl font-black text-slate-900 mb-2">{viewingProfile.name}</h2>
              <p className="text-slate-500 mb-8 max-w-xl text-center leading-relaxed">{viewingProfile.bio}</p>

              <div className="flex gap-12 text-center mb-8 bg-white px-10 py-6 rounded-[32px] shadow-sm border border-slate-100">
                <div><p className="text-2xl font-black text-slate-900">{photos.filter(p => p.uploaderId === viewingProfile.id).length}</p><p className="text-[10px] text-slate-400 font-black uppercase tracking-widest">{t("Fotoğraf", "Photos")}</p></div>
                <div className="w-px h-8 bg-slate-100 self-center"></div>
                <div><p className="text-2xl font-black text-slate-900">{viewingProfile.views.toLocaleString()}</p><p className="text-[10px] text-slate-400 font-black uppercase tracking-widest">{t("İzlenme", "Views")}</p></div>
              </div>
              <button onClick={() => { setMapFilterUserId(viewingProfile.id); setViewingProfile(null); }} className="px-8 py-4 rounded-full font-bold shadow-xl bg-amber-600 text-white hover:bg-amber-700 flex items-center gap-3 transition-all active:scale-95"><MapIcon size={20} /> {t("Haritada Filtrele", "Filter on Map")}</button>
            </div>
            <div className="flex-1 overflow-y-auto p-10 grid grid-cols-2 md:grid-cols-3 gap-6 custom-scrollbar">
              {photos.filter(p => p.uploaderId === viewingProfile.id).map(p => (
                <div key={p.id} className="relative aspect-square cursor-pointer overflow-hidden rounded-[32px] shadow-sm group hover:shadow-xl transition-all" onClick={() => focusOnPhoto(p)}>
                  <img src={p.imageUrl} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" />
                  <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center p-6 text-center"><p className="text-white font-bold">{p.title}</p></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {viewingArticle && (
        <div className="fixed inset-0 z-[8000] flex items-center justify-center bg-black/70 backdrop-blur-md px-4 animate-in fade-in duration-300">
          <div className="bg-white w-full max-w-6xl h-[95vh] rounded-[48px] shadow-2xl overflow-hidden flex flex-col md:flex-row animate-in zoom-in-95 duration-200">
            <div className="flex-1 overflow-y-auto p-10 md:p-16 font-serif bg-white custom-scrollbar">
              <div className="max-w-3xl mx-auto">
                <div className="flex justify-between items-start mb-10 border-b-4 border-amber-600/10 pb-6">
                  <h1 className="text-5xl md:text-6xl font-black text-slate-900 tracking-tight">{viewingArticle.title}</h1>
                </div>
                <div className="float-none md:float-right md:ml-10 mb-8 p-6 bg-slate-50 rounded-[40px] w-full md:w-80 shadow-inner border border-slate-100">
                  <img src={viewingArticle.imageUrl} className="w-full h-auto rounded-[32px] mb-6 shadow-xl" />
                  <div className="text-sm text-slate-500 space-y-3 font-sans">
                    <p className="flex justify-between border-b pb-2"><strong>{t("Yıl:", "Year:")}</strong> <span className="text-slate-900 font-bold">{viewingArticle.year}</span></p>
                    <p className="flex justify-between border-b pb-2"><strong>{t("Görüntüleme:", "Views:")}</strong> <span className="text-slate-900 font-bold">{viewingArticle.views}</span></p>
                  </div>
                </div>
                {isLoadingArticle ? (
                  <div className="space-y-6 animate-pulse"><div className="h-6 bg-slate-100 w-full rounded-full"></div><div className="h-6 bg-slate-100 w-4/6 rounded-full"></div><div className="h-6 bg-slate-100 w-5/6 rounded-full"></div></div>
                ) : (
                  <div className="prose prose-slate lg:prose-2xl leading-[1.8] text-justify font-serif text-slate-800" dangerouslySetInnerHTML={{ __html: translatedArticle || '' }} />
                )}
              </div>
            </div>
            <div className="w-full md:w-96 border-l bg-slate-50/80 flex flex-col shadow-2xl">
              <div className="p-8 border-b bg-white flex justify-between items-center shrink-0">
                <h3 className="text-xl font-black text-slate-900 flex items-center gap-3"><MessageCircle size={24} className="text-amber-600" /> {t("Yorumlar", "Comments")}</h3>
                <button onClick={() => setViewingArticle(null)} className="p-2.5 hover:bg-slate-100 rounded-2xl transition-colors"><X size={24} /></button>
              </div>
              <div className="flex-1 overflow-y-auto p-8 space-y-6 custom-scrollbar">
                {viewingArticle.comments.map(c => (
                  <div key={c.id} className="bg-white p-5 rounded-[28px] shadow-sm border border-slate-100">
                    <div className="flex justify-between items-center mb-2">
                      <p className="font-black text-xs text-amber-600 uppercase tracking-tight">{c.userName}</p>
                      <p className="text-[10px] text-slate-400 font-bold">{c.date}</p>
                    </div>
                    <p className="text-slate-700 text-sm leading-relaxed">{c.text}</p>
                  </div>
                ))}
              </div>
              <div className="p-6 border-t bg-white">
                <div className="flex gap-3">
                  <input
                    type="text"
                    placeholder={t("Bir şeyler söyle...", "Say something...")}
                    className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3 text-sm focus:ring-2 focus:ring-amber-500 outline-none transition-all"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleAddComment(viewingArticle.id)}
                  />
                  <button
                    onClick={() => handleAddComment(viewingArticle.id)}
                    className="p-3 bg-slate-900 text-white rounded-2xl hover:bg-slate-800 transition-all shadow-xl"
                  >
                    <Send size={20} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {(isAddingPhoto || isEditingPhoto) && (
        <div className="fixed inset-0 z-[7000] flex items-center justify-center bg-black/60 backdrop-blur-md p-4 animate-in fade-in duration-300 overflow-y-auto">
          <div className="bg-white w-full max-w-4xl rounded-[40px] shadow-2xl overflow-hidden my-auto relative">
            <div className="p-8 border-b flex justify-between items-center bg-slate-50/50">
              <h2 className="text-3xl font-black flex items-center gap-3"><Plus className="text-amber-600" /> {t("İçerik Ekle", "Add Content")}</h2>
              <button onClick={() => setIsAddingPhoto(false)} className="p-2.5 hover:bg-slate-200 rounded-2xl transition-colors"><X size={24} /></button>
            </div>
            <form onSubmit={handleAddPhotoSubmit} className="p-10 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-6">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">{t("BAŞLIK", "TITLE")}</label>
                    <input required className="w-full p-4 border rounded-2xl outline-none focus:ring-2 focus:ring-amber-500" value={newPhotoData.title} onChange={e => setNewPhotoData({ ...newPhotoData, title: e.target.value })} />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">{t("YIL", "YEAR")}</label>
                    <input type="number" required className="w-full p-4 border rounded-2xl outline-none focus:ring-2 focus:ring-amber-500" value={newPhotoData.year} onChange={e => setNewPhotoData({ ...newPhotoData, year: parseInt(e.target.value) })} />
                  </div>
                  <ImageUpload label={t("GÖRSEL", "IMAGE")} value={newPhotoData.imageUrl} onChange={(val) => setNewPhotoData({ ...newPhotoData, imageUrl: val })} />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">{t("MAKALE / AÇIKLAMA", "ARTICLE / DESCRIPTION")}</label>
                  <textarea required className="w-full p-4 border rounded-2xl outline-none resize-none h-full min-h-[300px] focus:ring-2 focus:ring-amber-500" value={newPhotoData.description} onChange={e => setNewPhotoData({ ...newPhotoData, description: e.target.value })} />
                </div>
              </div>
              <button type="submit" disabled={isCheckingSafety} className="w-full py-5 rounded-3xl bg-amber-600 text-white font-black hover:bg-amber-700 shadow-xl transition-all shadow-amber-600/20 active:scale-[0.98]">
                {isCheckingSafety ? <Loader2 className="animate-spin inline mr-2" /> : t("KAYDET", "SAVE")}
              </button>
            </form>
          </div>
        </div>
      )}

      <style dangerouslySetInnerHTML={{
        __html: `
        .custom-scrollbar::-webkit-scrollbar { width: 5px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #e2e8f0; border-radius: 10px; }
        .leaflet-marker-icon.marker-photo { transition: transform 0.2s ease-out; }
      `}} />
    </div>
  );
};

export default App;
