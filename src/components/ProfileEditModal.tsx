import React, { useState } from 'react';
import { X, Loader2, User, FileText } from 'lucide-react';
import { ImageUpload } from './ImageUpload';
import { supabase } from '../services/supabase';

interface ProfileEditModalProps {
    isOpen: boolean;
    onClose: () => void;
    currentUser: {
        id: string;
        name: string;
        bio?: string;
        avatar?: string;
    };
    onSave: () => void;
}

export const ProfileEditModal: React.FC<ProfileEditModalProps> = ({
    isOpen,
    onClose,
    currentUser,
    onSave
}) => {
    const [name, setName] = useState(currentUser.name);
    const [bio, setBio] = useState(currentUser.bio || '');
    const [avatar, setAvatar] = useState(currentUser.avatar || '');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSave = async () => {
        setLoading(true);
        setError(null);

        try {
            const { error: updateError } = await supabase
                .from('profiles')
                .update({
                    full_name: name,
                    bio: bio,
                    avatar_url: avatar
                })
                .eq('id', currentUser.id);

            if (updateError) throw updateError;

            onSave();
            onClose();
        } catch (err: any) {
            console.error('Error updating profile:', err);
            setError(err.message || 'Profile güncellenemedi');
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden">
                {/* Header */}
                <div className="bg-gradient-to-r from-amber-500 to-orange-500 p-6 text-white flex justify-between items-center">
                    <h2 className="text-2xl font-black uppercase tracking-wide">Profili Düzenle</h2>
                    <button
                        onClick={onClose}
                        className="p-2 hover:bg-white/20 rounded-full transition-colors"
                    >
                        <X size={24} />
                    </button>
                </div>

                {/* Content */}
                <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
                    {error && (
                        <div className="bg-red-100 border border-red-300 text-red-700 px-4 py-3 rounded-lg">
                            {error}
                        </div>
                    )}

                    {/* Avatar Upload */}
                    <div>
                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2 mb-2 block">
                            Profil Fotoğrafı
                        </label>
                        <ImageUpload
                            value={avatar}
                            onChange={setAvatar}
                            label=""
                        />
                    </div>

                    {/* Name */}
                    <div>
                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2 mb-2 block flex items-center gap-2">
                            <User size={14} /> İsim
                        </label>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 focus:border-amber-500 outline-none transition-colors font-bold text-slate-800"
                            placeholder="Adınız Soyadınız"
                        />
                    </div>

                    {/* Bio */}
                    <div>
                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2 mb-2 block flex items-center gap-2">
                            <FileText size={14} /> Kimim Ben?
                        </label>
                        <textarea
                            value={bio}
                            onChange={(e) => setBio(e.target.value)}
                            rows={4}
                            className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 focus:border-amber-500 outline-none transition-colors font-medium text-slate-700"
                            placeholder="Kendinizi tanıtın..."
                        />
                        <p className="text-xs text-slate-400 mt-1 ml-2">
                            {bio.length}/500 karakter
                        </p>
                    </div>
                </div>

                {/* Footer */}
                <div className="bg-slate-50 px-6 py-4 flex justify-end gap-3 border-t border-slate-200">
                    <button
                        onClick={onClose}
                        className="px-6 py-3 rounded-xl font-bold text-slate-600 hover:bg-slate-200 transition-colors"
                        disabled={loading}
                    >
                        İptal
                    </button>
                    <button
                        onClick={handleSave}
                        disabled={loading}
                        className="px-6 py-3 rounded-xl font-bold bg-amber-500 text-white hover:bg-amber-600 transition-colors flex items-center gap-2 disabled:opacity-50"
                    >
                        {loading && <Loader2 size={18} className="animate-spin" />}
                        {loading ? 'Kaydediliyor...' : 'Kaydet'}
                    </button>
                </div>
            </div>
        </div>
    );
};
