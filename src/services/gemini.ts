// Gemini AI Service for photo analysis

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent';

export interface PhotoAnalysis {
    title: string;
    description: string;
    tags: string[];
    estimatedYear?: number;
}

export const analyzePhotoWithGemini = async (base64Image: string): Promise<PhotoAnalysis | null> => {
    if (!GEMINI_API_KEY || GEMINI_API_KEY === 'your_gemini_api_key_here') {
        console.warn('Gemini API key not configured');
        return null;
    }

    try {
        // Remove data URL prefix if present
        const imageData = base64Image.replace(/^data:image\/\w+;base64,/, '');

        const response = await fetch(`${GEMINI_API_URL}?key=${GEMINI_API_KEY}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                contents: [{
                    parts: [
                        {
                            text: `Bu tarihi fotoğrafı incele ve şu bilgileri Türkçe olarak ver:

1. BAŞLIK: Kısa, açıklayıcı bir başlık (max 50 karakter)
2. AÇIKLAMA: Detaylı açıklama (2-3 cümle, Türkçe)
3. ETİKETLER: 5-7 adet uygun etiket (Türkçe, virgülle ayrılmış)
4. YILI: Tahmini yıl (sadece sayı, bilemiyorsan 1900 yaz)

Cevabını şu formatta ver:
BAŞLIK: [başlık]
AÇIKLAMA: [açıklama]
ETİKETLER: [etiket1, etiket2, etiket3]
YIL: [yıl]`
                        },
                        {
                            inline_data: {
                                mime_type: 'image/jpeg',
                                data: imageData
                            }
                        }
                    ]
                }]
            })
        });

        if (!response.ok) {
            throw new Error(`Gemini API error: ${response.status}`);
        }

        const data = await response.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';

        // Parse response
        const titleMatch = text.match(/BAŞLIK:\s*(.+)/);
        const descMatch = text.match(/AÇIKLAMA:\s*(.+)/);
        const tagsMatch = text.match(/ETİKETLER:\s*(.+)/);
        const yearMatch = text.match(/YIL:\s*(\d+)/);

        return {
            title: titleMatch?.[1]?.trim() || '',
            description: descMatch?.[1]?.trim() || '',
            tags: tagsMatch?.[1]?.split(',').map(t => t.trim()).filter(t => t) || [],
            estimatedYear: yearMatch ? parseInt(yearMatch[1]) : undefined
        };

    } catch (error) {
        console.error('Gemini analysis error:', error);
        return null;
    }
};
