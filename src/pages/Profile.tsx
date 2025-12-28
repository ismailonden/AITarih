import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { MapPin, Calendar, Edit2, Grid, Heart, LogOut } from 'lucide-react';
import { supabase } from '../services/supabase';
import { User, HistoryPhoto } from '../../types';
import { useAuth } from '../context/AuthContext';
import { ProfileEditModal } from '../components/ProfileEditModal';

export const Profile: React.FC = () => {
    const { username } = useParams<{ username: string }>(); // This is actually UserId in our route
    const { currentUser, logout } = useAuth();
    const [profileUser, setProfileUser] = useState<User | null>(null);
    const [userPhotos, setUserPhotos] = useState<HistoryPhoto[]>([]);
    const [loading, setLoading] = useState(true);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [activeTab, setActiveTab] = useState<'photos' | 'favorites'>('photos');

    const isOwnProfile = currentUser && profileUser && currentUser.id === profileUser.id;

    useEffect(() => {
        const fetchProfile = async () => {
            if (!username) return;
            setLoading(true);

            // 1. Fetch User Profile
            const { data: userData } = await supabase.from('profiles').select('*').eq('id', username).single();
            if (userData) {
                setProfileUser({
                    id: userData.id,
                    name: userData.full_name || 'User',
                    email: userData.email,
                    avatar: userData.avatar_url || '/images/avatar-placeholder.png',
                    bio: userData.bio || '',
                    role: userData.role || 'user',
                    joinedDate: userData.created_at,
                    views: 0,
                    status: userData.status,
                    favorites: [],
                    // V3 Fields
                    points: userData.points || 0,
                    badges: userData.badges || []
                } as any);

                // 2. Fetch User Photos
                const { data: photosData } = await supabase.from('photos').select('*').eq('uploader_id', username).order('created_at', { ascending: false });
                if (photosData) {
                    setUserPhotos(photosData.map(p => ({
                        id: p.id,
                        title: p.title,
                        description: p.description,
                        imageUrl: p.image_url,
                        year: p.year,
                        lat: p.lat,
                        lng: p.lng,
                        tags: p.tags || [],
                        uploaderId: p.uploader_id,
                        date: p.created_at,
                        views: p.views || 0,
                        status: p.status,
                        comments: []
                    })));
                }
            }
            setLoading(false);
        };
        fetchProfile();
    }, [username]);

    if (loading) return <div className="flex h-screen items-center justify-center">Loading Profile...</div>;
    if (!profileUser) return <div className="flex h-screen items-center justify-center">User not found</div>;

    return (
        <div className="min-h-screen bg-slate-50">
            {/* Header / Cover */}
            <div className="h-64 bg-slate-800 relative overflow-hidden">
                <div className="absolute inset-0 opacity-20 bg-[url('https://images.unsplash.com/photo-1447069387593-a5de0862481e?auto=format&fit=crop&q=80')] bg-cover bg-center"></div>
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900 to-transparent"></div>
            </div>

            <div className="max-w-5xl mx-auto px-6 -mt-32 relative z-10">
                <div className="flex flex-col md:flex-row items-end gap-6 mb-8">
                    <img src={profileUser.avatar} className="w-40 h-40 rounded-full border-4 border-white shadow-2xl bg-white" />
                    <div className="flex-1 mb-2">
                        <h1 className="text-3xl font-black text-white mb-1 uppercase tracking-wide">{profileUser.name}</h1>
                        <p className="text-slate-300 text-sm font-mono flex items-center gap-2">
                            <Calendar size={14} /> Joined {new Date(profileUser.joinedDate).toLocaleDateString()}
                            <span className="bg-slate-700 px-2 py-0.5 rounded text-[10px] uppercase font-bold text-amber-500">{profileUser.role}</span>
                        </p>
                    </div>
                    {isOwnProfile && (
                        <div className="mb-4 flex gap-2">
                            <button
                                onClick={() => setIsEditModalOpen(true)}
                                className="bg-white text-slate-900 px-4 py-2 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center gap-2 hover:bg-slate-100 shadow-xl"
                            >
                                <Edit2 size={16} /> Edit Profile
                            </button>
                            <button onClick={logout} className="bg-red-500 text-white px-4 py-2 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center gap-2 hover:bg-red-600 shadow-xl">
                                <LogOut size={16} /> Logout
                            </button>
                        </div>
                    )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
                    {/* Left Info */}
                    <aside className="md:col-span-1 space-y-6">
                        {/* Kimim Ben? Section */}
                        <div className="bg-gradient-to-br from-amber-50 to-orange-50 p-6 rounded-2xl shadow-sm border border-amber-200">
                            <h3 className="font-bold text-amber-700 text-sm uppercase tracking-widest mb-4 flex items-center gap-2">
                                🎭 Kimim Ben?
                            </h3>
                            <p className="text-slate-700 text-sm leading-relaxed italic">
                                {profileUser.bio || "Henüz bir tanıtım yazılmamış."}
                            </p>
                            {isOwnProfile && (
                                <button
                                    onClick={() => setIsEditModalOpen(true)}
                                    className="mt-4 text-xs text-amber-600 hover:text-amber-800 font-semibold flex items-center gap-1"
                                >
                                    <Edit2 size={12} /> Düzenle
                                </button>
                            )}
                        </div>

                        {/* About Card */}
                        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
                            <h3 className="font-bold text-slate-400 text-xs uppercase tracking-widest mb-4">Hakkında</h3>
                            <div className="space-y-3 text-sm">
                                <p className="flex items-center gap-2 text-slate-600">
                                    <Calendar size={14} className="text-slate-400" />
                                    {new Date(profileUser.joinedDate).toLocaleDateString('tr-TR', { year: 'numeric', month: 'long' })} tarihinde katıldı
                                </p>
                                <p className="flex items-center gap-2 text-slate-600">
                                    <Grid size={14} className="text-slate-400" />
                                    {userPhotos.length} fotoğraf paylaştı
                                </p>
                            </div>
                        </div>

                        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex justify-between items-center">
                            <div>
                                <p className="text-2xl font-black text-slate-900">{userPhotos.length}</p>
                                <p className="text-xs font-bold text-slate-400 uppercase">Photos</p>
                            </div>
                            <div className="text-right">
                                <p className="text-2xl font-black text-slate-900">0</p>
                                <p className="text-xs font-bold text-slate-400 uppercase">Followers</p>
                            </div>
                        </div>
                    </aside>

                    {/* Right Photos */}
                    <div className="md:col-span-3">
                        <div className="flex items-center gap-4 mb-6 border-b border-slate-200 pb-4">
                            <button
                                onClick={() => setActiveTab('photos')}
                                className={`flex items-center gap-2 font-bold pb-4 -mb-4.5 px-2 ${activeTab === 'photos' ? 'text-amber-600 border-b-2 border-amber-600' : 'text-slate-400 hover:text-slate-600'}`}
                            >
                                <Grid size={18} /> Photos
                            </button>
                            <button
                                onClick={() => setActiveTab('favorites')}
                                className={`flex items-center gap-2 font-bold pb-4 -mb-4.5 px-2 ${activeTab === 'favorites' ? 'text-amber-600 border-b-2 border-amber-600' : 'text-slate-400 hover:text-slate-600'}`}
                            >
                                <Heart size={18} /> Favorites
                            </button>
                        </div>

                        {activeTab === 'photos' ? (
                            userPhotos.length === 0 ? (
                                <div className="py-20 text-center text-slate-400 border-2 border-dashed border-slate-200 rounded-3xl">
                                    <p className="font-bold">No photos yet.</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {userPhotos.map(photo => (
                                        <Link to={`/photo/${photo.id}`} key={photo.id} className="group bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all border border-slate-100 block">
                                            <div className="h-48 overflow-hidden relative">
                                                <img src={photo.imageUrl} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                                                {photo.status === 'pending' && <span className="absolute top-2 right-2 bg-amber-400 text-white text-[10px] font-bold px-2 py-0.5 rounded shadow-sm">PENDING</span>}
                                            </div>
                                            <div className="p-4">
                                                <h3 className="font-bold text-slate-900 truncate">{photo.title}</h3>
                                                <div className="flex justify-between items-center mt-2 text-xs text-slate-400 font-bold uppercase tracking-wider">
                                                    <span>{photo.year}</span>
                                                    <div className="flex items-center gap-2">
                                                        <span className="flex items-center gap-1"><MapPin size={10} /> View</span>
                                                        {isOwnProfile && (
                                                            <button onClick={(e) => {
                                                                e.preventDefault();
                                                                // In real app: confirm and delete from DB
                                                                if (confirm('Delete this photo?')) {
                                                                    // delete logic would be here
                                                                    alert('Photo deleted (demo)');
                                                                }
                                                            }} className="text-red-500 hover:text-red-700 p-1">
                                                                <LogOut size={12} className="rotate-180" />
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        </Link>
                                    ))}
                                </div>
                            )
                        ) : (
                            <div className="py-20 text-center text-slate-400 border-2 border-dashed border-slate-200 rounded-3xl">
                                <Heart size={48} className="mx-auto mb-4" />
                                <p className="font-bold text-lg mb-2">Favorileriniz</p>
                                <p className="text-sm">Favori özelliği yakında gelecek!</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Profile Edit Modal */}
            {isOwnProfile && profileUser && (
                <ProfileEditModal
                    isOpen={isEditModalOpen}
                    onClose={() => setIsEditModalOpen(false)}
                    currentUser={{
                        id: profileUser.id,
                        name: profileUser.name,
                        bio: profileUser.bio,
                        avatar: profileUser.avatar
                    }}
                    onSave={() => {
                        // Reload profile data
                        window.location.reload();
                    }}
                />
            )}
        </div>
    );
};
