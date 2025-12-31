import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { MapContainer as LeafletMapContainer, TileLayer as LeafletTileLayer, Marker as LeafletMarker, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import MarkerClusterGroup from 'react-leaflet-cluster';
import { X, Plus, ArrowRight } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';

// Cast to any to fix TypeScript compatibility issues with Leaflet
const MapContainer = LeafletMapContainer as any;
const TileLayer = LeafletTileLayer as any;
const Marker = LeafletMarker as any;

import { MOCK_USERS, MOCK_PHOTOS } from '../../constants';
import { HistoryPhoto, User, Language } from '../../types';
import { supabase } from '../../src/services/supabase';
import { useAuth } from '../context/AuthContext';
import { AuthModal } from '../components/AuthModal';
import { AddPhotoModal } from '../components/AddPhotoModal';
import { RetroHeader } from '../components/RetroHeader';
import { RetroTimeline } from '../components/RetroTimeline';
import { createRetroClusterIcon } from '../components/PolaroidMarker';

// Import retro theme CSS
import '../styles/retro-theme.css';

// Leaflet fix
const DefaultIcon = L.icon({
    iconUrl: '/images/marker-icon.png',
    shadowUrl: '/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;

// Map URLs
const OSM_MAP_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

// Simple Tile Layer with vintage CSS filter
const VintageTileLayer = React.memo(() => {
    return (
        <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url={OSM_MAP_URL}
            maxZoom={19}
            className="vintage-map-tiles"
        />
    );
});

const MapEvents = React.memo(({ onZoomChange, onMapClick }: { onZoomChange: (zoom: number) => void, onMapClick?: (lat: number, lng: number) => void }) => {
    useMapEvents({
        zoomend: (e) => onZoomChange(e.target.getZoom()),
        click: (e) => {
            if (onMapClick) onMapClick(e.latlng.lat, e.latlng.lng);
        }
    });
    return null;
});

const MapInvalidator = () => {
    const map = useMap();
    useEffect(() => {
        const timer = setTimeout(() => {
            map.invalidateSize();
        }, 200);
        return () => clearTimeout(timer);
    }, [map]);
    return null;
};

const ChangeView = ({ center, zoom }: { center: [number, number], zoom: number }) => {
    const map = useMap();
    useEffect(() => { map.setView(center, zoom); }, [center, zoom, map]);
    return null;
};

// Simple dot marker icon for when photos are hidden
const createSimpleDotIcon = () => {
    return L.divIcon({
        className: 'simple-dot-marker',
        iconSize: [14, 14],
        iconAnchor: [7, 7],
        html: `
            <div style="
                width: 12px;
                height: 12px;
                background: radial-gradient(circle, #D4764E 0%, #C45A3A 100%);
                border: 2px solid white;
                border-radius: 50%;
                box-shadow: 0 2px 6px rgba(0,0,0,0.5);
            "></div>
        `
    });
};

// Create Polaroid marker icon
const createPolaroidIcon = (photo: HistoryPhoto, zoom: number) => {
    const rotations = [-8, -5, -3, 0, 3, 5, 8];
    const rotation = rotations[Math.floor(Math.random() * rotations.length)];
    const isPending = photo.status === 'pending';

    // High zoom: Small polaroid
    if (zoom >= 13) {
        return L.divIcon({
            className: 'polaroid-marker-wrapper',
            iconSize: [50, 65],
            iconAnchor: [25, 65],
            html: `
                <div class="polaroid-marker" style="transform: rotate(${rotation}deg) scale(0.6);">
                    <div class="polaroid-marker-frame ${isPending ? 'opacity-70' : ''}">
                        <img 
                            src="${photo.imageUrl}" 
                            alt="Photo"
                            style="width: 68px; height: 55px; object-fit: cover; filter: sepia(15%);"
                            onerror="this.src='/images/placeholder.jpg'"
                        />
                    </div>
                    <div class="polaroid-marker-pin"></div>
                    ${isPending ? '<div style="position:absolute;top:-5px;right:-5px;background:#D4764E;color:white;font-size:6px;padding:1px 4px;border-radius:8px;font-weight:bold;">ONAY</div>' : ''}
                </div>
            `
        });
    }
    // Medium zoom: Thumbnail only
    else if (zoom >= 10) {
        return L.divIcon({
            className: 'thumbnail-marker',
            iconSize: [32, 32],
            iconAnchor: [16, 32],
            html: `
                <div style="
                    width: 30px;
                    height: 30px;
                    border: 2px solid white;
                    border-radius: 4px;
                    overflow: hidden;
                    box-shadow: 0 2px 8px rgba(0,0,0,0.4);
                    background: white;
                    ${isPending ? 'opacity: 0.7;' : ''}
                ">
                    <img 
                        src="${photo.imageUrl}" 
                        alt="Photo"
                        style="width: 100%; height: 100%; object-fit: cover; filter: sepia(10%);"
                        onerror="this.src='/images/placeholder.jpg'"
                    />
                </div>
                ${isPending ? '<div style="position:absolute;top:-6px;right:-6px;background:#D4764E;color:white;font-size:6px;padding:1px 3px;border-radius:6px;font-weight:bold;z-index:1000;">!</div>' : ''}
            `
        });
    }
    // Low zoom: Simple pin
    else {
        return L.divIcon({
            className: 'small-pin-marker',
            iconSize: [20, 28],
            iconAnchor: [10, 28],
            html: `
                <div style="
                    width: 16px;
                    height: 16px;
                    background: radial-gradient(circle, #D4764E 0%, #C45A3A 100%);
                    border: 2px solid #8B7355;
                    border-radius: 50% 50% 50% 0;
                    transform: rotate(-45deg);
                    box-shadow: 0 2px 6px rgba(0,0,0,0.4);
                "></div>
            `
        });
    }
};

export const Home: React.FC = () => {
    const { currentUser, loading: authLoading } = useAuth();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const [lang, setLang] = useState<Language>(Language.TR);

    // Data State
    const [users, setUsers] = useState<User[]>([]);
    const [photos, setPhotos] = useState<HistoryPhoto[]>([]);

    // UI State
    const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
    const [isAddingPhoto, setIsAddingPhoto] = useState(false);
    const [isSelectingLocation, setIsSelectingLocation] = useState(false);
    const [selectedPhoto, setSelectedPhoto] = useState<HistoryPhoto | null>(null);

    // Map & Filters
    const [mapCenter, setMapCenter] = useState<[number, number]>([41.0082, 28.9784]); // Istanbul center
    const [mapZoom, setMapZoom] = useState(11); // Zoomed in to show Istanbul area
    const [zoomLevel, setZoomLevel] = useState(11);
    const [selectedTag, setSelectedTag] = useState<string | null>(searchParams.get('tag'));
    const [searchTerm, setSearchTerm] = useState('');
    const [yearRange, setYearRange] = useState<[number, number]>([1850, 2024]);
    const [mapFilterUserId, setMapFilterUserId] = useState<string | null>(null);

    // New Photo Draft
    const [newPhotoLoc, setNewPhotoLoc] = useState<{ lat: number, lng: number }>({ lat: 39, lng: 35 });

    // Fetch Error State
    const [fetchError, setFetchError] = useState<string | null>(null);
    const [retryCount, setRetryCount] = useState(0);

    // Photo visibility toggle
    const [hidePhotos, setHidePhotos] = useState(false);

    // Timeline visibility toggle
    const [showTimeline, setShowTimeline] = useState(true);

    const t = (tr: string, en: string) => lang === Language.TR ? tr : en;
    const isAdmin = currentUser?.role === 'admin';

    // Fetch Data - Parallel queries
    useEffect(() => {
        let isMounted = true;

        const fetchData = async () => {
            // Wait for auth to finish loading
            if (authLoading) {
                console.log('⏳ Waiting for auth to complete...');
                return;
            }

            try {
                if (!import.meta.env.VITE_SUPABASE_URL) {
                    if (isMounted) {
                        setPhotos(MOCK_PHOTOS);
                        setUsers(MOCK_USERS);
                    }
                    return;
                }

                const userIsAdmin = currentUser?.role === 'admin';
                console.log('🔄 Fetching data... User:', currentUser?.name, 'isAdmin:', userIsAdmin);

                // --- 1. Fetch Photos ---
                console.log('⏳ Fetching photos...');
                const photoPromise = (async () => {
                    let query = supabase
                        .from('photos')
                        .select('*')
                        .order('created_at', { ascending: false })
                        .limit(200);

                    if (!userIsAdmin) {
                        query = query.eq('status', 'approved');
                    }
                    return query;
                })();

                const photoTimeout = new Promise((_, reject) => setTimeout(() => reject(new Error('Photos fetch timeout')), 10000));

                try {
                    const photosResult = await Promise.race([photoPromise, photoTimeout]) as any;

                    if (!isMounted) return;

                    if (photosResult.error) throw photosResult.error;

                    console.log('📸 Photos fetched:', photosResult.data?.length);
                    if (photosResult.data) {
                        const mappedPhotos: HistoryPhoto[] = photosResult.data.map((p: any) => ({
                            id: p.id,
                            title: p.title,
                            description: p.description,
                            article: p.article || p.description,
                            imageUrl: p.image_url,
                            year: p.year,
                            lat: p.lat,
                            lng: p.lng,
                            tags: p.tags || [],
                            uploaderId: p.uploader_id,
                            date: new Date(p.created_at).toISOString().split('T')[0],
                            views: p.views || 0,
                            status: p.status,
                            comments: []
                        }));
                        setPhotos(mappedPhotos);
                    }
                } catch (photoErr: any) {
                    console.error('❌ Photos fetch error:', photoErr);
                    // Don't clear photos if it was a timeout, might keep old data?
                    // But here we probably want to clear or show error
                    if (isMounted) {
                        setPhotos([]);
                        // If both queries fail or this critical one fails, show error
                        setFetchError(`Veri yüklenemedi: ${(photoErr as Error).message.includes('timeout') ? 'Bağlantı zaman aşımı' : (photoErr as Error).message}`);
                    }
                }

                // --- 2. Fetch Users (Non-blocking for photos) ---
                console.log('⏳ Fetching users...');
                const userPromise = supabase.from('profiles').select('*').limit(100);
                const userTimeout = new Promise((_, reject) => setTimeout(() => reject(new Error('Users fetch timeout')), 8000));

                try {
                    const usersResult = await Promise.race([userPromise, userTimeout]) as any;

                    if (!isMounted) return;

                    if (usersResult.data) {
                        const mappedUsers: User[] = usersResult.data.map((p: any) => ({
                            id: p.id,
                            name: p.full_name || 'User',
                            email: p.email || '',
                            isVerified: true,
                            bio: p.bio || '',
                            avatar: p.avatar_url || '/images/avatar-placeholder.png',
                            views: 0,
                            joinedDate: new Date(p.created_at).toISOString().split('T')[0],
                            role: p.role || 'user',
                            status: p.status || 'pending',
                            favorites: []
                        }));
                        setUsers(mappedUsers);
                        console.log('✅ Users fetched:', mappedUsers.length);
                    }
                } catch (userErr) {
                    console.error('❌ Users fetch error (non-critical):', userErr);
                    // Don't fail the whole page if users fail
                }

            } catch (err) {
                console.error("❌ General Data fetch error:", err);
                if (isMounted) setFetchError('Beklenmeyen bir hata oluştu');
            }
        };

        // Reset error on start
        setFetchError(null);
        fetchData();

        return () => {
            isMounted = false;
        };
    }, [authLoading, currentUser?.id, retryCount]); // Re-fetch when auth completes or user changes or retry

    // Derived
    const filteredPhotos = useMemo(() => {
        const result = photos.filter(p => {
            const matchSearch = !searchTerm ||
                p.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                p.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                p.tags.some(t => t.toLowerCase().includes(searchTerm.toLowerCase())) ||
                p.year.toString().includes(searchTerm);
            const matchTag = !selectedTag || p.tags.includes(selectedTag);
            const matchYear = p.year >= yearRange[0] && p.year <= yearRange[1];
            const matchUser = !mapFilterUserId || p.uploaderId === mapFilterUserId;

            const divStatus = p.status || 'approved';
            const isVisible = divStatus === 'approved' || (currentUser && (currentUser.id === p.uploaderId || isAdmin));

            return matchSearch && matchTag && matchYear && matchUser && isVisible;
        });
        console.log('🔍 filteredPhotos:', result.length, 'from', photos.length, 'total. User:', currentUser?.name || 'guest');
        return result;
    }, [photos, searchTerm, selectedTag, yearRange, mapFilterUserId, currentUser, isAdmin]);

    // All unique tags
    const allTags = useMemo(() => {
        const tagSet = new Set<string>();
        photos.forEach(p => p.tags.forEach(t => tagSet.add(t)));
        return Array.from(tagSet);
    }, [photos]);

    const focusOnPhoto = (photo: HistoryPhoto) => {
        setMapCenter([photo.lat, photo.lng]);
        setMapZoom(16);
        setSelectedPhoto(photo);
    };

    const handleReadMore = (photoId: string) => {
        navigate(`/photo/${photoId}`);
    };


    return (
        <div className="flex flex-col h-screen w-full overflow-hidden relative" style={{ background: 'var(--retro-cream)' }}>
            {/* Retro Header */}
            <RetroHeader
                currentUser={currentUser}
                searchTerm={searchTerm}
                onSearchChange={setSearchTerm}
                lang={lang}
                onLangChange={setLang}
                onLoginClick={() => setIsAuthModalOpen(true)}
                onAddPhotoClick={() => {
                    if (!currentUser) setIsAuthModalOpen(true);
                    else if (currentUser.status === 'pending' && currentUser.role !== 'admin') {
                        alert(t("Üyelik onayı bekleniyor...", "Membership pending..."));
                    } else {
                        setIsSelectingLocation(true);
                    }
                }}
                isAdmin={isAdmin}
                photos={filteredPhotos}
                allTags={allTags}
                onLocationSelect={(lat, lng) => {
                    setMapCenter([lat, lng]);
                    setMapZoom(15);
                }}
                onPhotoSelect={focusOnPhoto}
                onTagSelect={setSelectedTag}
                users={users}
            />

            {/* Error / Retry UI */}
            {fetchError && (
                <div className="absolute top-24 left-1/2 transform -translate-x-1/2 z-[2000] bg-red-600 text-white px-6 py-4 rounded-xl shadow-2xl flex items-center gap-4 animate-in slide-in-from-top-4">
                    <div className="flex flex-col">
                        <span className="font-bold text-sm">Veriler yüklenirken sorun oluştu.</span>
                        <span className="text-xs opacity-90">{fetchError}</span>
                    </div>
                    <button
                        onClick={() => { setFetchError(null); setRetryCount(c => c + 1); }}
                        className="bg-white text-red-600 px-4 py-2 rounded-lg text-sm font-bold hover:bg-gray-100 transition-colors shadow-sm"
                    >
                        Tekrar Dene
                    </button>
                    <button onClick={() => setFetchError(null)} className="opacity-80 hover:opacity-100">
                        <X size={18} />
                    </button>
                </div>
            )}

            {/* Modals */}
            <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} lang={lang} />

            {currentUser && (
                <AddPhotoModal
                    isOpen={isAddingPhoto}
                    onClose={() => setIsAddingPhoto(false)}
                    lang={lang}
                    currentUser={currentUser}
                    lat={newPhotoLoc.lat}
                    lng={newPhotoLoc.lng}
                    onPhotoAdded={(p) => {
                        setPhotos([p, ...photos]);
                        focusOnPhoto(p);
                    }}
                />
            )}

            {/* Main Content - Map with overlays */}
            <div className="flex-1 relative mt-16"> {/* mt-16 for header height */}
                {/* Map Container */}
                <MapContainer
                    center={mapCenter}
                    zoom={mapZoom}
                    className="w-full h-full z-0"
                    zoomControl={false}
                    maxZoom={19}
                    minZoom={4}
                    style={{ background: 'var(--map-sea)' }}
                >
                    <MapInvalidator />
                    <ChangeView center={mapCenter} zoom={mapZoom} />
                    <MapEvents
                        onZoomChange={setZoomLevel}
                        onMapClick={(lat, lng) => {
                            if (isSelectingLocation) {
                                setNewPhotoLoc({ lat, lng });
                                setIsAddingPhoto(true);
                                setIsSelectingLocation(false);
                            }
                        }}
                    />
                    {/* Map Tiles - OSM with vintage CSS filter */}
                    <VintageTileLayer />

                    <MarkerClusterGroup
                        chunkedLoading
                        maxClusterRadius={60}
                        iconCreateFunction={createRetroClusterIcon}
                    >
                        {filteredPhotos.map(photo => (
                            <Marker
                                key={`${photo.id}-${zoomLevel}-${hidePhotos}`}
                                position={[photo.lat, photo.lng]}
                                icon={hidePhotos ? createSimpleDotIcon() : createPolaroidIcon(photo, zoomLevel)}
                                eventHandlers={{ click: () => setSelectedPhoto(photo) }}
                            />
                        ))}
                    </MarkerClusterGroup>
                </MapContainer>

                {/* Retro Sidebar Removed */}

                {/* Add Photo FAB - Retro styled - Mobile Responsive */}
                <button
                    onClick={() => {
                        if (!currentUser) setIsAuthModalOpen(true);
                        else if (currentUser.status === 'pending' && currentUser.role !== 'admin') {
                            alert(t("Üyelik onayı bekleniyor...", "Membership pending..."));
                        } else {
                            setIsSelectingLocation(!isSelectingLocation);
                        }
                    }}
                    className={`absolute left-2 sm:left-6 z-[1000] p-2 sm:p-3 rounded-full shadow-xl transition-all flex items-center gap-1 sm:gap-2 font-bold text-xs sm:text-sm ${isSelectingLocation
                        ? 'bg-[var(--retro-dark-brown)] text-white scale-110'
                        : 'bg-[var(--retro-orange)] text-white hover:bg-[var(--retro-red)] hover:scale-110'
                        }`}
                    style={{
                        border: '2px sm:3px solid var(--retro-brown)',
                        boxShadow: '0 4px 0 var(--retro-dark-brown), 0 8px 20px rgba(0,0,0,0.3)',
                        fontFamily: "'Special Elite', cursive",
                        bottom: showTimeline ? '144px' : '8px'
                    }}
                >
                    <Plus size={18} className={`sm:w-5 sm:h-5 ${isSelectingLocation ? 'rotate-45 transition-transform' : ''}`} />
                    <span className="pr-1 hidden sm:inline">{isSelectingLocation ? t("İptal", "Cancel") : t("Fotoğraf Ekle", "Add Photo")}</span>
                    <span className="pr-1 inline sm:hidden">+</span>
                </button>

                {/* Photo Visibility Toggle Button - Mobile Responsive */}
                <button
                    onClick={() => setHidePhotos(!hidePhotos)}
                    className={`absolute left-14 sm:left-48 z-[1000] p-2 sm:p-3 rounded-full shadow-xl transition-all flex items-center gap-1 sm:gap-2 font-bold text-xs sm:text-sm ${hidePhotos
                        ? 'bg-[var(--retro-teal)] text-white'
                        : 'bg-white text-[var(--retro-brown)] hover:bg-[var(--retro-cream)]'
                        }`}
                    style={{
                        border: '2px sm:3px solid var(--retro-brown)',
                        boxShadow: '0 4px 0 var(--retro-dark-brown), 0 8px 20px rgba(0,0,0,0.3)',
                        fontFamily: "'Special Elite', cursive",
                        bottom: showTimeline ? '144px' : '8px'
                    }}
                >
                    {hidePhotos ? (
                        <>
                            <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4 sm:w-5 sm:h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                            <span className="pr-1 hidden sm:inline">{t("Fotoları Göster", "Show Photos")}</span>
                        </>
                    ) : (
                        <>
                            <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4 sm:w-5 sm:h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>
                            <span className="pr-1 hidden sm:inline">{t("Fotoları Gizle", "Hide Photos")}</span>
                        </>
                    )}
                </button>
                {selectedPhoto && (
                    <div
                        className="absolute top-16 sm:top-20 left-2 right-2 sm:left-1/2 sm:-translate-x-1/2 z-[2000] animate-in zoom-in-95 duration-300"
                        style={{ maxWidth: '95%', margin: '0 auto' }}
                    >
                        <div className="polaroid-card bg-white p-3 pb-6" style={{ transform: 'rotate(-1deg)' }}>
                            <button
                                onClick={() => setSelectedPhoto(null)}
                                className="absolute -top-3 -right-3 bg-[var(--retro-brown)] rounded-full p-2 hover:bg-[var(--retro-dark-brown)] transition-colors z-10 shadow-lg"
                            >
                                <X size={16} className="text-white" />
                            </button>

                            <div className="relative overflow-hidden rounded-sm">
                                <img
                                    src={selectedPhoto.imageUrl}
                                    className="w-full h-52 object-cover filter sepia-[.1]"
                                    alt={selectedPhoto.title}
                                />
                                <div className="absolute bottom-2 right-2 bg-black/60 text-white text-xs px-2 py-1 rounded font-mono">
                                    {selectedPhoto.year}
                                </div>
                            </div>

                            <div className="mt-4 px-1">
                                <h2 className="font-display text-xl font-bold text-[var(--retro-dark-brown)] leading-tight">
                                    {selectedPhoto.title}
                                </h2>
                                <p className="text-xs text-[var(--retro-brown)] mt-1 font-medium">
                                    📍 {selectedPhoto.lat.toFixed(4)}, {selectedPhoto.lng.toFixed(4)}
                                </p>
                                <p className="text-sm text-[var(--retro-brown)] mt-3 leading-relaxed line-clamp-3">
                                    {selectedPhoto.description}
                                </p>

                                <button
                                    onClick={() => handleReadMore(selectedPhoto.id)}
                                    className="retro-button w-full mt-4 flex items-center justify-center gap-2"
                                >
                                    <ArrowRight size={16} />
                                    {t("DETAYLI İNCELE", "VIEW DETAILS")}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Location selection indicator */}
                {isSelectingLocation && (
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[500] pointer-events-none">
                        <div className="bg-[var(--retro-cream)] border-3 border-[var(--retro-brown)] px-6 py-3 rounded-xl shadow-xl font-display font-bold text-[var(--retro-dark-brown)] animate-pulse">
                            {t("📍 Haritaya tıklayarak konum seçin", "📍 Click on map to select location")}
                        </div>
                    </div>
                )}
            </div>

            {/* Retro Timeline at bottom */}
            {showTimeline && (
                <RetroTimeline
                    photos={filteredPhotos}
                    yearRange={yearRange}
                    onYearRangeChange={setYearRange}
                    onPhotoSelect={focusOnPhoto}
                />
            )}

            {/* Timeline Toggle Button - Bottom Right - Mobile Responsive */}
            <button
                onClick={() => setShowTimeline(!showTimeline)}
                className="fixed bottom-2 right-2 sm:right-4 z-[1000] p-2 sm:px-3 sm:py-2 bg-[#3d3529] text-[#f5f0e1] rounded-full shadow-lg hover:bg-[#2a251c] transition-all font-bold text-xs min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0"
                style={{
                    fontFamily: "'Special Elite', cursive",
                    marginBottom: showTimeline ? '160px' : '0'
                }}
            >
                <span className="hidden sm:inline">{showTimeline ? '⬇ KAPAT' : '⬆ AÇ'}</span>
                <span className="inline sm:hidden">{showTimeline ? '⬇' : '⬆'}</span>
            </button>
        </div>
    );
};
