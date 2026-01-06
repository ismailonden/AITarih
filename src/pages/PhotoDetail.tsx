import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, User as UserIcon, Share2, Eye, Edit, Heart, MessageCircle, Send } from 'lucide-react';
import { supabase } from '../services/supabase';
import { HistoryPhoto, User } from '../../types';
import { useAuth } from '../context/AuthContext';
import { Helmet } from 'react-helmet';
import { BeforeAfterSlider } from '../components/BeforeAfterSlider';
import { TopBar } from '../components/TopBar';

export const PhotoDetail: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const { currentUser } = useAuth();
    const [photo, setPhoto] = useState<HistoryPhoto | null>(null);
    const [loading, setLoading] = useState(true);
    const [comments, setComments] = useState<any[]>([]);
    const [newComment, setNewComment] = useState('');
    const [isLiked, setIsLiked] = useState(false);
    const [likeCount, setLikeCount] = useState(0);
    const [commentLoading, setCommentLoading] = useState(false);
    const [isZoomed, setIsZoomed] = useState(false); // For photo zoom modal

    useEffect(() => {
        const fetchPhoto = async () => {
            try {
                if (!id || !import.meta.env.VITE_SUPABASE_URL) {
                    setLoading(false);
                    return;
                }

                // Fetch Photo only
                const { data, error } = await supabase
                    .from('photos')
                    .select('*')
                    .eq('id', id)
                    .single();

                if (error) {
                    console.error('Error fetching photo:', error);
                    setLoading(false);
                    return;
                }

                if (data) {
                    // Increment views using RPC function (bypasses RLS)
                    await supabase.rpc('increment_views', { photo_id: id });

                    setPhoto({
                        id: data.id,
                        title: data.title,
                        description: data.description,
                        article: data.article || data.description,
                        imageUrl: data.image_url,
                        year: data.year,
                        lat: data.lat,
                        lng: data.lng,
                        tags: data.tags || [],
                        uploaderId: data.uploader_id,
                        date: data.created_at,
                        views: (data.views || 0) + 1,
                        status: data.status,
                        comments: [],
                        comparisonImageUrl: data.comparison_image_url
                    } as any);

                    // Fetch comments
                    fetchComments();
                    // Fetch likes
                    fetchLikes();
                }
            } catch (err) {
                console.error('Unexpected error in PhotoDetail:', err);
            } finally {
                setLoading(false);
            }
        };

        fetchPhoto();
    }, [id]);

    const fetchComments = async () => {
        if (!id) return;
        try {
            const { data, error } = await supabase
                .from('comments')
                .select(`
                    *,
                    profiles:user_id (
                        full_name,
                        username,
                        avatar_url
                    )
                `)
                .eq('photo_id', id)
                .order('created_at', { ascending: false });

            if (!error && data) {
                setComments(data);
            }
        } catch (err) {
            console.error('Error fetching comments:', err);
        }
    };

    const fetchLikes = async () => {
        if (!id) return;
        try {
            // Get total like count
            const { count } = await supabase
                .from('likes')
                .select('*', { count: 'exact', head: true })
                .eq('photo_id', id);

            setLikeCount(count || 0);

            // Check if current user liked
            if (currentUser) {
                const { data } = await supabase
                    .from('likes')
                    .select('id')
                    .eq('photo_id', id)
                    .eq('user_id', currentUser.id)
                    .single();

                setIsLiked(!!data);
            }
        } catch (err) {
            console.error('Error fetching likes:', err);
        }
    };

    const handleLike = async () => {
        if (!currentUser || !id) {
            alert('Beğenmek için giriş yapmalısınız!');
            return;
        }

        try {
            if (isLiked) {
                // Unlike
                const { error } = await supabase
                    .from('likes')
                    .delete()
                    .eq('photo_id', id)
                    .eq('user_id', currentUser.id);

                if (error) {
                    console.error('Unlike error:', error);
                    alert('Beğeni kaldırılamadı: ' + error.message);
                } else {
                    setIsLiked(false);
                    setLikeCount(prev => prev - 1);
                }
            } else {
                // Like
                const { error } = await supabase
                    .from('likes')
                    .insert({
                        photo_id: id,
                        user_id: currentUser.id
                    });

                if (error) {
                    console.error('Like error:', error);
                    alert('Beğeni eklenemedi: ' + error.message);
                } else {
                    setIsLiked(true);
                    setLikeCount(prev => prev + 1);
                }
            }
        } catch (err: any) {
            console.error('Error toggling like:', err);
            alert('Bir hata oluştu: ' + err.message);
        }
    };

    const handleCommentSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!currentUser || !id || !newComment.trim()) {
            if (!currentUser) alert('Yorum yazmak için giriş yapmalısınız!');
            return;
        }

        setCommentLoading(true);
        try {
            const { data, error } = await supabase
                .from('comments')
                .insert({
                    photo_id: id,
                    user_id: currentUser.id,
                    content: newComment.trim()
                })
                .select()
                .single();

            if (error) {
                console.error('Comment insert error:', error);
                alert('Yorum gönderilemedi: ' + error.message);
            } else if (data) {
                // Manually add profile info from currentUser
                const commentWithProfile = {
                    ...data,
                    profiles: {
                        full_name: currentUser.name,
                        username: currentUser.name,
                        avatar_url: currentUser.avatar
                    }
                };
                setComments(prev => [commentWithProfile, ...prev]);
                setNewComment('');
            }
        } catch (err: any) {
            console.error('Error posting comment:', err);
            alert('Yorum gönderilemedi: ' + err.message);
        } finally {
            setCommentLoading(false);
        }
    };

    const isOwner = currentUser?.id === photo?.uploaderId;
    const isAdmin = currentUser?.role === 'admin';
    const canEdit = isOwner || isAdmin;

    const shareUrl = window.location.href;

    if (loading) return <div className="flex h-screen items-center justify-center"><div className="w-8 h-8 border-4 border-amber-500 border-t-transparent rounded-full animate-spin"></div></div>;
    if (!photo) return <div className="flex h-screen items-center justify-center font-bold text-slate-400">Photo not found.</div>;

    const hasComparison = !!(photo as any).comparisonImageUrl;

    return (
        <div className="min-h-screen overflow-y-auto" style={{
            background: 'linear-gradient(135deg, #d4c4a8 0%, #c4b393 50%, #b8a67d 100%)',
            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 400 400' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E"), linear-gradient(135deg, #d4c4a8 0%, #c4b393 50%, #b8a67d 100%)`,
            backgroundBlendMode: 'soft-light'
        }}>
            <Helmet>
                <title>{photo.title} - AI Tarih</title>
                <meta name="description" content={photo.description} />
                <meta property="og:image" content={photo.imageUrl} />
                <link href="https://fonts.googleapis.com/css2?family=Special+Elite&family=IM+Fell+English:ital@0;1&display=swap" rel="stylesheet" />
            </Helmet>

            {/* Top Bar with Login/Profile/Notifications */}
            <TopBar />

            {/* Back Navigation - Below TopBar - Mobile Responsive */}
            <nav className="pt-14 px-2 sm:px-4 pb-2 flex items-center justify-between" style={{ fontFamily: "'Special Elite', cursive" }}>
                <Link
                    to="/"
                    className="flex items-center gap-1 sm:gap-2 bg-[#3d3529] text-[#d4c4a8] px-2 sm:px-4 py-2 rounded shadow-lg hover:bg-[#2a251c] transition-all text-xs sm:text-sm tracking-wider"
                    style={{ boxShadow: '3px 3px 0 rgba(0,0,0,0.3)' }}
                >
                    <ArrowLeft size={14} className="sm:w-4 sm:h-4" /> <span className="hidden sm:inline">BACK TO MAP</span><span className="inline sm:hidden">BACK</span>
                </Link>
                <div className="flex items-center gap-2 sm:gap-3">
                    {canEdit && (
                        <Link
                            to={`/edit/${id}`}
                            className="flex items-center gap-1 bg-[#8b7355] text-white px-2 sm:px-3 py-2 rounded text-xs hover:bg-[#6d5a44] transition-colors"
                        >
                            <Edit size={12} className="sm:w-3.5 sm:h-3.5" /> <span className="hidden sm:inline">EDIT</span>
                        </Link>
                    )}
                    <button
                        className="p-2 bg-[#5c4f3d] text-[#d4c4a8] rounded hover:bg-[#4a3f32]"
                        onClick={() => window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(photo.title)}&url=${encodeURIComponent(shareUrl)}`, '_blank')}
                    >
                        <Share2 size={16} className="sm:w-[18px] sm:h-[18px]" />
                    </button>
                </div>
            </nav>

            {/* Main Content - Scrapbook Page - Mobile Responsive */}
            <main className="max-w-6xl mx-auto px-2 sm:px-4 py-4 sm:py-8">
                <div
                    className="relative p-4 sm:p-8 md:p-12 rounded-lg"
                    style={{
                        background: 'linear-gradient(145deg, #f5f0e1 0%, #e8dcc8 50%, #d9cbb4 100%)',
                        boxShadow: '0 20px 60px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.5)',
                        border: '1px solid #c4b393'
                    }}
                >
                    {/* Paper texture overlay */}
                    <div className="absolute inset-0 rounded-lg opacity-30 pointer-events-none" style={{
                        backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`
                    }} />

                    {/* Title - Newspaper Headline Style - Mobile Responsive */}
                    <header className="mb-4 sm:mb-8 relative z-10">
                        <h1
                            className="text-xl sm:text-3xl md:text-5xl font-black uppercase mb-2 sm:mb-4 leading-tight break-words"
                            style={{
                                fontFamily: "'Special Elite', cursive",
                                color: '#2d2519',
                                textShadow: '1px 1px 0 rgba(255,255,255,0.3)'
                            }}
                        >
                            <span className="hidden sm:inline">TARİHİ ARKAPLAN:<br /></span>{photo.title}
                        </h1>
                    </header>

                    {/* Content Grid - Photo Left, Text Right - Mobile Responsive */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-8 relative z-10">

                        {/* Left Column - Description */}
                        <div>
                            <p
                                className="text-sm md:text-base leading-relaxed mb-6"
                                style={{
                                    fontFamily: "'IM Fell English', serif",
                                    color: '#3d3529',
                                    columnCount: 1,
                                    textAlign: 'justify'
                                }}
                            >
                                {photo.description}
                            </p>

                            {photo.article && (
                                <div
                                    className="text-sm leading-relaxed"
                                    style={{
                                        fontFamily: "'IM Fell English', serif",
                                        color: '#4a4035'
                                    }}
                                    dangerouslySetInnerHTML={{ __html: photo.article }}
                                />
                            )}
                        </div>

                        {/* Right Column - Polaroid Photo */}
                        <div className="flex flex-col items-center">
                            {/* Polaroid Frame */}
                            <div
                                className="relative bg-white p-3 pb-12 shadow-2xl"
                                style={{
                                    transform: 'rotate(2deg)',
                                    boxShadow: '0 10px 40px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.1)'
                                }}
                            >
                                {/* Tape decoration */}
                                <div
                                    className="absolute -top-3 left-1/2 transform -translate-x-1/2 w-16 h-6 opacity-70"
                                    style={{
                                        background: 'linear-gradient(90deg, transparent, #d4bc8a 10%, #e8d9b8 50%, #d4bc8a 90%, transparent)',
                                        clipPath: 'polygon(5% 0%, 95% 0%, 100% 100%, 0% 100%)'
                                    }}
                                />

                                {hasComparison ? (
                                    <BeforeAfterSlider
                                        beforeImage={photo.imageUrl}
                                        afterImage={(photo as any).comparisonImageUrl}
                                        beforeLabel={photo.year.toString()}
                                        afterLabel="BUGÜN"
                                    />
                                ) : (
                                    <img
                                        src={photo.imageUrl}
                                        alt={photo.title}
                                        className="w-full max-w-md object-cover cursor-zoom-in"
                                        style={{ filter: 'sepia(10%) contrast(105%)' }}
                                        onClick={() => setIsZoomed(true)}
                                    />
                                )}

                                {/* Year Badge */}
                                <div
                                    className="absolute -bottom-4 left-1/2 transform -translate-x-1/2 bg-[#3d3529] text-[#f5f0e1] px-6 py-2 text-2xl font-black"
                                    style={{
                                        fontFamily: "'Special Elite', cursive",
                                        boxShadow: '2px 2px 0 rgba(0,0,0,0.2)'
                                    }}
                                >
                                    {photo.year}
                                </div>
                            </div>

                            {/* Photo Info */}
                            <div
                                className="mt-8 text-center"
                                style={{ fontFamily: "'Special Elite', cursive" }}
                            >
                                <p className="text-2xl font-bold text-[#3d3529] uppercase">{photo.title.split(' ').slice(0, 2).join(' ')}</p>
                                <p className="text-sm text-[#6d5a44] mt-1">Uploader: {photo.uploaderId.slice(0, 8)}  •  Views: {photo.views}</p>
                            </div>
                        </div>
                    </div>

                    {/* Engagement Bar - Vintage Style - Mobile Responsive */}
                    <div
                        className="mt-4 sm:mt-8 p-3 sm:p-4 rounded flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-0 relative z-10"
                        style={{
                            background: 'linear-gradient(to right, #4a3f32, #5c4f3d, #4a3f32)',
                            fontFamily: "'Special Elite', cursive"
                        }}
                    >
                        <div className="flex flex-wrap gap-3 sm:gap-6 text-[#d4c4a8] text-sm sm:text-base">
                            <span className="flex items-center gap-1 sm:gap-2">
                                <Eye size={16} className="sm:w-[18px] sm:h-[18px]" /> <span className="hidden sm:inline">Views:</span> {photo.views}
                            </span>
                            <span className="flex items-center gap-1 sm:gap-2">
                                <MessageCircle size={16} className="sm:w-[18px] sm:h-[18px]" /> <span className="hidden sm:inline">Yorumlar:</span> {comments.length}
                            </span>
                        </div>
                        <button
                            onClick={handleLike}
                            className={`flex items-center gap-2 px-3 sm:px-4 py-2 rounded transition-all min-h-[44px] ${isLiked
                                ? 'bg-red-600 text-white'
                                : 'bg-[#8b7355] text-[#f5f0e1] hover:bg-red-600'
                                }`}
                        >
                            <Heart size={16} className="sm:w-[18px] sm:h-[18px]" fill={isLiked ? 'currentColor' : 'none'} />
                            {likeCount}
                        </button>
                    </div>

                    {/* Tags */}
                    <div className="mt-6 flex flex-wrap gap-2 relative z-10">
                        {photo.tags.map(tag => (
                            <Link
                                key={tag}
                                to={`/?tag=${encodeURIComponent(tag)}`}
                                className="bg-[#8b7355] text-[#f5f0e1] px-3 py-1 rounded text-xs hover:bg-[#6d5a44] transition-colors cursor-pointer"
                                style={{ fontFamily: "'Special Elite', cursive" }}
                            >
                                #{tag}
                            </Link>
                        ))}
                    </div>

                    {/* Comments Section */}
                    <div className="mt-8 relative z-10">
                        <h3
                            className="text-2xl font-bold mb-4 text-[#3d3529] flex items-center gap-2"
                            style={{ fontFamily: "'Special Elite', cursive" }}
                        >
                            <MessageCircle size={24} />
                            YORUMLAR ({comments.length})
                        </h3>

                        {/* Comment Form - Mobile Responsive */}
                        {currentUser ? (
                            <form onSubmit={handleCommentSubmit} className="mb-6">
                                <div className="flex flex-col sm:flex-row gap-3">
                                    <textarea
                                        value={newComment}
                                        onChange={(e) => setNewComment(e.target.value)}
                                        placeholder="Yorumunuzu yazın..."
                                        className="flex-1 p-2 sm:p-3 rounded border-2 border-[#8b7355] focus:border-[#6d5a44] outline-none resize-none text-sm sm:text-base"
                                        rows={3}
                                        style={{
                                            fontFamily: "'IM Fell English', serif",
                                            background: '#f5f0e1'
                                        }}
                                    />
                                    <button
                                        type="submit"
                                        disabled={commentLoading || !newComment.trim()}
                                        className="px-4 sm:px-6 py-3 sm:py-2 bg-[#3d3529] text-[#f5f0e1] rounded hover:bg-[#2a251c] disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 h-fit min-h-[44px] sm:min-h-0 text-sm sm:text-base"
                                        style={{ fontFamily: "'Special Elite', cursive" }}
                                    >
                                        <Send size={16} className="sm:w-[18px] sm:h-[18px]" />
                                        {commentLoading ? 'Gönderiliyor...' : 'GÖNDER'}
                                    </button>
                                </div>
                            </form>
                        ) : (
                            <div className="mb-6 p-4 bg-[#f5f0e1] rounded border-2 border-[#8b7355] text-center">
                                <p style={{ fontFamily: "'IM Fell English', serif" }}>
                                    Yorum yapmak için <Link to="/" className="text-[#8b7355] underline font-bold">giriş yapın</Link>
                                </p>
                            </div>
                        )}

                        {/* Comments List */}
                        <div className="space-y-4">
                            {comments.length === 0 ? (
                                <div className="text-center py-8 text-[#6d5a44]" style={{ fontFamily: "'IM Fell English', serif" }}>
                                    Henüz yorum yapılmamış. İlk yorumu siz yapın!
                                </div>
                            ) : (
                                comments.map((comment) => (
                                    <div
                                        key={comment.id}
                                        className="p-4 rounded border-2 border-[#d4c4a8] bg-[#f5f0e1]"
                                        style={{ boxShadow: '2px 2px 0 rgba(0,0,0,0.1)' }}
                                    >
                                        <div className="flex items-start gap-3">
                                            <img
                                                src={comment.profiles?.avatar_url || '/images/avatar-placeholder.png'}
                                                alt={comment.profiles?.full_name || 'User'}
                                                className="w-10 h-10 rounded-full border-2 border-[#8b7355]"
                                            />
                                            <div className="flex-1">
                                                <div className="flex items-center gap-2 mb-1">
                                                    <span
                                                        className="font-bold text-[#3d3529]"
                                                        style={{ fontFamily: "'Special Elite', cursive" }}
                                                    >
                                                        {comment.profiles?.full_name || comment.profiles?.username || 'Anonim'}
                                                    </span>
                                                    <span className="text-xs text-[#6d5a44]">
                                                        {new Date(comment.created_at).toLocaleDateString('tr-TR', {
                                                            year: 'numeric',
                                                            month: 'long',
                                                            day: 'numeric',
                                                            hour: '2-digit',
                                                            minute: '2-digit'
                                                        })}
                                                    </span>
                                                </div>
                                                <p
                                                    className="text-[#4a4035] leading-relaxed"
                                                    style={{ fontFamily: "'IM Fell English', serif" }}
                                                >
                                                    {comment.content}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            </main>

            {/* Photo Zoom Modal */}
            {isZoomed && (
                <div
                    className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/90 p-4"
                    onClick={() => setIsZoomed(false)}
                >
                    <button
                        onClick={() => setIsZoomed(false)}
                        className="absolute top-4 right-4 bg-white/20 hover:bg-white/30 text-white rounded-full p-3 backdrop-blur-sm transition-all"
                        style={{ zIndex: 10000 }}
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="18" y1="6" x2="6" y2="18"></line>
                            <line x1="6" y1="6" x2="18" y2="18"></line>
                        </svg>
                    </button>
                    <img
                        src={photo.imageUrl}
                        alt={photo.title}
                        className="max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl cursor-zoom-out"
                        onClick={(e) => {
                            e.stopPropagation();
                            setIsZoomed(false);
                        }}
                        style={{ filter: 'sepia(5%) contrast(105%)' }}
                    />
                </div>
            )}
        </div>
    );
};
