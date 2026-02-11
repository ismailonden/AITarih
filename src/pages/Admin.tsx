import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { supabase } from '../services/supabase';
import { useAuth } from '../context/AuthContext';
import { User, HistoryPhoto } from '../../types';
import {
    Check, X, Shield, Trash2, Eye, Map, LogOut, Users, Image as ImageIcon,
    TrendingUp, Settings, Bell, BarChart3, Edit, ExternalLink, UserCheck,
    UserX, Crown, Activity
} from 'lucide-react';
import { EditPhotoModal } from '../components/EditPhotoModal';
import { ToastContainer, useToast } from '../components/Toast';
import { NotificationBell } from '../components/NotificationBell';

type AdminView = 'dashboard' | 'users' | 'photos' | 'analytics' | 'settings';

interface PhotoWithDetails extends HistoryPhoto {
    uploaderName?: string;
    viewsCount?: number;
    sources?: { source: string; count: number }[];
}

export const Admin: React.FC = () => {
    const { currentUser, logout, loading: authLoading } = useAuth();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [currentView, setCurrentView] = useState<AdminView>('dashboard');
    const toast = useToast();

    // Stats
    const [stats, setStats] = useState({
        users: 0,
        photos: 0,
        views: 0,
        pendingUsers: 0,
        pendingPhotos: 0,
        storageUsed: 0, // in MB
        storageLimit: 500 // Supabase free tier: 500MB
    });

    // Data
    const [pendingPhotos, setPendingPhotos] = useState<PhotoWithDetails[]>([]);
    const [pendingUsers, setPendingUsers] = useState<User[]>([]);
    const [allUsers, setAllUsers] = useState<User[]>([]);
    const [allPhotos, setAllPhotos] = useState<PhotoWithDetails[]>([]);

    // Edit Modal
    const [editingPhoto, setEditingPhoto] = useState<PhotoWithDetails | null>(null);

    // Settings
    const [settings, setSettings] = useState({
        autoApprove: false,
        emailNotifications: true,
        publicRegistration: true
    });

    useEffect(() => {
        // Add timeout fallback - if auth takes too long, proceed anyway
        const timeout = setTimeout(() => {
            if (loading) {
                console.warn('Admin: Auth timeout, proceeding...');
                setLoading(false);
            }
        }, 3000);

        if (authLoading) return;

        clearTimeout(timeout);

        if (!currentUser) {
            navigate('/');
            return;
        }

        // Quick admin check
        if (currentUser.role !== 'admin') {
            setError("Unauthorized access. Admin role required.");
            setLoading(false);
            setTimeout(() => navigate('/'), 2000);
            return;
        }

        // Minimal initial load - just mark as ready
        console.log('🔧 Admin: Ready');
        setLoading(false);

        return () => clearTimeout(timeout);
    }, [currentUser, authLoading, navigate, loading]);

    // Lazy load users when Users tab is clicked
    const loadUsers = async () => {
        if (allUsers.length > 0) return; // Already loaded
        console.log('🔧 Admin: Loading users...');
        const { data } = await supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(1000);
        if (data) {
            const users = data.map((u: any) => ({
                id: u.id,
                name: u.full_name || u.username || 'No Name',
                email: u.email || '',
                avatar: u.avatar_url,
                bio: u.bio,
                role: u.role,
                joinedDate: u.created_at,
                status: u.status,
                isVerified: u.status === 'approved',
                views: 0,
                favorites: []
            }));
            setAllUsers(users);
            setPendingUsers(users.filter(u => u.status === 'pending'));
            setStats(prev => ({ ...prev, users: data.length, pendingUsers: users.filter(u => u.status === 'pending').length }));
        }
    };

    // Lazy load photos when Photos tab is clicked
    const loadPhotos = async () => {
        if (allPhotos.length > 0) return; // Already loaded
        console.log('🔧 Admin: Loading photos...');
        const { data } = await supabase.from('photos').select('*').order('created_at', { ascending: false }).limit(1000);
        if (data) {
            const photos = data.map((p: any) => ({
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
                comments: [],
                uploaderName: 'User',
                viewsCount: p.views || 0
            }));
            setAllPhotos(photos);
            setPendingPhotos(photos.filter(p => p.status === 'pending'));
            const totalViews = data.reduce((sum: number, p: any) => sum + (p.views || 0), 0);
            setStats(prev => ({ ...prev, photos: data.length, views: totalViews, pendingPhotos: photos.filter(p => p.status === 'pending').length }));
        }
    };

    // Handle view change with lazy loading
    const handleViewChange = (view: AdminView) => {
        setCurrentView(view);
        if (view === 'users') loadUsers();
        if (view === 'photos') loadPhotos();
    };

    // User Actions
    const handleApproveUser = async (userId: string) => {
        const { error } = await supabase.from('profiles').update({ status: 'approved' }).eq('id', userId);
        if (!error) {
            setPendingUsers(pendingUsers.filter(u => u.id !== userId));
            setAllUsers(allUsers.map(u => u.id === userId ? { ...u, status: 'approved' } : u));
            toast.success("User approved successfully!");
        } else {
            toast.error("Failed to approve user");
        }
    };

    const handleRejectUser = async (userId: string) => {
        if (!confirm("Are you sure you want to reject this user?")) return;
        const { error } = await supabase.from('profiles').update({ status: 'rejected' }).eq('id', userId);
        if (!error) {
            setPendingUsers(pendingUsers.filter(u => u.id !== userId));
            toast.success("User rejected");
        } else {
            toast.error("Failed to reject user");
        }
    };

    const handleDeleteUser = async (userId: string) => {
        if (!confirm("Are you sure you want to delete this user? This action cannot be undone!")) return;
        const { error } = await supabase.from('profiles').delete().eq('id', userId);
        if (!error) {
            setAllUsers(allUsers.filter(u => u.id !== userId));
            toast.success("User deleted successfully");
        } else {
            toast.error("Failed to delete user");
        }
    };

    const handleChangeRole = async (userId: string, newRole: 'user' | 'admin') => {
        const { error } = await supabase.from('profiles').update({ role: newRole }).eq('id', userId);
        if (!error) {
            setAllUsers(allUsers.map(u => u.id === userId ? { ...u, role: newRole } : u));
            toast.success(`User role changed to ${newRole}`);
        } else {
            toast.error("Failed to change user role");
        }
    };

    // Photo Actions
    const handleApprovePhoto = async (photoId: string) => {
        const { error } = await supabase.from('photos').update({ status: 'approved' }).eq('id', photoId);
        if (!error) {
            setPendingPhotos(pendingPhotos.filter(p => p.id !== photoId));
            setAllPhotos(allPhotos.map(p => p.id === photoId ? { ...p, status: 'approved' } : p));
            toast.success("Photo published successfully!");
        } else {
            toast.error("Failed to approve photo");
        }
    };

    const handleRejectPhoto = async (photoId: string) => {
        if (!confirm("Are you sure you want to reject this photo?")) return;
        const { error } = await supabase.from('photos').delete().eq('id', photoId);
        if (!error) {
            setPendingPhotos(pendingPhotos.filter(p => p.id !== photoId));
            setAllPhotos(allPhotos.filter(p => p.id !== photoId));
            toast.success("Photo rejected");
        } else {
            toast.error("Failed to reject photo");
        }
    };

    const handleDeletePhoto = async (photoId: string) => {
        if (!confirm("Are you sure you want to delete this photo? This action cannot be undone!")) return;
        const { error } = await supabase.from('photos').delete().eq('id', photoId);
        if (!error) {
            setAllPhotos(allPhotos.filter(p => p.id !== photoId));
            toast.success("Photo deleted successfully");
        } else {
            toast.error("Failed to delete photo");
        }
    };

    const handleSaveSettings = async () => {
        // In a real app, save to database
        toast.success("Settings saved successfully!");
    };

    const refreshData = async () => {
        // Refresh all photos after edit
        const { data: aPhotos } = await supabase
            .from('photos')
            .select('*, profiles(full_name, username)')
            .order('created_at', { ascending: false });

        if (aPhotos) {
            setAllPhotos(aPhotos.map(p => ({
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
                comments: [],
                uploaderName: (p.profiles as any)?.full_name || (p.profiles as any)?.username || 'Unknown',
                viewsCount: p.views || 0
            })));
        }
    };

    if (loading || authLoading) return (
        <div className="flex bg-slate-100 h-screen items-center justify-center flex-col">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-slate-900 mb-4"></div>
            <p className="text-slate-500 font-mono text-sm animate-pulse">Loading Admin Panel...</p>
        </div>
    );

    if (error) return (
        <div className="flex bg-slate-100 h-screen items-center justify-center flex-col p-8">
            <div className="bg-white p-8 rounded-2xl shadow-lg border border-red-200 max-w-md">
                <div className="flex items-center gap-3 mb-4">
                    <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                        <X className="text-red-600" size={24} />
                    </div>
                    <h2 className="text-xl font-bold text-slate-800">Error Loading Admin Panel</h2>
                </div>
                <p className="text-slate-600 mb-6">{error}</p>
                <div className="flex gap-3">
                    <button onClick={() => navigate('/')} className="flex-1 bg-slate-900 text-white px-4 py-2 rounded-lg font-bold hover:bg-slate-800 transition-colors">
                        Go to Home
                    </button>
                    <button onClick={() => window.location.reload()} className="flex-1 bg-slate-200 text-slate-700 px-4 py-2 rounded-lg font-bold hover:bg-slate-300 transition-colors">
                        Retry
                    </button>
                </div>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-slate-100 flex">
            {/* Sidebar */}
            <aside className="w-64 bg-gradient-to-b from-slate-900 to-slate-800 text-white flex-shrink-0 hidden md:flex flex-col shadow-2xl">
                <div className="p-6">
                    <h2 className="font-black text-xl tracking-widest text-amber-500 mb-2">ADMIN PANEL</h2>
                    <p className="text-xs text-slate-400 mb-8">History Map Explorer</p>

                    <nav className="space-y-2">
                        <button
                            onClick={() => setCurrentView('dashboard')}
                            className={`flex items-center gap-3 w-full px-4 py-3 rounded-lg transition-all ${currentView === 'dashboard'
                                ? 'bg-amber-500 text-white shadow-lg'
                                : 'text-slate-300 hover:bg-slate-700 hover:text-white'
                                }`}
                        >
                            <BarChart3 size={18} />
                            <span className="font-bold text-sm">Dashboard</span>
                        </button>

                        <button
                            onClick={() => handleViewChange('users')}
                            className={`flex items-center gap-3 w-full px-4 py-3 rounded-lg transition-all ${currentView === 'users'
                                ? 'bg-amber-500 text-white shadow-lg'
                                : 'text-slate-300 hover:bg-slate-700 hover:text-white'
                                }`}
                        >
                            <Users size={18} />
                            <span className="font-bold text-sm">Users</span>
                            {stats.pendingUsers > 0 && (
                                <span className="ml-auto bg-red-500 text-white text-xs px-2 py-0.5 rounded-full font-bold">
                                    {stats.pendingUsers}
                                </span>
                            )}
                        </button>

                        <button
                            onClick={() => handleViewChange('photos')}
                            className={`flex items-center gap-3 w-full px-4 py-3 rounded-lg transition-all ${currentView === 'photos'
                                ? 'bg-amber-500 text-white shadow-lg'
                                : 'text-slate-300 hover:bg-slate-700 hover:text-white'
                                }`}
                        >
                            <ImageIcon size={18} />
                            <span className="font-bold text-sm">Photos</span>
                            {stats.pendingPhotos > 0 && (
                                <span className="ml-auto bg-red-500 text-white text-xs px-2 py-0.5 rounded-full font-bold">
                                    {stats.pendingPhotos}
                                </span>
                            )}
                        </button>

                        <button
                            onClick={() => setCurrentView('analytics')}
                            className={`flex items-center gap-3 w-full px-4 py-3 rounded-lg transition-all ${currentView === 'analytics'
                                ? 'bg-amber-500 text-white shadow-lg'
                                : 'text-slate-300 hover:bg-slate-700 hover:text-white'
                                }`}
                        >
                            <TrendingUp size={18} />
                            <span className="font-bold text-sm">Analytics</span>
                        </button>

                        <button
                            onClick={() => setCurrentView('settings')}
                            className={`flex items-center gap-3 w-full px-4 py-3 rounded-lg transition-all ${currentView === 'settings'
                                ? 'bg-amber-500 text-white shadow-lg'
                                : 'text-slate-300 hover:bg-slate-700 hover:text-white'
                                }`}
                        >
                            <Settings size={18} />
                            <span className="font-bold text-sm">Settings</span>
                        </button>
                    </nav>

                    <div className="mt-8 pt-8 border-t border-slate-700 space-y-2">
                        <Link to="/" className="flex items-center gap-3 text-slate-400 hover:text-white transition-colors px-4 py-2">
                            <Map size={18} />
                            <span className="text-sm">Back to Map</span>
                        </Link>
                        <button onClick={logout} className="flex items-center gap-3 text-red-400 hover:text-red-300 transition-colors w-full px-4 py-2">
                            <LogOut size={18} />
                            <span className="text-sm">Logout</span>
                        </button>
                    </div>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 overflow-y-auto">
                {/* Header */}
                <header className="bg-white border-b border-slate-200 px-8 py-6 sticky top-0 z-10 shadow-sm">
                    <div className="flex justify-between items-center">
                        <div>
                            <h1 className="text-3xl font-black text-slate-800">
                                {currentView === 'dashboard' && 'Dashboard'}
                                {currentView === 'users' && 'User Management'}
                                {currentView === 'photos' && 'Photo Management'}
                                {currentView === 'analytics' && 'Analytics & Insights'}
                                {currentView === 'settings' && 'Settings'}
                            </h1>
                            <p className="text-sm text-slate-500 mt-1">
                                {currentView === 'dashboard' && 'Overview of your platform'}
                                {currentView === 'users' && 'Manage users, roles, and permissions'}
                                {currentView === 'photos' && 'Manage historical photos and content'}
                                {currentView === 'analytics' && 'View detailed statistics and trends'}
                                {currentView === 'settings' && 'Configure platform settings'}
                            </p>
                        </div>
                        <div className="flex items-center gap-4">
                            {/* <NotificationBell /> */}
                            <div className="flex items-center gap-3 pl-4 border-l border-slate-200">
                                <img src={currentUser?.avatar} className="w-10 h-10 rounded-full border-2 border-amber-500" alt="Admin" />
                                <div className="hidden sm:block">
                                    <p className="font-bold text-slate-700 text-sm">{currentUser?.name}</p>
                                    <p className="text-xs text-slate-500">Super Admin</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </header>

                <div className="p-8">
                    {/* Dashboard View */}
                    {currentView === 'dashboard' && (
                        <>
                            {/* Quick Access Cards */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                                <button
                                    onClick={() => handleViewChange('users')}
                                    className="bg-gradient-to-br from-blue-500 to-blue-600 p-8 rounded-2xl shadow-lg hover:shadow-xl transition-all text-white text-left group hover:scale-105"
                                >
                                    <Users size={40} className="opacity-80 mb-4" />
                                    <p className="text-xl font-black">Manage Users</p>
                                    <p className="text-sm opacity-75 mt-1">View and manage all users</p>
                                </button>

                                <button
                                    onClick={() => handleViewChange('photos')}
                                    className="bg-gradient-to-br from-purple-500 to-purple-600 p-8 rounded-2xl shadow-lg hover:shadow-xl transition-all text-white text-left group hover:scale-105"
                                >
                                    <ImageIcon size={40} className="opacity-80 mb-4" />
                                    <p className="text-xl font-black">Manage Photos</p>
                                    <p className="text-sm opacity-75 mt-1">Review and edit photos</p>
                                </button>

                                <button
                                    onClick={() => setCurrentView('settings')}
                                    className="bg-gradient-to-br from-slate-600 to-slate-700 p-8 rounded-2xl shadow-lg hover:shadow-xl transition-all text-white text-left group hover:scale-105"
                                >
                                    <Settings size={40} className="opacity-80 mb-4" />
                                    <p className="text-xl font-black">Settings</p>
                                    <p className="text-sm opacity-75 mt-1">Configure platform options</p>
                                </button>
                            </div>

                            {/* Welcome Message */}
                            <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200 text-center">
                                <h2 className="text-2xl font-bold text-slate-800 mb-2">Welcome, {currentUser?.name}!</h2>
                                <p className="text-slate-500">Select a section above to manage your platform.</p>
                            </div>
                        </>
                    )}
                    {/* Users View */}
                    {currentView === 'users' && (
                        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                            <div className="p-6 border-b border-slate-200 bg-slate-50">
                                <h3 className="font-bold text-lg">All Users ({allUsers.length})</h3>
                                <p className="text-sm text-slate-500 mt-1">Manage user roles, status, and permissions</p>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead className="bg-slate-50 border-b border-slate-200">
                                        <tr className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                                            <th className="px-6 py-4 text-left">User</th>
                                            <th className="px-6 py-4 text-left">Email</th>
                                            <th className="px-6 py-4 text-left">Role</th>
                                            <th className="px-6 py-4 text-left">Status</th>
                                            <th className="px-6 py-4 text-left">Joined</th>
                                            <th className="px-6 py-4 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {allUsers.map(user => (
                                            <tr key={user.id} className="hover:bg-slate-50 transition-colors">
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-slate-300 to-slate-400 flex items-center justify-center text-sm font-bold text-white">
                                                            {user.name.charAt(0).toUpperCase()}
                                                        </div>
                                                        <span className="font-bold text-slate-800">{user.name}</span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 text-sm text-slate-600">{user.email}</td>
                                                <td className="px-6 py-4">
                                                    <span className={`px-3 py-1 rounded-full text-xs uppercase font-bold ${user.role === 'admin'
                                                        ? 'bg-purple-100 text-purple-700'
                                                        : 'bg-slate-100 text-slate-600'
                                                        }`}>
                                                        {user.role === 'admin' && <Crown size={12} className="inline mr-1" />}
                                                        {user.role}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className={`px-3 py-1 rounded-full text-xs uppercase font-bold ${user.status === 'approved'
                                                        ? 'bg-green-100 text-green-700'
                                                        : user.status === 'pending'
                                                            ? 'bg-amber-100 text-amber-700'
                                                            : 'bg-red-100 text-red-700'
                                                        }`}>
                                                        {user.status}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 text-sm text-slate-600">
                                                    {new Date(user.joinedDate).toLocaleDateString()}
                                                </td>
                                                <td className="px-6 py-4">
                                                    {currentUser?.id !== user.id && (
                                                        <div className="flex justify-end gap-2">
                                                            {user.status === 'pending' && (
                                                                <>
                                                                    <button
                                                                        onClick={() => handleApproveUser(user.id)}
                                                                        className="p-2 hover:bg-green-100 rounded-lg transition-colors group"
                                                                        title="Approve User"
                                                                    >
                                                                        <UserCheck size={16} className="text-slate-400 group-hover:text-green-600" />
                                                                    </button>
                                                                    <button
                                                                        onClick={() => handleRejectUser(user.id)}
                                                                        className="p-2 hover:bg-red-100 rounded-lg transition-colors group"
                                                                        title="Reject User"
                                                                    >
                                                                        <UserX size={16} className="text-slate-400 group-hover:text-red-600" />
                                                                    </button>
                                                                </>
                                                            )}
                                                            <button
                                                                onClick={() => handleChangeRole(user.id, user.role === 'admin' ? 'user' : 'admin')}
                                                                className="p-2 hover:bg-purple-100 rounded-lg transition-colors group"
                                                                title={user.role === 'admin' ? 'Demote to User' : 'Promote to Admin'}
                                                            >
                                                                <Shield size={16} className="text-slate-400 group-hover:text-purple-600" />
                                                            </button>
                                                            <button
                                                                onClick={() => handleDeleteUser(user.id)}
                                                                className="p-2 hover:bg-red-100 rounded-lg transition-colors group"
                                                                title="Delete User"
                                                            >
                                                                <Trash2 size={16} className="text-slate-400 group-hover:text-red-600" />
                                                            </button>
                                                        </div>
                                                    )}
                                                    {currentUser?.id === user.id && (
                                                        <span className="text-xs text-slate-400 italic">You</span>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )
                    }

                    {/* Photos View */}
                    {
                        currentView === 'photos' && (
                            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                                <div className="p-6 border-b border-slate-200 bg-slate-50">
                                    <h3 className="font-bold text-lg">All Photos ({allPhotos.length})</h3>
                                    <p className="text-sm text-slate-500 mt-1">Manage historical photos and content</p>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full">
                                        <thead className="bg-slate-50 border-b border-slate-200">
                                            <tr className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                                                <th className="px-6 py-4 text-left">Photo</th>
                                                <th className="px-6 py-4 text-left">Title</th>
                                                <th className="px-6 py-4 text-left">Uploader</th>
                                                <th className="px-6 py-4 text-left">Year</th>
                                                <th className="px-6 py-4 text-left">Views</th>
                                                <th className="px-6 py-4 text-left">Status</th>
                                                <th className="px-6 py-4 text-right">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {allPhotos.map(photo => (
                                                <tr key={photo.id} className="hover:bg-slate-50 transition-colors">
                                                    <td className="px-6 py-4">
                                                        <img
                                                            src={photo.imageUrl}
                                                            className="w-16 h-16 object-cover rounded-lg shadow-sm"
                                                            alt={photo.title}
                                                        />
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <p className="font-bold text-slate-800 text-sm">{photo.title}</p>
                                                        <p className="text-xs text-slate-500 mt-1 line-clamp-1">{photo.description}</p>
                                                    </td>
                                                    <td className="px-6 py-4 text-sm text-slate-600">{photo.uploaderName}</td>
                                                    <td className="px-6 py-4 text-sm text-slate-600">{photo.year}</td>
                                                    <td className="px-6 py-4">
                                                        <div className="flex items-center gap-2">
                                                            <Eye size={14} className="text-slate-400" />
                                                            <span className="text-sm font-bold text-slate-700">{photo.viewsCount}</span>
                                                        </div>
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
                                                    <td className="px-6 py-4">
                                                        <div className="flex justify-end gap-2">
                                                            {photo.status === 'pending' && (
                                                                <>
                                                                    <button
                                                                        onClick={() => handleApprovePhoto(photo.id)}
                                                                        className="p-2 hover:bg-green-100 rounded-lg transition-colors group"
                                                                        title="Approve Photo"
                                                                    >
                                                                        <Check size={16} className="text-slate-400 group-hover:text-green-600" />
                                                                    </button>
                                                                    <button
                                                                        onClick={() => handleRejectPhoto(photo.id)}
                                                                        className="p-2 hover:bg-red-100 rounded-lg transition-colors group"
                                                                        title="Reject Photo"
                                                                    >
                                                                        <X size={16} className="text-slate-400 group-hover:text-red-600" />
                                                                    </button>
                                                                </>
                                                            )}
                                                            <Link
                                                                to={`/photo/${photo.id}`}
                                                                target="_blank"
                                                                className="p-2 hover:bg-blue-100 rounded-lg transition-colors group"
                                                                title="View Photo"
                                                            >
                                                                <Eye size={16} className="text-slate-400 group-hover:text-blue-600" />
                                                            </Link>
                                                            <button
                                                                onClick={() => setEditingPhoto(photo)}
                                                                className="p-2 hover:bg-slate-100 rounded-lg transition-colors group"
                                                                title="Edit Photo"
                                                            >
                                                                <Edit size={16} className="text-slate-400 group-hover:text-slate-600" />
                                                            </button>
                                                            <button
                                                                onClick={() => handleDeletePhoto(photo.id)}
                                                                className="p-2 hover:bg-red-100 rounded-lg transition-colors group"
                                                                title="Delete Photo"
                                                            >
                                                                <Trash2 size={16} className="text-slate-400 group-hover:text-red-600" />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )
                    }

                    {/* Analytics View */}
                    {
                        currentView === 'analytics' && (
                            <div className="space-y-6">
                                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                                    <h3 className="font-bold text-lg mb-6">Photo Performance</h3>
                                    <div className="space-y-4">
                                        {allPhotos
                                            .sort((a, b) => (b.viewsCount || 0) - (a.viewsCount || 0))
                                            .slice(0, 10)
                                            .map((photo, index) => (
                                                <div key={photo.id} className="flex items-center gap-4">
                                                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-white font-bold text-sm">
                                                        {index + 1}
                                                    </div>
                                                    <img src={photo.imageUrl} className="w-16 h-16 object-cover rounded-lg shadow-sm" alt={photo.title} />
                                                    <div className="flex-1">
                                                        <p className="font-bold text-slate-800 text-sm">{photo.title}</p>
                                                        <p className="text-xs text-slate-500">{photo.year} • {photo.uploaderName}</p>
                                                    </div>
                                                    <div className="text-right">
                                                        <p className="font-black text-2xl text-slate-800">{photo.viewsCount}</p>
                                                        <p className="text-xs text-slate-500">views</p>
                                                    </div>
                                                </div>
                                            ))}
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                                        <h3 className="font-bold text-lg mb-4">Traffic Sources</h3>
                                        <div className="space-y-3">
                                            <div className="flex justify-between items-center">
                                                <span className="text-sm text-slate-600">Direct</span>
                                                <div className="flex items-center gap-3">
                                                    <div className="w-32 h-2 bg-slate-100 rounded-full overflow-hidden">
                                                        <div className="h-full bg-blue-500" style={{ width: '65%' }}></div>
                                                    </div>
                                                    <span className="text-sm font-bold text-slate-800 w-12 text-right">65%</span>
                                                </div>
                                            </div>
                                            <div className="flex justify-between items-center">
                                                <span className="text-sm text-slate-600">Social Media</span>
                                                <div className="flex items-center gap-3">
                                                    <div className="w-32 h-2 bg-slate-100 rounded-full overflow-hidden">
                                                        <div className="h-full bg-purple-500" style={{ width: '25%' }}></div>
                                                    </div>
                                                    <span className="text-sm font-bold text-slate-800 w-12 text-right">25%</span>
                                                </div>
                                            </div>
                                            <div className="flex justify-between items-center">
                                                <span className="text-sm text-slate-600">Search Engines</span>
                                                <div className="flex items-center gap-3">
                                                    <div className="w-32 h-2 bg-slate-100 rounded-full overflow-hidden">
                                                        <div className="h-full bg-green-500" style={{ width: '10%' }}></div>
                                                    </div>
                                                    <span className="text-sm font-bold text-slate-800 w-12 text-right">10%</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                                        <h3 className="font-bold text-lg mb-4">Platform Stats</h3>
                                        <div className="space-y-4">
                                            <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                                                <span className="text-sm text-slate-600">Avg. Views per Photo</span>
                                                <span className="text-lg font-black text-slate-800">
                                                    {stats.photos > 0 ? Math.round(stats.views / stats.photos) : 0}
                                                </span>
                                            </div>
                                            <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                                                <span className="text-sm text-slate-600">Active Users</span>
                                                <span className="text-lg font-black text-slate-800">
                                                    {allUsers.filter(u => u.status === 'approved').length}
                                                </span>
                                            </div>
                                            <div className="flex justify-between items-center">
                                                <span className="text-sm text-slate-600">Approval Rate</span>
                                                <span className="text-lg font-black text-green-600">
                                                    {stats.photos > 0
                                                        ? Math.round((allPhotos.filter(p => p.status === 'approved').length / stats.photos) * 100)
                                                        : 0}%
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )
                    }

                    {/* Settings View */}
                    {
                        currentView === 'settings' && (
                            <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
                                <h3 className="font-bold text-lg mb-6">Platform Settings</h3>
                                <div className="space-y-6">
                                    <div className="pb-6 border-b border-slate-200">
                                        <label className="flex items-center justify-between">
                                            <div>
                                                <p className="font-bold text-slate-800">Auto-approve photos</p>
                                                <p className="text-sm text-slate-500 mt-1">Automatically approve photos from verified users</p>
                                            </div>
                                            <input
                                                type="checkbox"
                                                className="w-12 h-6"
                                                checked={settings.autoApprove}
                                                onChange={(e) => setSettings({ ...settings, autoApprove: e.target.checked })}
                                            />
                                        </label>
                                    </div>
                                    <div className="pb-6 border-b border-slate-200">
                                        <label className="flex items-center justify-between">
                                            <div>
                                                <p className="font-bold text-slate-800">Email notifications</p>
                                                <p className="text-sm text-slate-500 mt-1">Receive email alerts for pending approvals</p>
                                            </div>
                                            <input
                                                type="checkbox"
                                                className="w-12 h-6"
                                                checked={settings.emailNotifications}
                                                onChange={(e) => setSettings({ ...settings, emailNotifications: e.target.checked })}
                                            />
                                        </label>
                                    </div>
                                    <div className="pb-6 border-b border-slate-200">
                                        <label className="flex items-center justify-between">
                                            <div>
                                                <p className="font-bold text-slate-800">Public registration</p>
                                                <p className="text-sm text-slate-500 mt-1">Allow new users to register</p>
                                            </div>
                                            <input
                                                type="checkbox"
                                                className="w-12 h-6"
                                                checked={settings.publicRegistration}
                                                onChange={(e) => setSettings({ ...settings, publicRegistration: e.target.checked })}
                                            />
                                        </label>
                                    </div>
                                    <button
                                        onClick={handleSaveSettings}
                                        className="bg-amber-500 text-white px-6 py-3 rounded-lg font-bold hover:bg-amber-600 transition-colors"
                                    >
                                        Save Settings
                                    </button>
                                </div>
                            </div>
                        )
                    }
                </div >
            </main >

            {/* Toast Notifications */}
            < ToastContainer toasts={toast.toasts} onRemove={toast.removeToast} />

            {/* Edit Photo Modal */}
            {
                editingPhoto && (
                    <EditPhotoModal
                        photo={editingPhoto}
                        onClose={() => setEditingPhoto(null)}
                        onSave={() => {
                            refreshData();
                            toast.success('Photo updated successfully!');
                        }}
                    />
                )
            }
        </div >
    );
};
