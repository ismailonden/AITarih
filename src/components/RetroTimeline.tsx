import React, { useMemo } from 'react';
import { HistoryPhoto } from '../../types';

interface RetroTimelineProps {
    photos: HistoryPhoto[];
    yearRange: [number, number];
    onYearRangeChange: (range: [number, number]) => void;
    onPhotoSelect: (photo: HistoryPhoto) => void;
}

// Define eras matching the upload form
const ERAS = [
    { label: '1900 Öncesi', start: 0, end: 1899 },
    { label: '1900-1920', start: 1900, end: 1920 },
    { label: '1921-1940', start: 1921, end: 1940 },
    { label: '1941-1960', start: 1941, end: 1960 },
    { label: '1961-1980', start: 1961, end: 1980 },
    { label: '1981-2000', start: 1981, end: 2000 },
    { label: '2001-2025', start: 2001, end: 2025 },
];

export const RetroTimeline: React.FC<RetroTimelineProps> = ({
    photos,
    yearRange,
    onYearRangeChange,
    onPhotoSelect
}) => {
    const minYear = 1850;
    const maxYear = 2024;

    // Get random photos for each era
    const photosByEra = useMemo(() => {
        const result: { [key: string]: HistoryPhoto | null } = {};

        ERAS.forEach(era => {
            const eraPhotos = photos.filter(p => p.year >= era.start && p.year <= era.end);
            if (eraPhotos.length > 0) {
                const randomIndex = Math.floor(Math.random() * eraPhotos.length);
                result[era.label] = eraPhotos[randomIndex];
            } else {
                result[era.label] = null;
            }
        });

        return result;
    }, [photos]);

    const handleStartChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const startYear = parseInt(e.target.value);
        const newStart = Math.min(startYear, yearRange[1] - 1);
        onYearRangeChange([newStart, yearRange[1]]);
    };

    const handleEndChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const endYear = parseInt(e.target.value);
        const newEnd = Math.max(endYear, yearRange[0] + 1);
        onYearRangeChange([yearRange[0], newEnd]);
    };

    const startPercent = ((yearRange[0] - minYear) / (maxYear - minYear)) * 100;
    const endPercent = ((yearRange[1] - minYear) / (maxYear - minYear)) * 100;

    const renderEraPhoto = (era: typeof ERAS[0]) => {
        const photo = photosByEra[era.label];
        return (
            <div key={era.label} className="flex flex-col items-center flex-1 min-w-0">
                <span className="text-gray-300 text-[10px] font-bold mb-1 whitespace-nowrap">
                    {era.label}
                </span>
                {photo ? (
                    <div
                        className="w-full max-w-[80px] h-14 bg-gray-800 border-2 border-amber-600/60 rounded-lg overflow-hidden cursor-pointer hover:scale-105 hover:border-amber-400 transition-all shadow-lg"
                        onClick={() => onPhotoSelect(photo)}
                        title={`${photo.title} (${photo.year})`}
                    >
                        <img src={photo.imageUrl} alt={photo.title} loading="lazy" className="w-full h-full object-cover" />
                    </div>
                ) : (
                    <div className="w-full max-w-[80px] h-14 bg-gray-800/40 border border-gray-700 rounded-lg flex items-center justify-center">
                        <span className="text-gray-600 text-xs">—</span>
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className="fixed bottom-0 left-0 right-0 z-[900]">
            <div className="bg-gradient-to-b from-[#2A2A2A] to-[#1A1A1A] border-t-2 border-gray-600 px-2 sm:px-4 py-2">
                <div className="max-w-[1600px] mx-auto flex items-center gap-2 sm:gap-3">

                    {/* Left Era Photos - Hidden on mobile */}
                    <div className="hidden md:flex items-end gap-2 flex-1">
                        {ERAS.slice(0, 4).map(renderEraPhoto)}
                    </div>

                    {/* Center - Range Slider - More compact on mobile */}
                    <div className="flex-shrink-0 w-full sm:w-[220px] bg-gradient-to-b from-[#E8DCC4] to-[#D4C4A8] rounded-lg border border-gray-500 px-2 sm:px-3 py-2">
                        <div className="flex justify-between items-center mb-1">
                            <span className="text-[var(--retro-dark-brown)] text-xs sm:text-sm font-bold">{yearRange[0]}</span>
                            <span className="text-[var(--retro-brown)] text-[8px] font-semibold uppercase">ARALIK</span>
                            <span className="text-[var(--retro-dark-brown)] text-xs sm:text-sm font-bold">{yearRange[1]}</span>
                        </div>
                        <div className="relative h-2 bg-[#8B7355] rounded-full mb-1">
                            <div
                                className="absolute h-full bg-gradient-to-r from-[#D4764E] to-[#C44536] rounded-full"
                                style={{ left: `${startPercent}%`, width: `${endPercent - startPercent}%` }}
                            />
                        </div>
                        <div className="space-y-0.5">
                            <input type="range" min={minYear} max={maxYear} value={yearRange[0]} onChange={handleStartChange} className="w-full h-1" />
                            <input type="range" min={minYear} max={maxYear} value={yearRange[1]} onChange={handleEndChange} className="w-full h-1" />
                        </div>
                    </div>

                    {/* Right Era Photos - Hidden on mobile */}
                    <div className="hidden md:flex items-end gap-2 flex-1">
                        {ERAS.slice(4).map(renderEraPhoto)}
                    </div>
                </div>
            </div>
        </div>
    );
};
