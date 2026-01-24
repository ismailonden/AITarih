import React, { useState, useCallback } from 'react';
import { Upload, X, Loader2, Plus } from 'lucide-react';

interface MultiImageUploadProps {
    value: string[];
    onChange: (base64List: string[]) => void;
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
                resolve(compressedBase64);
            };
            img.onerror = () => reject(new Error('Failed to load image'));
            img.src = e.target?.result as string;
        };
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
    });
};

export const MultiImageUpload: React.FC<MultiImageUploadProps> = ({ value, onChange, label }) => {
    const [isDragging, setIsDragging] = useState(false);
    const [isCompressing, setIsCompressing] = useState(false);

    const handleFiles = useCallback(async (files: FileList | File[]) => {
        setIsCompressing(true);
        const newImages: string[] = [];

        try {
            const fileArray = Array.from(files);

            for (const file of fileArray) {
                if (!file.type.startsWith('image/')) continue;

                let base64: string;
                let quality = 0.7;
                const targetSize = 800 * 1024; // 800KB

                base64 = await compressImage(file, 1200, quality);

                // Quality reduction loop
                while (base64.length * 0.75 > targetSize && quality > 0.3) {
                    quality -= 0.1;
                    base64 = await compressImage(file, 1200, quality);
                }

                newImages.push(base64);
            }

            onChange([...value, ...newImages]);
        } catch (err) {
            console.error('Image processing failed:', err);
            alert('Resimler işlenirken bir hata oluştu.');
        } finally {
            setIsCompressing(false);
        }
    }, [value, onChange]);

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
        if (e.dataTransfer.files?.length) {
            handleFiles(e.dataTransfer.files);
        }
    };

    const onFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files?.length) {
            handleFiles(e.target.files);
        }
    };

    const removeImage = (index: number) => {
        const newValue = [...value];
        newValue.splice(index, 1);
        onChange(newValue);
    };

    return (
        <div className="space-y-1">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">{label} {value.length > 0 && `(${value.length})`}</label>

            {/* Upload Box */}
            <div
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
                onDrop={onDrop}
                className={`relative w-full border-2 border-dashed rounded-2xl transition-all flex flex-col items-center justify-center overflow-hidden cursor-pointer
          ${isDragging ? 'border-amber-500 bg-amber-50' : 'border-slate-200 hover:border-amber-400 bg-slate-50'}
          ${value.length > 0 ? 'h-32' : 'h-48'}
        `}
                onClick={() => !isCompressing && document.getElementById('multi-file-upload')?.click()}
            >
                {isCompressing ? (
                    <div className="flex flex-col items-center gap-2">
                        <Loader2 size={32} className="animate-spin text-amber-500" />
                        <p className="text-sm font-bold text-slate-600">Resimler optimize ediliyor...</p>
                    </div>
                ) : (
                    <>
                        <div className="p-3 bg-white rounded-2xl shadow-sm text-slate-400 mb-2">
                            {value.length > 0 ? <Plus size={24} /> : <Upload size={32} />}
                        </div>
                        <p className="text-sm font-bold text-slate-600">
                            {value.length > 0 ? 'Daha Fazla Ekle' : 'Resim Seç veya Sürükle'}
                        </p>
                        <p className="text-[10px] font-medium text-slate-400 mt-1 uppercase tracking-tighter">Çoklu Seçim Yapılabilir</p>
                    </>
                )}
                <input
                    id="multi-file-upload"
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={onFileSelect}
                />
            </div>

            {/* Grid of Images */}
            {value.length > 0 && (
                <div className="grid grid-cols-3 gap-2 mt-4 animate-in fade-in slide-in-from-top-4">
                    {value.map((img, index) => (
                        <div key={index} className="relative aspect-square rounded-xl overflow-hidden group shadow-sm border border-slate-200">
                            <img src={img} alt={`Upload ${index + 1}`} className="w-full h-full object-cover" />
                            <button
                                type="button"
                                onClick={() => removeImage(index)}
                                className="absolute top-1 right-1 bg-red-500 text-white p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity transform hover:scale-110"
                            >
                                <X size={14} />
                            </button>
                            <div className="absolute bottom-1 left-1 bg-black/50 text-white text-[10px] px-1.5 py-0.5 rounded font-bold">
                                #{index + 1}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};
