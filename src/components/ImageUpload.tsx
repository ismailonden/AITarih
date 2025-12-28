import React, { useState, useCallback } from 'react';
import { Upload, X, Loader2 } from 'lucide-react';

interface ImageUploadProps {
  value: string;
  onChange: (base64: string) => void;
  label: string;
}

// Compress image to reduce upload time
const compressImage = (file: File, maxWidth: number = 1200, quality: number = 0.7): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        // Calculate new dimensions
        if (width > maxWidth) {
          height = (height * maxWidth) / width;
          width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context not available'));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);

        // Convert to JPEG for better compression
        const compressedBase64 = canvas.toDataURL('image/jpeg', quality);

        console.log(`Image compressed: ${(file.size / 1024).toFixed(0)}KB → ${(compressedBase64.length * 0.75 / 1024).toFixed(0)}KB`);
        resolve(compressedBase64);
      };
      img.onerror = () => reject(new Error('Failed to load image'));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
};

export const ImageUpload: React.FC<ImageUploadProps> = ({ value, onChange, label }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);

  const handleFile = useCallback(async (file: File) => {
    if (!file.type.startsWith('image/')) {
      alert('Lütfen geçerli bir resim dosyası seçin.');
      return;
    }

    setIsCompressing(true);
    try {
      let base64: string;
      let quality = 0.7;
      const targetSize = 800 * 1024; // 800KB in bytes (base64 is ~1.37x larger)

      // Always compress images
      base64 = await compressImage(file, 1200, quality);

      // If still too large, reduce quality iteratively
      while (base64.length * 0.75 > targetSize && quality > 0.3) {
        quality -= 0.1;
        console.log(`Re-compressing with quality: ${quality.toFixed(1)}`);
        base64 = await compressImage(file, 1200, quality);
      }

      const finalSizeKB = (base64.length * 0.75 / 1024).toFixed(0);
      console.log(`Final image size: ${finalSizeKB}KB (quality: ${quality.toFixed(1)})`);

      if (base64.length * 0.75 > targetSize) {
        alert(`Uyarı: Resim ${finalSizeKB}KB (hedef: 800KB). Daha küçük bir resim seçmeyi deneyin.`);
      }

      onChange(base64);
    } catch (err) {
      console.error('Image processing failed:', err);
      alert('Resim işlenemedi. Lütfen farklı bir resim deneyin.');
    } finally {
      setIsCompressing(false);
    }
  }, [onChange]);

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = () => {
    setIsDragging(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const onFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  return (
    <div className="space-y-1">
      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">{label}</label>
      <div
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className={`relative h-48 w-full border-2 border-dashed rounded-2xl transition-all flex flex-col items-center justify-center overflow-hidden cursor-pointer
          ${isDragging ? 'border-amber-500 bg-amber-50' : 'border-slate-200 hover:border-amber-400 bg-slate-50'}`}
        onClick={() => !value && !isCompressing && document.getElementById('file-upload')?.click()}
      >
        {isCompressing ? (
          <div className="flex flex-col items-center gap-2">
            <Loader2 size={32} className="animate-spin text-amber-500" />
            <p className="text-sm font-bold text-slate-600">Resim optimize ediliyor...</p>
          </div>
        ) : value ? (
          <>
            <img src={value} alt="Preview" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-black/40 opacity-0 hover:opacity-100 transition-opacity flex items-center justify-center">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onChange('');
                }}
                className="bg-white/20 backdrop-blur-md p-2 rounded-full text-white hover:bg-white/40 transition-colors"
              >
                <X size={24} />
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="p-4 bg-white rounded-2xl shadow-sm text-slate-400 mb-3">
              <Upload size={32} />
            </div>
            <p className="text-sm font-bold text-slate-600">Resim Seç veya Sürükle</p>
            <p className="text-[10px] font-medium text-slate-400 mt-1 uppercase tracking-tighter">PNG, JPG, WEBP (Otomatik optimize edilir)</p>
          </>
        )}
        <input
          id="file-upload"
          type="file"
          accept="image/*"
          className="hidden"
          onChange={onFileSelect}
        />
      </div>
    </div>
  );
};
