// DeepAI Colorization Service with daily rate limiting

const DEEPAI_API_KEY = import.meta.env.VITE_DEEPAI_API_KEY;
const DEEPAI_API_URL = 'https://api.deepai.org/api/colorizer';
const DAILY_LIMIT = 5;
const STORAGE_KEY = 'deepai_colorization_usage';

interface ColorizeUsage {
    count: number;
    date: string;
}

const getTodayString = () => {
    return new Date().toISOString().split('T')[0]; // YYYY-MM-DD
};

const getUsageData = (): ColorizeUsage => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) {
        return { count: 0, date: getTodayString() };
    }
    return JSON.parse(stored);
};

const updateUsageData = () => {
    const today = getTodayString();
    const usage = getUsageData();

    if (usage.date !== today) {
        // New day, reset count
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ count: 1, date: today }));
        return true;
    } else if (usage.count < DAILY_LIMIT) {
        // Same day, increment
        usage.count++;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(usage));
        return true;
    }

    return false; // Limit reached
};

export const canColorizeToday = (): { allowed: boolean; remaining: number } => {
    const today = getTodayString();
    const usage = getUsageData();

    if (usage.date !== today) {
        return { allowed: true, remaining: DAILY_LIMIT };
    }

    const remaining = Math.max(0, DAILY_LIMIT - usage.count);
    return { allowed: remaining > 0, remaining };
};

export const colorizePhoto = async (base64Image: string): Promise<string | null> => {
    // Check if API key is configured
    if (!DEEPAI_API_KEY || DEEPAI_API_KEY === 'your_deepai_api_key_here') {
        console.error('❌ DeepAI API key not configured');
        alert('🔑 DeepAI API anahtarı yapılandırılmadı!\n\nLütfen .env dosyasına VITE_DEEPAI_API_KEY ekleyin.\n\n📝 API anahtarını buradan alabilirsiniz:\nhttps://deepai.org/dashboard');
        return null;
    }

    // Check daily limit
    const { allowed, remaining } = canColorizeToday();
    if (!allowed) {
        alert(`⏰ Günlük renklendirme kotanız doldu!\n\nYarın tekrar deneyebilirsiniz.\n(Günlük limit: ${DAILY_LIMIT})`);
        return null;
    }

    try {
        // Convert base64 to blob
        const blob = await fetch(base64Image).then(res => res.blob());

        const formData = new FormData();
        formData.append('image', blob);

        const response = await fetch(DEEPAI_API_URL, {
            method: 'POST',
            headers: {
                'api-key': DEEPAI_API_KEY
            },
            body: formData
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            console.error('DeepAI API error:', response.status, errorData);

            // Show user-friendly error messages
            if (response.status === 402) {
                alert('💳 DeepAI ücretsiz kullanım limitiniz doldu!\n\n✅ Çözümler:\n1. Yarın tekrar deneyin (limit yenilenir)\n2. DeepAI hesabınızı kontrol edin\n3. Farklı bir API anahtarı kullanın\n\n📝 DeepAI ücretsiz plan günde sınırlı sayıda istek kabul eder.');
            } else if (response.status === 400) {
                alert('❌ Geçersiz istek!\n\nFotoğraf formatı veya boyutu uygun değil.');
            } else if (response.status === 403 || response.status === 401) {
                alert('🔑 DeepAI API anahtarı geçersiz!\n\nLütfen API anahtarınızı kontrol edin.\n\n📝 Yeni API anahtarı almak için:\nhttps://deepai.org/dashboard');
            } else if (response.status === 429) {
                alert('⏰ DeepAI API kullanım limitiniz doldu!\n\nLütfen daha sonra tekrar deneyin.');
            } else {
                alert(`❌ Renklendirme sırasında hata oluştu!\n\nHata kodu: ${response.status}\n\nLütfen tekrar deneyin.`);
            }

            return null;
        }

        const data = await response.json();

        if (data.output_url) {
            // Update usage
            updateUsageData();

            // Convert output URL to base64
            const colorizedResponse = await fetch(data.output_url);
            const colorizedBlob = await colorizedResponse.blob();

            return new Promise((resolve) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(reader.result as string);
                reader.readAsDataURL(colorizedBlob);
            });
        }

        return null;
    } catch (error) {
        console.error('DeepAI colorization error:', error);

        if (error instanceof TypeError && error.message.includes('fetch')) {
            alert('🌐 İnternet bağlantısı hatası!\n\nLütfen internet bağlantınızı kontrol edin.');
        } else {
            alert('❌ Renklendirme sırasında beklenmeyen bir hata oluştu!\n\nLütfen tekrar deneyin.');
        }

        return null;
    }
};
