import React, { useState, useEffect, useRef } from 'react';
import { Search, LogIn, Plus, User as UserIcon, Settings, MapPin, Image, Tag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { User, Language, HistoryPhoto } from '../../types';

interface LocationResult {
    display_name: string;
    lat: string;
    lon: string;
}

interface RetroHeaderProps {
    currentUser: User | null;
    searchTerm: string;
    onSearchChange: (term: string) => void;
    lang: Language;
    onLangChange: (lang: Language) => void;
    onLoginClick: () => void;
    onAddPhotoClick: () => void;
    isAdmin: boolean;
    photos?: HistoryPhoto[];
    allTags?: string[];
    users?: User[];
    onLocationSelect?: (lat: number, lng: number) => void;
    onPhotoSelect?: (photo: HistoryPhoto) => void;
    onTagSelect?: (tag: string) => void;
}

export const RetroHeader: React.FC<RetroHeaderProps> = ({
    currentUser,
    searchTerm,
    onSearchChange,
    lang,
    onLangChange,
    onLoginClick,
    onAddPhotoClick,
    isAdmin,
    photos = [],
    allTags = [],
    users = [],
    onLocationSelect,
    onPhotoSelect,
    onTagSelect
}) => {
    const t = (tr: string, en: string) => lang === Language.TR ? tr : en;
    const [showDropdown, setShowDropdown] = useState(false);
    const [showUsersMenu, setShowUsersMenu] = useState(false);
    const [locationResults, setLocationResults] = useState<LocationResult[]>([]);
    const [searchLoading, setSearchLoading] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const usersMenuRef = useRef<HTMLDivElement>(null);
    const debounceRef = useRef<NodeJS.Timeout | null>(null);
    const usersMenuTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
                setShowDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Search locations with Nominatim (debounced)
    useEffect(() => {
        if (debounceRef.current) clearTimeout(debounceRef.current);

        if (searchTerm.length < 2) {
            setLocationResults([]);
            return;
        }

        debounceRef.current = setTimeout(async () => {
            setSearchLoading(true);
            try {
                const res = await fetch(
                    `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchTerm)}&limit=5&countrycodes=tr`
                );
                const data = await res.json();
                setLocationResults(data);
            } catch (err) {
                console.error('Nominatim search error:', err);
            }
            setSearchLoading(false);
        }, 500);
    }, [searchTerm]);

    // Filter photos and tags
    const matchingPhotos = photos.filter(p =>
        p.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.description.toLowerCase().includes(searchTerm.toLowerCase())
    ).slice(0, 3);

    const matchingTags = allTags.filter(tag =>
        tag.toLowerCase().includes(searchTerm.toLowerCase())
    ).slice(0, 5);

    const hasResults = locationResults.length > 0 || matchingPhotos.length > 0 || matchingTags.length > 0;

    const handleLocationClick = (loc: LocationResult) => {
        if (onLocationSelect) {
            onLocationSelect(parseFloat(loc.lat), parseFloat(loc.lon));
        }
        setShowDropdown(false);
        onSearchChange('');
    };

    const handlePhotoClick = (photo: HistoryPhoto) => {
        if (onPhotoSelect) {
            onPhotoSelect(photo);
        }
        setShowDropdown(false);
        onSearchChange('');
    };

    const handleTagClick = (tag: string) => {
        if (onTagSelect) {
            onTagSelect(tag);
        }
        setShowDropdown(false);
        onSearchChange('');
    };

    return (
        <header className="retro-header fixed top-0 left-0 right-0 z-[1000] px-6 py-3">
            <div className="max-w-[1400px] mx-auto flex items-center justify-between">
                {/* Logo Section */}
                <div className="flex items-center gap-6">
                    <Link to="/" className="flex flex-col items-center">
                        <div className="relative">
                            <h1 className="retro-logo text-3xl tracking-wide">
                                AI Tarih
                            </h1>
                            <div className="absolute -bottom-1 left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-[var(--retro-brown)] to-transparent" />
                        </div>
                        <span className="retro-subtitle mt-1">
                            Bir tıkla geçmiş!
                        </span>
                    </Link>

                    {/* Kimiz? Menu */}
                    <div
                        className="relative"
                        ref={usersMenuRef}
                        onMouseEnter={() => {
                            // Clear any pending close timeout
                            if (usersMenuTimeoutRef.current) {
                                clearTimeout(usersMenuTimeoutRef.current);
                            }
                            setShowUsersMenu(true);
                        }}
                        onMouseLeave={() => {
                            // Delay closing to allow mouse movement to dropdown
                            usersMenuTimeoutRef.current = setTimeout(() => {
                                setShowUsersMenu(false);
                            }, 300); // 300ms delay
                        }}
                    >
                        <button className="text-[var(--retro-brown)] hover:text-[var(--retro-dark-brown)] font-semibold text-sm transition-colors px-3 py-2 rounded-lg hover:bg-[var(--retro-tan)]/50">
                            {t("Kimiz?", "Who are we?")}
                        </button>

                        {showUsersMenu && users.length > 0 && (
                            <div
                                className="absolute top-full left-0 mt-1 bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden min-w-[200px] z-50"
                                onMouseEnter={() => {
                                    // Keep menu open when hovering dropdown
                                    if (usersMenuTimeoutRef.current) {
                                        clearTimeout(usersMenuTimeoutRef.current);
                                    }
                                }}
                                onMouseLeave={() => {
                                    // Close menu when leaving dropdown
                                    setShowUsersMenu(false);
                                }}
                            >
                                <div className="p-2 border-b bg-slate-50">
                                    <span className="text-xs font-bold text-slate-500 uppercase">{t("Katkıda Bulunanlar", "Contributors")}</span>
                                </div>
                                <div className="max-h-60 overflow-y-auto">
                                    {users.slice(0, 5).map(user => (
                                        <Link
                                            key={user.id}
                                            to={`/user/${user.id}`}
                                            className="flex items-center gap-3 p-3 hover:bg-amber-50 transition-colors"
                                        >
                                            <div className="w-8 h-8 rounded-full bg-amber-100 overflow-hidden flex items-center justify-center">
                                                {user.avatar ? (
                                                    <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                                                ) : (
                                                    <UserIcon size={16} className="text-amber-600" />
                                                )}
                                            </div>
                                            <span className="text-sm font-medium text-slate-700">{user.name}</span>
                                        </Link>
                                    ))}
                                </div>
                                {users.length > 5 && (
                                    <Link
                                        to="/users"
                                        className="block p-3 text-center text-sm font-bold text-amber-600 hover:bg-amber-50 border-t"
                                    >
                                        {t("Tümünü Gör", "See All")} ({users.length})
                                    </Link>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Hakkımızda Link */}
                    <Link
                        to="/about"
                        className="text-[var(--retro-brown)] hover:text-[var(--retro-dark-brown)] font-semibold text-sm transition-colors px-3 py-2 rounded-lg hover:bg-[var(--retro-tan)]/50"
                    >
                        {t("Hakkımızda", "About Us")}
                    </Link>
                </div>

                {/* Center Section - Search with Dropdown */}
                <div className="flex-1 max-w-md mx-8 relative" ref={dropdownRef}>
                    <div className="relative">
                        <Search
                            size={18}
                            className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--retro-brown)]"
                        />
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={(e) => {
                                onSearchChange(e.target.value);
                                setShowDropdown(true);
                            }}
                            onFocus={() => setShowDropdown(true)}
                            placeholder={t("Konum veya fotoğraf ara...", "Search location or photo...")}
                            className="retro-search w-full py-2.5 pl-11 pr-4 text-[var(--retro-dark-brown)] placeholder-[var(--retro-brown)]"
                        />
                        {searchLoading && (
                            <div className="absolute right-4 top-1/2 -translate-y-1/2">
                                <div className="w-4 h-4 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
                            </div>
                        )}
                    </div>

                    {/* Search Dropdown */}
                    {showDropdown && searchTerm.length >= 2 && hasResults && (
                        <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden max-h-80 overflow-y-auto z-50">

                            {/* Location Results */}
                            {locationResults.length > 0 && (
                                <div className="border-b border-slate-100">
                                    <div className="px-3 py-2 bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                                        <MapPin size={12} /> {t("Konumlar", "Locations")}
                                    </div>
                                    {locationResults.map((loc, i) => (
                                        <button
                                            key={i}
                                            onClick={() => handleLocationClick(loc)}
                                            className="w-full px-4 py-2.5 text-left hover:bg-amber-50 transition-colors flex items-start gap-3"
                                        >
                                            <MapPin size={16} className="text-amber-600 mt-0.5 flex-shrink-0" />
                                            <span className="text-sm text-slate-700 line-clamp-2">{loc.display_name}</span>
                                        </button>
                                    ))}
                                </div>
                            )}

                            {/* Photo Results */}
                            {matchingPhotos.length > 0 && (
                                <div className="border-b border-slate-100">
                                    <div className="px-3 py-2 bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                                        <Image size={12} /> {t("Fotoğraflar", "Photos")}
                                    </div>
                                    {matchingPhotos.map(photo => (
                                        <button
                                            key={photo.id}
                                            onClick={() => handlePhotoClick(photo)}
                                            className="w-full px-4 py-2 text-left hover:bg-blue-50 transition-colors flex items-center gap-3"
                                        >
                                            <img src={photo.imageUrl} alt="" loading="lazy" className="w-10 h-10 rounded object-cover" />
                                            <div>
                                                <p className="text-sm font-semibold text-slate-700">{photo.title}</p>
                                                <p className="text-xs text-slate-400">{photo.year}</p>
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            )}

                            {/* Tag Results */}
                            {matchingTags.length > 0 && (
                                <div>
                                    <div className="px-3 py-2 bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                                        <Tag size={12} /> {t("Etiketler", "Tags")}
                                    </div>
                                    <div className="px-3 py-2 flex flex-wrap gap-2">
                                        {matchingTags.map(tag => (
                                            <button
                                                key={tag}
                                                onClick={() => handleTagClick(tag)}
                                                className="px-3 py-1.5 bg-slate-100 hover:bg-amber-100 text-slate-600 hover:text-amber-700 rounded-full text-xs font-semibold transition-colors"
                                            >
                                                #{tag}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Right Section - Actions */}
                <div className="flex items-center gap-4">
                    {/* Language Toggle - Removed for stability */}

                    {/* User Actions */}
                    {currentUser ? (
                        <div className="flex items-center gap-3">
                            {/* Add Photo Button */}
                            <button
                                onClick={onAddPhotoClick}
                                className="flex items-center gap-2 px-4 py-2 bg-[var(--retro-cream)] border-2 border-[var(--retro-tan)] rounded-full text-[var(--retro-brown)] hover:bg-[var(--retro-tan)] transition-colors font-semibold"
                            >
                                <Plus size={18} />
                                <span className="hidden sm:inline">{t("Fotoğraf Ekle", "Add Photo")}</span>
                            </button>

                            {/* Admin Link */}
                            {isAdmin && (
                                <Link
                                    to="/admin"
                                    className="flex items-center gap-2 px-4 py-2 bg-[var(--retro-teal)] text-white rounded-full hover:bg-[var(--retro-dark-brown)] transition-colors font-semibold"
                                >
                                    <Settings size={18} />
                                    <span className="hidden sm:inline">Admin</span>
                                </Link>
                            )}

                            {/* User Avatar */}
                            <Link
                                to="/dashboard"
                                className="flex items-center gap-2"
                            >
                                <div className="w-10 h-10 rounded-full border-2 border-[var(--retro-brown)] overflow-hidden bg-[var(--retro-cream)]">
                                    {currentUser.avatar ? (
                                        <img
                                            src={currentUser.avatar}
                                            alt={currentUser.name}
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center">
                                            <UserIcon size={20} className="text-[var(--retro-brown)]" />
                                        </div>
                                    )}
                                </div>
                            </Link>
                        </div>
                    ) : (
                        <button
                            onClick={onLoginClick}
                            className="flex items-center gap-2 px-5 py-2.5 bg-[var(--retro-orange)] border-2 border-[var(--retro-red)] text-white rounded-full hover:bg-[var(--retro-red)] transition-colors font-semibold shadow-md"
                        >
                            <LogIn size={18} />
                            <span>{t("GİRİŞ YAP", "LOGIN")}</span>
                        </button>
                    )}
                </div>
            </div>
        </header>
    );
};
