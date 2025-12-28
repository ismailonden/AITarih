import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Edit2, Save, X } from 'lucide-react';
import { supabase } from '../services/supabase';
import { useAuth } from '../context/AuthContext';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';

export const About: React.FC = () => {
    const { currentUser } = useAuth();
    const [content, setContent] = useState('<h2>AI Tarih Hakkında</h2><p>Bu platform, tarihi fotoğrafları harita üzerinde keşfetmenizi sağlar.</p>');
    const [isEditing, setIsEditing] = useState(false);
    const [editContent, setEditContent] = useState('');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const isAdmin = currentUser?.role === 'admin';

    useEffect(() => {
        const fetchContent = async () => {
            try {
                const { data } = await supabase
                    .from('settings')
                    .select('value')
                    .eq('key', 'about_page_content')
                    .single();

                if (data?.value) {
                    setContent(data.value);
                }
            } catch (err) {
                console.log('About content not found, using default');
            }
            setLoading(false);
        };

        fetchContent();
    }, []);

    const handleEdit = () => {
        setEditContent(content);
        setIsEditing(true);
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            // Upsert the about page content
            const { error } = await supabase
                .from('settings')
                .upsert({
                    key: 'about_page_content',
                    value: editContent,
                    updated_at: new Date().toISOString()
                }, {
                    onConflict: 'key'
                });

            if (error) {
                console.error('Save error:', error);
                alert('Kaydetme başarısız: ' + error.message);
            } else {
                setContent(editContent);
                setIsEditing(false);
                alert('Kaydedildi!');
            }
        } catch (err) {
            console.error('Save error:', err);
        }
        setSaving(false);
    };

    const handleCancel = () => {
        setIsEditing(false);
        setEditContent('');
    };

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center">
                <div className="w-8 h-8 border-4 border-amber-500 border-t-transparent rounded-full animate-spin"></div>
            </div>
        );
    }

    return (
        <div
            className="min-h-screen"
            style={{
                background: 'linear-gradient(135deg, #f5f0e1 0%, #e8dcc8 50%, #d4c4a8 100%)',
                fontFamily: "'Josefin Sans', sans-serif"
            }}
        >
            {/* Header */}
            <header
                className="sticky top-0 z-50 px-6 py-4 border-b"
                style={{
                    background: 'linear-gradient(to right, rgba(245,240,225,0.95), rgba(232,220,200,0.95))',
                    borderColor: 'var(--retro-tan)'
                }}
            >
                <div className="max-w-4xl mx-auto flex items-center justify-between">
                    <Link
                        to="/"
                        className="flex items-center gap-2 text-[var(--retro-brown)] hover:text-[var(--retro-dark-brown)] transition-colors"
                    >
                        <ArrowLeft size={20} />
                        <span className="font-semibold">Ana Sayfa</span>
                    </Link>

                    {isAdmin && !isEditing && (
                        <button
                            onClick={handleEdit}
                            className="flex items-center gap-2 px-4 py-2 bg-amber-500 text-white rounded-lg hover:bg-amber-600 transition-colors font-semibold text-sm"
                        >
                            <Edit2 size={16} />
                            Düzenle
                        </button>
                    )}

                    {isEditing && (
                        <div className="flex items-center gap-2">
                            <button
                                onClick={handleCancel}
                                className="flex items-center gap-2 px-4 py-2 bg-slate-500 text-white rounded-lg hover:bg-slate-600 transition-colors font-semibold text-sm"
                            >
                                <X size={16} />
                                İptal
                            </button>
                            <button
                                onClick={handleSave}
                                disabled={saving}
                                className="flex items-center gap-2 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors font-semibold text-sm disabled:opacity-50"
                            >
                                <Save size={16} />
                                {saving ? 'Kaydediliyor...' : 'Kaydet'}
                            </button>
                        </div>
                    )}
                </div>
            </header>

            {/* Content */}
            <main className="max-w-4xl mx-auto px-6 py-12">
                <div
                    className="bg-white rounded-2xl shadow-xl p-8 md:p-12"
                    style={{
                        boxShadow: '0 10px 40px rgba(139, 115, 85, 0.15)'
                    }}
                >
                    {isEditing ? (
                        <div className="min-h-[400px]">
                            <ReactQuill
                                theme="snow"
                                value={editContent}
                                onChange={setEditContent}
                                className="bg-white rounded-lg"
                                style={{ minHeight: '350px' }}
                                modules={{
                                    toolbar: [
                                        [{ 'header': [1, 2, 3, false] }],
                                        ['bold', 'italic', 'underline', 'strike'],
                                        [{ 'color': [] }, { 'background': [] }],
                                        [{ 'list': 'ordered' }, { 'list': 'bullet' }],
                                        [{ 'align': [] }],
                                        ['link', 'image'],
                                        ['blockquote', 'code-block'],
                                        ['clean']
                                    ],
                                }}
                            />
                        </div>
                    ) : (
                        <div
                            className="prose prose-lg max-w-none"
                            style={{
                                fontFamily: "'IM Fell English', serif"
                            }}
                            dangerouslySetInnerHTML={{ __html: content }}
                        />
                    )}
                </div>
            </main>

            {/* Footer */}
            <footer className="py-8 text-center text-[var(--retro-brown)] text-sm">
                <p>© 2024 AI Tarih - Bir tıkla geçmiş!</p>
            </footer>
        </div>
    );
};
