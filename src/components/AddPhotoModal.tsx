import React, { useState } from 'react';
import { X, Loader2, MapPin, AlertCircle, FileText, Sparkles, Palette } from 'lucide-react';
import { HistoryPhoto, User, Language } from '../../types';
import { MultiImageUpload } from './MultiImageUpload';
import { supabase } from '../../src/services/supabase';
import { analyzePhotoWithGemini } from '../services/gemini';
import { colorizePhoto, canColorizeToday } from '../services/deepai';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';

interface AddPhotoModalProps {
    isOpen: boolean;
    onClose: () => void;
    lang: Language;
    currentUser: User;
    lat: number;
    lng: number;
    onPhotoAdded: (photo: HistoryPhoto) => void;
}

// Era options
const ERAS = [
    { label: '1900 Öncesi', value: 1899 },
    { label: '1900-1920', value: 1910 },
    { label: '1921-1940', value: 1930 },
    { label: '1941-1960', value: 1950 },
    { label: '1961-1980', value: 1970 },
    { label: '1981-2000', value: 1990 },
    { label: '2001-2025', value: 2012 },
];

export const AddPhotoModal: React.FC<AddPhotoModalProps> = ({
    isOpen, onClose, lang, currentUser, lat, lng, onPhotoAdded
}) => {
    const [imageUrls, setImageUrls] = useState<string[]>([]);
    const [data, setData] = useState({ title: '', description: '', tags: '' });
    const [yearMode, setYearMode] = useState<'era' | 'exact'>('era');
    const [selectedEra, setSelectedEra] = useState(1910);
    const [exactYear, setExactYear] = useState(1920);
    const [articleContent, setArticleContent] = useState('');
    const [hasArticle, setHasArticle] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [aiAnalyzing, setAiAnalyzing] = useState(false);
    const [aiColorizing, setAiColorizing] = useState(false);

    const t = (tr: string, en: string) => lang === Language.TR ? tr : en;

    const getFinalYear = () => yearMode === 'exact' ? exactYear : selectedEra;

    // AI Analysis with Gemini (Only for the first image)
    const handleAIAnalysis = async () => {
        if (imageUrls.length === 0) {
            alert('Önce bir fotoğraf yükleyin!');
            return;
        }

        const targetImage = imageUrls[0];

        setAiAnalyzing(true);
        try {
            const analysis = await analyzePhotoWithGemini(targetImage);

            if (analysis) {
                setData({
                    ...data,
                    title: analysis.title || data.title,
                    description: analysis.description || data.description,
                    tags: analysis.tags.join(', ') || data.tags
                });

                if (analysis.estimatedYear) {
                    setExactYear(analysis.estimatedYear);
                    setYearMode('exact');
                }

                alert('✨ AI analizi tamamlandı! (İlk fotoğrafa göre)');
            } else {
                alert('AI analizi yapılamadı. Lütfen API anahtarınızı kontrol edin.');
            }
        } catch (err) {
            console.error('AI analysis error:', err);
            alert('AI analizi sırasında hata oluştu.');
        } finally {
            setAiAnalyzing(false);
        }
    };

    // AI Colorization with DeepAI (Only for the first image)
    const handleColorize = async () => {
        if (imageUrls.length === 0) {
            alert('Önce bir fotoğraf yükleyin!');
            return;
        }

        const { allowed, remaining } = canColorizeToday();
        if (!allowed) {
            alert(`⏰ Günlük renklendirme kotanız doldu!\n\nYarın tekrar deneyebilirsiniz.\n(Günlük limit: 5)`);
            return;
        }

        if (!confirm(`🎨 İlk fotoğrafı renklendirmek istiyor musunuz?\n\nKalan hakkınız: ${remaining}/5`)) {
            return;
        }

        setAiColorizing(true);
        try {
            const colorized = await colorizePhoto(imageUrls[0]);

            if (colorized) {
                // Update the first image in the array
                const newUrls = [...imageUrls];
                newUrls[0] = colorized;
                setImageUrls(newUrls);

                const { remaining: newRemaining } = canColorizeToday();
                alert(`✅ Fotoğraf renklendirildi!\n\nKalan hakkınız: ${newRemaining}/5`);
            }
        } catch (err) {
            console.error('Colorization error:', err);
        } finally {
            setAiColorizing(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (currentUser.status === 'pending' && currentUser.role !== 'admin') {
            setError(t("Üyeliğiniz onaylanmadı.", "Membership pending."));
            return;
        }
        if (imageUrls.length === 0) {
            setError(t("En az bir resim gerekli.", "At least one image required."));
            return;
        }
        if (!data.title.trim()) {
            setError(t("Başlık gerekli.", "Title required."));
            return;
        }

        setLoading(true);

        const tagsArray = data.tags.split(',').map(t => t.trim()).filter(t => t);
        const dbDate = new Date().toISOString();
        const initialStatus = currentUser.role === 'admin' ? 'approved' : 'pending';
        const finalArticle = hasArticle ? articleContent : data.description;
        const finalYear = getFinalYear();

        try {
            // Loop through all images and upload/save them
            for (let i = 0; i < imageUrls.length; i++) {
                const imageUrl = imageUrls[i];
                // Add suffix to title if multiple images
                const currentTitle = imageUrls.length > 1 ? `${data.title} (${i + 1}/${imageUrls.length})` : data.title;
                const newId = `p${Date.now()}-${i}`; // Ensure unique ID

                const newPhoto: HistoryPhoto = {
                    id: newId,
                    title: currentTitle,
                    description: data.description,
                    article: finalArticle,
                    imageUrl: imageUrl,
                    year: finalYear,
                    lat,
                    lng,
                    tags: tagsArray,
                    uploaderId: currentUser.id,
                    date: dbDate.split('T')[0],
                    views: 0,
                    status: initialStatus,
                    comments: []
                };

                // Sync to Supabase
                if (import.meta.env.VITE_SUPABASE_URL) {
                    const { error: dbError } = await supabase
                        .from('photos')
                        .insert({
                            title: currentTitle,
                            description: data.description,
                            article: finalArticle,
                            image_url: imageUrl,
                            year: finalYear,
                            lat,
                            lng,
                            tags: tagsArray,
                            uploader_id: currentUser.id,
                            status: initialStatus
                        });

                    if (dbError) {
                        console.error(`❌ DB insert failed for image ${i + 1}:`, dbError.message);
                        throw new Error(`Fotoğraf ${i + 1} kaydedilemedi: ${dbError.message}`);
                    }
                }

                // Add to UI immediately (for the first one or all? Maybe just call onPhotoAdded for each)
                onPhotoAdded(newPhoto);
            }

            console.log("✅ All photos saved successfully");
            alert(`${imageUrls.length} fotoğraf başarıyla eklendi! ` + (initialStatus === 'pending' ? 'Admin onayından sonra görünecektir.' : ''));

            // Close modal and reset
            onClose();
            setImageUrls([]);
            setData({ title: '', description: '', tags: '' });
            setArticleContent('');
            setHasArticle(false);
            setYearMode('era');
            setSelectedEra(1910);
            setExactYear(1920);

            // Redirect or refresh
            window.location.href = `/`;

        } catch (err: any) {
            console.error("❌ Process error:", err);
            setError('Bir hata oluştu: ' + err.message);
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[11000] flex items-center justify-center bg-black/60 backdrop-blur-md p-4 animate-in fade-in">
            <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                <div className="p-5 border-b flex justify-between items-center bg-slate-50">
                    <h2 className="font-black text-lg uppercase tracking-tight flex items-center gap-2">
                        <MapPin className="text-amber-600" /> {t("FOTOĞRAF EKLE", "ADD PHOTO")}
                    </h2>
                    <button onClick={onClose}><X /></button>
                </div>

                <div className="overflow-y-auto p-6 custom-scrollbar">
                    {error && <div className="bg-red-50 text-red-600 p-3 rounded-xl mb-4 text-xs font-bold flex items-center gap-2"><AlertCircle size={14} /> {error}</div>}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <MultiImageUpload
                            label={t("RESİMLER", "IMAGES")}
                            value={imageUrls}
                            onChange={setImageUrls}
                        />

                        {/* AI Features */}
                        {imageUrls.length > 0 && (
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={handleAIAnalysis}
                                    disabled={aiAnalyzing}
                                    className="flex-1 px-4 py-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-lg font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 hover:from-purple-600 hover:to-pink-600 transition-all disabled:opacity-50 shadow-lg"
                                >
                                    {aiAnalyzing ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                                    {aiAnalyzing ? 'Analiz ediliyor...' : 'AI Analiz (İlk Resim)'}
                                </button>
                                <button
                                    type="button"
                                    onClick={handleColorize}
                                    disabled={aiColorizing}
                                    className="flex-1 px-4 py-2 bg-gradient-to-r from-blue-500 to-cyan-500 text-white rounded-lg font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 hover:from-blue-600 hover:to-cyan-600 transition-all disabled:opacity-50 shadow-lg"
                                >
                                    {aiColorizing ? <Loader2 size={14} className="animate-spin" /> : <Palette size={14} />}
                                    {aiColorizing ? 'Renklendir...' : `Renk ❤️ lendir (${canColorizeToday().remaining}/5)`}
                                </button>
                            </div>
                        )}

                        {/* Title */}
                        <div>
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t("BAŞLIK", "TITLE")}</label>
                            <input required className="w-full p-3 bg-slate-50 border rounded-xl" value={data.title} onChange={e => setData({ ...data, title: e.target.value })} />
                            {imageUrls.length > 1 && (
                                <p className="text-[10px] text-slate-400 mt-1 ml-1">* Otomatik olarak "Başlık (1/N)" formatında kaydedilecektir.</p>
                            )}
                        </div>

                        {/* Year Mode Toggle */}
                        <div className="bg-amber-50 p-4 rounded-xl border border-amber-100">
                            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 block">{t("TARİH", "DATE")}</label>

                            <div className="flex gap-2 mb-3">
                                <button
                                    type="button"
                                    onClick={() => setYearMode('era')}
                                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all ${yearMode === 'era' ? 'bg-amber-600 text-white' : 'bg-white text-slate-600 border'}`}
                                >
                                    {t("Dönem Seç", "Select Era")}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setYearMode('exact')}
                                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all ${yearMode === 'exact' ? 'bg-amber-600 text-white' : 'bg-white text-slate-600 border'}`}
                                >
                                    {t("Net Yıl Gir", "Exact Year")}
                                </button>
                            </div>

                            {yearMode === 'era' ? (
                                <select
                                    className="w-full p-3 bg-white border rounded-xl cursor-pointer"
                                    value={selectedEra}
                                    onChange={e => setSelectedEra(parseInt(e.target.value))}
                                >
                                    {ERAS.map(era => (
                                        <option key={era.value} value={era.value}>{era.label}</option>
                                    ))}
                                </select>
                            ) : (
                                <input
                                    type="number"
                                    min={1800}
                                    max={2025}
                                    className="w-full p-3 bg-white border rounded-xl"
                                    value={exactYear}
                                    onChange={e => setExactYear(parseInt(e.target.value) || 1900)}
                                    placeholder="1920"
                                />
                            )}
                        </div>

                        {/* Description */}
                        <div>
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t("KISA AÇIKLAMA", "SHORT DESC")}</label>
                            <textarea required className="w-full p-3 bg-slate-50 border rounded-xl h-20 resize-none" value={data.description} onChange={e => setData({ ...data, description: e.target.value })} />
                        </div>

                        {/* Rich Text Toggle */}
                        <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                            <div className="flex items-center justify-between mb-2">
                                <label className="flex items-center gap-2 text-xs font-black text-slate-600 uppercase tracking-wider cursor-pointer">
                                    <input type="checkbox" checked={hasArticle} onChange={e => setHasArticle(e.target.checked)} className="accent-amber-600 w-4 h-4" />
                                    <FileText size={16} className="text-amber-600" />
                                    {t("MAKALE YAZ (DETAYLI)", "WRITE ARTICLE (DETAILED)")}
                                </label>
                            </div>

                            {hasArticle && (
                                <div className="animate-in slide-in-from-top-2">
                                    <ReactQuill
                                        theme="snow"
                                        value={articleContent}
                                        onChange={setArticleContent}
                                        className="bg-white rounded-xl overflow-hidden border border-slate-200"
                                        modules={{
                                            toolbar: [
                                                [{ 'header': [1, 2, false] }],
                                                ['bold', 'italic', 'underline', 'strike', 'blockquote'],
                                                [{ 'list': 'ordered' }, { 'list': 'bullet' }],
                                                ['link'],
                                                ['clean']
                                            ],
                                        }}
                                    />
                                </div>
                            )}
                        </div>

                        {/* Tags */}
                        <div>
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t("ETİKETLER", "TAGS")}</label>
                            <input className="w-full p-3 bg-slate-50 border rounded-xl" placeholder="history, war, art (comma separated)" value={data.tags} onChange={e => setData({ ...data, tags: e.target.value })} />
                        </div>

                        <button disabled={loading} className="w-full py-4 bg-slate-900 text-white font-black rounded-xl uppercase tracking-widest hover:bg-slate-800 transition-all">
                            {loading ? <Loader2 className="animate-spin mx-auto" /> : t("KAYDET", "SAVE")}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
}
