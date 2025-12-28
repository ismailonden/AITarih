import React from 'react';
import L from 'leaflet';
import { Marker as LeafletMarker, Popup } from 'react-leaflet';
import { HistoryPhoto } from '../../types';

// Cast to any for TypeScript compatibility
const Marker = LeafletMarker as any;

interface PolaroidMarkerProps {
    photo: HistoryPhoto;
    onClick: () => void;
    zoomLevel: number;
}

// Create custom polaroid icon
const createPolaroidIcon = (imageUrl: string, rotation: number = 0) => {
    const rotations = [-8, -5, -3, 0, 3, 5, 8];
    const randomRotation = rotations[Math.floor(Math.random() * rotations.length)];

    return L.divIcon({
        className: 'polaroid-marker-wrapper',
        iconSize: [80, 100],
        iconAnchor: [40, 100],
        html: `
            <div class="polaroid-marker" style="transform: rotate(${randomRotation}deg);">
                <div class="polaroid-marker-frame">
                    <img 
                        src="${imageUrl}" 
                        alt="Photo"
                        style="width: 60px; height: 50px; object-fit: cover; filter: sepia(20%);"
                        onerror="this.src='/images/placeholder.jpg'"
                    />
                </div>
                <div class="polaroid-marker-pin"></div>
            </div>
        `
    });
};

// Small pin icon for lower zoom levels
const createSmallPinIcon = () => {
    return L.divIcon({
        className: 'small-pin-marker',
        iconSize: [16, 24],
        iconAnchor: [8, 24],
        html: `
            <div style="
                width: 12px;
                height: 12px;
                background: radial-gradient(circle, #D4764E 0%, #C45A3A 100%);
                border: 2px solid #8B7355;
                border-radius: 50% 50% 50% 0;
                transform: rotate(-45deg);
                box-shadow: 0 2px 4px rgba(0,0,0,0.3);
            "></div>
        `
    });
};

export const PolaroidMarker: React.FC<PolaroidMarkerProps> = ({ photo, onClick, zoomLevel }) => {
    // Use polaroid for higher zoom, pin for lower zoom
    const icon = zoomLevel >= 8
        ? createPolaroidIcon(photo.imageUrl)
        : createSmallPinIcon();

    return (
        <Marker
            position={[photo.lat, photo.lng]}
            icon={icon as any}
            eventHandlers={{
                click: onClick
            }}
        >
            {zoomLevel < 8 && (
                <Popup>
                    <div className="polaroid-card" style={{ transform: 'none', margin: 0 }}>
                        <img
                            src={photo.imageUrl}
                            alt={photo.title}
                            style={{ width: '150px', height: '120px', objectFit: 'cover' }}
                        />
                        <p style={{
                            fontFamily: 'var(--font-display)',
                            fontSize: '12px',
                            marginTop: '8px',
                            color: '#5C4A32'
                        }}>
                            {photo.title} ({photo.year})
                        </p>
                    </div>
                </Popup>
            )}
        </Marker>
    );
};

// Cluster icon for retro theme - Dynamic size based on count
export const createRetroClusterIcon = (cluster: any) => {
    const count = cluster.getChildCount();

    // Calculate size based on count (min 40, max 80)
    const baseSize = 40;
    const maxSize = 80;
    const scaleFactor = Math.min(count / 10, 1); // Scale up to count of 10
    const size = Math.round(baseSize + (maxSize - baseSize) * scaleFactor);

    // Font size scales with circle size
    const fontSize = Math.round(size * 0.35);

    return L.divIcon({
        className: 'retro-cluster',
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        html: `
            <div style="
                width: ${size}px;
                height: ${size}px;
                background: linear-gradient(135deg, #E8DCC4 0%, #D4C4A8 100%);
                border: 3px solid #8B7355;
                border-radius: 50%;
                display: flex;
                align-items: center;
                justify-content: center;
                font-family: 'Playfair Display', serif;
                font-weight: 700;
                font-size: ${fontSize}px;
                color: #5C4A32;
                box-shadow: 0 4px 12px rgba(0,0,0,0.3), inset 0 2px 4px rgba(255,255,255,0.3);
                transition: transform 0.2s ease;
            " onmouseover="this.style.transform='scale(1.1)'" onmouseout="this.style.transform='scale(1)'">
                ${count}
            </div>
        `
    });
};
