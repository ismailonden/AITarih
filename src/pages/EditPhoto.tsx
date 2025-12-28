import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { supabase } from '../services/supabase';
import { useAuth } from '../context/AuthContext';
import { TopBar } from '../components/TopBar';

export const EditPhoto: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const { currentUser } = useAuth();
    const navigate = useNavigate();

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [photo, setPhoto] = useState<any>(null);
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [year, setYear] = useState('');
    const [tags, setTags] = useState('');

    useEffect(() => {
        fetchPhoto();
    }, [id]);

    const fetchPhoto = async () => {
        if (!id) return;

        try {
            const { data, error } = await supabase
                .from('photos')
                .select('*')
                .eq('id', id)
                .single();

            if (error) throw error;

            if (data) {
                // Check if user can edit
                const isOwner = currentUser?.id === data.uploader_id;
                const isAdmin = currentUser?.role === 'admin';

                if (!isOwner && !isAdmin) {
                    alert('Bu fotoğrafı düzenleme yetkiniz yok!');
                    navigate(`/photo/${id}`);
                    return;
                }

                setPhoto(data);
                setTitle(data.title);
                setDescription(data.description);
                setYear(data.year.toString());
                setTags((data.tags || []).join(', '));
            }
        } catch (err) {
            console.error('Error fetching photo:', err);
            alert('Fotoğraf yüklenemedi!');
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);

        try {
            const tagsArray = tags.split(',').map(t => t.trim()).filter(Boolean);

            const { error } = await supabase
                .from('photos')
                .update({
                    title,
                    description,
                    year: parseInt(year),
                    tags: tagsArray
                })
                .eq('id', id);

            if (error) throw error;

            alert('Fotoğraf güncellendi!');
            navigate(`/photo/${id}`);
        } catch (err: any) {
            console.error('Error updating photo:', err);
            alert('Güncelleme hatası: ' + err.message);
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center">
                <div className="w-8 h-8 border-4 border-amber-500 border-t-transparent rounded-full animate-spin"></div>
            </div>
        );
    }

    if (!photo) {
        return (
            <div className="flex h-screen items-center justify-center">
                <p className="text-slate-600">Fotoğraf bulunamadı.</p>
            </div>
        );
    }

    return (
        <div className="min-h-screen" style={{
            background: 'linear-gradient(135deg, #d4c4a8 0%, #c4b393 50%, #b8a67d 100%)',
        }}>
            <TopBar />

            <div className="pt-20 px-4 pb-8 max-w-3xl mx-auto">
                <Link
                    to={`/photo/${id}`}
                    className="inline-flex items-center gap-2 bg-[#3d3529] text-[#d4c4a8] px-4 py-2 rounded shadow-lg hover:bg-[#2a251c] transition-all text-sm mb-6"
                    style={{ fontFamily: "'Special Elite', cursive" }}
                >
                    <ArrowLeft size={16} /> GERİ DÖN
                </Link>

                <div className="bg-white rounded-2xl shadow-2xl p-8">
                    <h1 className="text-3xl font-bold mb-6 text-[#3d3529]" style={{ fontFamily: "'Special Elite', cursive" }}>
                        FOTOĞRAFI DÜZENLE
                    </h1>

                    <form onSubmit={handleSave} className="space-y-6">
                        <div>
                            <label className="block text-sm font-bold mb-2 text-[#3d3529]">Başlık</label>
                            <input
                                type="text"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                className="w-full p-3 border-2 border-[#8b7355] rounded focus:border-[#6d5a44] outline-none"
                                required
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-bold mb-2 text-[#3d3529]">Açıklama</label>
                            <textarea
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                className="w-full p-3 border-2 border-[#8b7355] rounded focus:border-[#6d5a44] outline-none resize-none"
                                rows={5}
                                required
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-bold mb-2 text-[#3d3529]">Yıl</label>
                            <input
                                type="number"
                                value={year}
                                onChange={(e) => setYear(e.target.value)}
                                className="w-full p-3 border-2 border-[#8b7355] rounded focus:border-[#6d5a44] outline-none"
                                min="1800"
                                max={new Date().getFullYear()}
                                required
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-bold mb-2 text-[#3d3529]">Etiketler (virgülle ayırın)</label>
                            <input
                                type="text"
                                value={tags}
                                onChange={(e) => setTags(e.target.value)}
                                className="w-full p-3 border-2 border-[#8b7355] rounded focus:border-[#6d5a44] outline-none"
                                placeholder="örnek: caddeler, tarihi binalar"
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={saving}
                            className="w-full bg-[#3d3529] text-white py-3 rounded font-bold hover:bg-[#2a251c] disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
                            style={{ fontFamily: "'Special Elite', cursive" }}
                        >
                            <Save size={18} />
                            {saving ? 'KAYDEDİLİYOR...' : 'KAYDET'}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
};
