import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../services/supabase';
import { Link, useNavigate } from 'react-router-dom';
import {
    Image as ImageIcon, Eye, Heart, MessageCircle, TrendingUp,
    Calendar, MapPin, Edit, LogOut, Upload, BarChart3
} from 'lucide-react';

interface UserStats {
    totalPhotos: number;
    totalViews: number;
    totalLikes: number;
    totalComments: number;
    approvedPhotos: number;
    pendingPhotos: number;
}

interface UserPhoto {
    id: string;
    title: string;
    image_url: string;
    views: number;
    status: string;
    created_at: string;
    likes_count?: number;
    comments_count?: number;
}

export const UserDashboard: React.FC = () => {
    const { currentUser, logout } = useAuth();
    const navigate = useNavigate();
    const [stats, setStats] = useState<UserStats>({
        totalPhotos: 0,
        totalViews: 0,
        totalLikes: 0,
        totalComments: 0,
        approvedPhotos: 0,
        pendingPhotos: 0
    });
    const [photos, setPhotos] = useState<UserPhoto[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!currentUser) {
            navigate('/');
            return;
        }

        fetchUserData();
    }, [currentUser, navigate]);

    const fetchUserData = async () => {
        if (!currentUser) return;

        try {
            // Fetch user's photos
            const { data: photosData, error: photosError } = await supabase
                .from('photos')
                .select('*')
                .eq('uploader_id', currentUser.id)
                .order('created_at', { ascending: false });

            if (photosError) throw photosError;

            // Fetch likes count for each photo
            const photosWithCounts = await Promise.all(
                (photosData || []).map(async (photo) => {
                    const { count: likesCount } = await supabase
                        .from('likes')
                        .select('*', { count: 'exact', head: true })
                        .eq('photo_id', photo.id);

                    const { count: commentsCount } = await supabase
                        .from('comments')
                        .select('*', { count: 'exact', head: true })
                        .eq('photo_id', photo.id);

                    return {
                        ...photo,
                        likes_count: likesCount || 0,
                        comments_count: commentsCount || 0
                    };
                })
            );

            setPhotos(photosWithCounts);

            // Calculate stats
            const totalViews = photosWithCounts.reduce((sum, p) => sum + (p.views || 0), 0);
            const totalLikes = photosWithCounts.reduce((sum, p) => sum + (p.likes_count || 0), 0);
            const totalComments = photosWithCounts.reduce((sum, p) => sum + (p.comments_count || 0), 0);
            const approvedPhotos = photosWithCounts.filter(p => p.status === 'approved').length;
            const pendingPhotos = photosWithCounts.filter(p => p.status === 'pending').length;

            setStats({
                totalPhotos: photosWithCounts.length,
                totalViews,
                totalLikes,
                totalComments,
                approvedPhotos,
                pendingPhotos
            });

            setLoading(false);
        } catch (error) {
            console.error('Error fetching user data:', error);
            setLoading(false);
        }
    };

    const handleLogout = async () => {
        await logout();
        navigate('/');
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-100 flex items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-slate-900"></div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-100">
            {/* Header */}
            <header className="bg-white border-b border-slate-200 shadow-sm">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <img
                                src={currentUser?.avatar || '/images/avatar-placeholder.png'}
                                alt={currentUser?.name}
                                className="w-16 h-16 rounded-full border-4 border-amber-500 shadow-md"
                            />
                            <div>
                                <h1 className="text-2xl font-black text-slate-800">{currentUser?.name}</h1>
                                <p className="text-sm text-slate-500">{currentUser?.email}</p>
                                {currentUser?.role === 'admin' && (
                                    <span className="inline-block mt-1 px-3 py-1 bg-purple-100 text-purple-700 text-xs font-bold rounded-full">
                                        Admin
                                    </span>
                                )}
                            </div>
                        </div>
                        <div className="flex items-center gap-3">
                            <Link
                                to="/"
                                className="px-4 py-2 bg-slate-200 text-slate-700 rounded-lg font-bold hover:bg-slate-300 transition-colors flex items-center gap-2"
                            >
                                <MapPin size={18} />
                                Back to Map
                            </Link>
                            {currentUser?.role === 'admin' && (
                                <Link
                                    to="/admin"
                                    className="px-4 py-2 bg-purple-500 text-white rounded-lg font-bold hover:bg-purple-600 transition-colors"
                                >
                                    Admin Panel
                                </Link>
                            )}
                            <button
                                onClick={handleLogout}
                                className="px-4 py-2 bg-red-500 text-white rounded-lg font-bold hover:bg-red-600 transition-colors flex items-center gap-2"
                            >
                                <LogOut size={18} />
                                Logout
                            </button>
                        </div>
                    </div>
                </div>
            </header>

            {/* Main Content */}
            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Stats Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                    <div className="bg-gradient-to-br from-blue-500 to-blue-600 p-6 rounded-2xl shadow-lg text-white">
                        <div className="flex items-center justify-between mb-4">
                            <ImageIcon size={32} className="opacity-80" />
                            <BarChart3 size={24} className="opacity-60" />
                        </div>
                        <p className="text-sm font-bold opacity-90 uppercase tracking-wider mb-2">Total Photos</p>
                        <p className="text-5xl font-black">{stats.totalPhotos}</p>
                        <div className="mt-3 flex gap-2 text-xs">
                            <span className="bg-white/20 px-2 py-1 rounded">
                                {stats.approvedPhotos} approved
                            </span>
                            {stats.pendingPhotos > 0 && (
                                <span className="bg-amber-500/30 px-2 py-1 rounded">
                                    {stats.pendingPhotos} pending
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="bg-gradient-to-br from-purple-500 to-purple-600 p-6 rounded-2xl shadow-lg text-white">
                        <div className="flex items-center justify-between mb-4">
                            <Eye size={32} className="opacity-80" />
                            <TrendingUp size={24} className="opacity-60" />
                        </div>
                        <p className="text-sm font-bold opacity-90 uppercase tracking-wider mb-2">Total Views</p>
                        <p className="text-5xl font-black">{stats.totalViews.toLocaleString()}</p>
                        {stats.totalPhotos > 0 && (
                            <p className="text-sm mt-3 bg-white/20 inline-block px-2 py-1 rounded">
                                {Math.round(stats.totalViews / stats.totalPhotos)} avg per photo
                            </p>
                        )}
                    </div>

                    <div className="bg-gradient-to-br from-red-500 to-red-600 p-6 rounded-2xl shadow-lg text-white">
                        <div className="flex items-center justify-between mb-4">
                            <Heart size={32} className="opacity-80" />
                        </div>
                        <p className="text-sm font-bold opacity-90 uppercase tracking-wider mb-2">Total Likes</p>
                        <p className="text-5xl font-black">{stats.totalLikes}</p>
                        {stats.totalPhotos > 0 && (
                            <p className="text-sm mt-3 bg-white/20 inline-block px-2 py-1 rounded">
                                {Math.round(stats.totalLikes / stats.totalPhotos)} avg per photo
                            </p>
                        )}
                    </div>

                    <div className="bg-gradient-to-br from-green-500 to-green-600 p-6 rounded-2xl shadow-lg text-white">
                        <div className="flex items-center justify-between mb-4">
                            <MessageCircle size={32} className="opacity-80" />
                        </div>
                        <p className="text-sm font-bold opacity-90 uppercase tracking-wider mb-2">Total Comments</p>
                        <p className="text-5xl font-black">{stats.totalComments}</p>
                        {stats.totalPhotos > 0 && (
                            <p className="text-sm mt-3 bg-white/20 inline-block px-2 py-1 rounded">
                                {Math.round(stats.totalComments / stats.totalPhotos)} avg per photo
                            </p>
                        )}
                    </div>
                </div>

                {/* Photos Section */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                    <div className="p-6 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                        <div>
                            <h2 className="text-2xl font-black text-slate-800">My Photos</h2>
                            <p className="text-sm text-slate-500 mt-1">Manage your uploaded historical photos</p>
                        </div>
                        <Link
                            to="/?upload=true"
                            className="px-6 py-3 bg-amber-500 text-white rounded-lg font-bold hover:bg-amber-600 transition-colors flex items-center gap-2"
                        >
                            <Upload size={18} />
                            Upload New Photo
                        </Link>
                    </div>

                    {photos.length === 0 ? (
                        <div className="p-12 text-center">
                            <ImageIcon size={64} className="text-slate-300 mx-auto mb-4" />
                            <h3 className="text-xl font-bold text-slate-600 mb-2">No photos yet</h3>
                            <p className="text-slate-500 mb-6">Start sharing historical photos with the community!</p>
                            <Link
                                to="/?upload=true"
                                className="inline-flex items-center gap-2 px-6 py-3 bg-amber-500 text-white rounded-lg font-bold hover:bg-amber-600 transition-colors"
                            >
                                <Upload size={18} />
                                Upload Your First Photo
                            </Link>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="bg-slate-50 border-b border-slate-200">
                                    <tr className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                                        <th className="px-6 py-4 text-left">Photo</th>
                                        <th className="px-6 py-4 text-left">Title</th>
                                        <th className="px-6 py-4 text-left">Status</th>
                                        <th className="px-6 py-4 text-center">Views</th>
                                        <th className="px-6 py-4 text-center">Likes</th>
                                        <th className="px-6 py-4 text-center">Comments</th>
                                        <th className="px-6 py-4 text-left">Uploaded</th>
                                        <th className="px-6 py-4 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {photos.map(photo => (
                                        <tr key={photo.id} className="hover:bg-slate-50 transition-colors">
                                            <td className="px-6 py-4">
                                                <img
                                                    src={photo.image_url}
                                                    alt={photo.title}
                                                    className="w-20 h-20 object-cover rounded-lg shadow-sm"
                                                />
                                            </td>
                                            <td className="px-6 py-4">
                                                <p className="font-bold text-slate-800 text-sm">{photo.title}</p>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className={`px-3 py-1 rounded-full text-xs uppercase font-bold ${photo.status === 'approved'
                                                        ? 'bg-green-100 text-green-700'
                                                        : photo.status === 'pending'
                                                            ? 'bg-amber-100 text-amber-700'
                                                            : 'bg-red-100 text-red-700'
                                                    }`}>
                                                    {photo.status}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <div className="flex items-center justify-center gap-1">
                                                    <Eye size={14} className="text-slate-400" />
                                                    <span className="text-sm font-bold text-slate-700">{photo.views || 0}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <div className="flex items-center justify-center gap-1">
                                                    <Heart size={14} className="text-red-400" />
                                                    <span className="text-sm font-bold text-slate-700">{photo.likes_count || 0}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <div className="flex items-center justify-center gap-1">
                                                    <MessageCircle size={14} className="text-green-400" />
                                                    <span className="text-sm font-bold text-slate-700">{photo.comments_count || 0}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-sm text-slate-600">
                                                <div className="flex items-center gap-1">
                                                    <Calendar size={14} className="text-slate-400" />
                                                    {new Date(photo.created_at).toLocaleDateString()}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex justify-end gap-2">
                                                    <Link
                                                        to={`/photo/${photo.id}`}
                                                        className="p-2 hover:bg-blue-100 rounded-lg transition-colors group"
                                                        title="View Photo"
                                                    >
                                                        <Eye size={16} className="text-slate-400 group-hover:text-blue-600" />
                                                    </Link>
                                                    <button
                                                        className="p-2 hover:bg-slate-100 rounded-lg transition-colors group"
                                                        title="Edit Photo"
                                                    >
                                                        <Edit size={16} className="text-slate-400 group-hover:text-slate-600" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
};
