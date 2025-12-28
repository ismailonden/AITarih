import React from 'react';
import { Camera, Tag, ChevronRight } from 'lucide-react';
import { HistoryPhoto, Language } from '../../types';

interface RetroSidebarProps {
    photos: HistoryPhoto[];
    tags: string[];
    selectedTag: string | null;
    onTagSelect: (tag: string | null) => void;
    onPhotoSelect: (photo: HistoryPhoto) => void;
    onViewAll?: () => void;
    lang: Language;
}

export const RetroSidebar: React.FC<RetroSidebarProps> = ({
    photos,
    tags,
    selectedTag,
    onTagSelect,
    onPhotoSelect,
    onViewAll,
    lang
}) => {
    const t = (tr: string, en: string) => lang === Language.TR ? tr : en;

    const recentPhotos = photos.slice(0, 2); // Reduced from 3 to 2
    const popularTags = tags.slice(0, 6); // Reduced from 8 to 6

    return (
        <div className="retro-sidebar absolute top-4 right-3 w-52 z-[500] overflow-hidden text-sm">
            {/* Section: Recent Photos */}
            <div className="p-3 border-b border-[var(--glass-border)]">
                <h3 className="retro-sidebar-title flex items-center gap-1.5 text-sm mb-2 pb-1">
                    <Camera size={14} className="text-[var(--retro-teal)]" />
                    {t("SON FOTOĞRAFLAR", "RECENT PHOTOS")}
                </h3>

                <div className="space-y-2">
                    {recentPhotos.map((photo, index) => (
                        <div
                            key={photo.id}
                            className="polaroid-card cursor-pointer group p-1 pb-3"
                            style={{ transform: `rotate(${index % 2 === 0 ? -1 : 1}deg)` }}
                            onClick={() => onPhotoSelect(photo)}
                        >
                            <div className="relative overflow-hidden rounded-sm">
                                <img
                                    src={photo.imageUrl}
                                    alt={photo.title}
                                    className="w-full h-14 object-cover filter sepia-[.15] group-hover:sepia-0 transition-all duration-300"
                                />
                            </div>
                            <div className="mt-1 px-0.5">
                                <p className="font-display text-xs font-semibold text-[var(--retro-dark-brown)] truncate">
                                    {photo.title || t("Fotoğraf", "Photo")}
                                </p>
                                <p className="text-[10px] text-[var(--retro-brown)]">
                                    {photo.year}
                                </p>
                            </div>
                        </div>
                    ))}
                </div>

                {photos.length > 2 && onViewAll && (
                    <button
                        onClick={onViewAll}
                        className="w-full mt-2 flex items-center justify-center gap-1 text-xs text-[var(--retro-teal)] hover:text-[var(--retro-orange)] transition-colors font-semibold"
                    >
                        {t("Tümünü Gör", "View All")}
                        <ChevronRight size={12} />
                    </button>
                )}
            </div>

            {/* Section: Popular Tags */}
            <div className="p-3">
                <h3 className="retro-sidebar-title flex items-center gap-1.5 text-sm mb-2 pb-1">
                    <Tag size={14} className="text-[var(--retro-teal)]" />
                    {t("ETİKETLER", "TAGS")}
                </h3>

                <div className="flex flex-wrap gap-1.5">
                    {popularTags.map(tag => (
                        <button
                            key={tag}
                            onClick={() => onTagSelect(selectedTag === tag ? null : tag)}
                            className={`retro-tag text-[10px] px-2 py-1 ${selectedTag === tag ? 'active' : ''}`}
                        >
                            {tag}
                        </button>
                    ))}
                </div>

                {/* Clear Filter Button */}
                {selectedTag && (
                    <button
                        onClick={() => onTagSelect(null)}
                        className="retro-button w-full mt-2 text-[10px] py-1.5"
                    >
                        {t("Filtreyi Temizle", "Clear Filter")}
                    </button>
                )}
            </div>

            {/* Decorative Corner Elements */}
            <div className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-[var(--retro-tan)] rounded-tl-xl" />
            <div className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-[var(--retro-tan)] rounded-tr-xl" />
            <div className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-[var(--retro-tan)] rounded-bl-xl" />
            <div className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-[var(--retro-tan)] rounded-br-xl" />
        </div>
    );
};
