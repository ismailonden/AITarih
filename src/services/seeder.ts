
import { supabase } from './supabase';
import { MOCK_PHOTOS } from '../../constants';
import { HistoryPhoto } from '../../types';

export const seedInitialData = async (currentUserId: string): Promise<{ success: boolean; message: string }> => {
    try {
        // 1. Check if we already have photos to avoid duplicates (optional, but good practice)
        const { count, error: countError } = await supabase
            .from('photos')
            .select('*', { count: 'exact', head: true });

        if (countError) throw countError;

        if (count && count > 0) {
            return { success: false, message: 'Veritabanında zaten veri var. (Database already has data)' };
        }

        // 2. Prepare data
        const photosToInsert = MOCK_PHOTOS.map(photo => ({
            title: photo.title,
            description: photo.description, // Initial description
            image_url: photo.imageUrl,
            year: photo.year,
            lat: photo.lat,
            lng: photo.lng,
            tags: photo.tags,
            uploader_id: currentUserId, // Assign to current user
            views: photo.views || 0
        }));

        // 3. Insert
        const { error } = await supabase
            .from('photos')
            .insert(photosToInsert);

        if (error) throw error;

        return { success: true, message: 'Demo verileri başarıyla yüklendi! (Demo data loaded successfully!)' };

    } catch (err: any) {
        console.error("Seeding error:", err);
        return { success: false, message: `Hata: ${err.message}` };
    }
};
