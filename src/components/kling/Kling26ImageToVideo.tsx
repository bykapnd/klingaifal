import { useState, useEffect } from 'react';
import { Video, Loader, Image as ImageIcon } from 'lucide-react';
import { User, CreditPricing } from '../../types';
import { supabase } from '../../lib/supabase';

interface Kling26ImageToVideoProps {
  user: User;
  currentCredits: number;
  onGenerate: () => void;
  reusedPrompt?: string | null;
  onPromptUsed?: () => void;
}

export default function Kling26ImageToVideo({ user, currentCredits, onGenerate, reusedPrompt, onPromptUsed }: Kling26ImageToVideoProps) {
  const [prompt, setPrompt] = useState('');
  const [duration, setDuration] = useState(5);
  const [generateAudio, setGenerateAudio] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [pricing, setPricing] = useState<CreditPricing[]>([]);

  useEffect(() => {
    const loadPricing = async () => {
      const { data } = await supabase
        .from('credit_pricing')
        .select('*')
        .eq('model_type', 'kling')
        .eq('model_version', 'v2.6')
        .eq('variant', 'image-to-video')
        .order('duration', { ascending: true });

      if (data) setPricing(data);
    };
    loadPricing();
  }, []);

  useEffect(() => {
    if (reusedPrompt) {
      setPrompt(reusedPrompt);
      onPromptUsed?.();
    }
  }, [reusedPrompt, onPromptUsed]);

  const getCreditCost = () => {
    const item = pricing.find(p => p.duration === duration && p.audio_enabled === generateAudio);
    return item ? item.price : 0;
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const clearImage = () => {
    setImageFile(null);
    setImagePreview('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!imageFile) {
      alert('Silakan upload gambar terlebih dahulu');
      return;
    }

    const creditCost = getCreditCost();
    if (currentCredits < creditCost) {
      alert('Kredit tidak cukup!');
      return;
    }

    setLoading(true);
    try {
      const fileExt = imageFile.name.split('.').pop();
      const fileName = `${user.id}/${Date.now()}.${fileExt}`;

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('images')
        .upload(fileName, imageFile, {
          cacheControl: '3600',
          upsert: false
        });

      if (uploadError) {
        throw new Error('Gagal upload gambar: ' + uploadError.message);
      }

      const { data: urlData } = supabase.storage
        .from('images')
        .getPublicUrl(fileName);

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-video`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
          },
          body: JSON.stringify({
            userId: user.id,
            modelType: 'kling',
            modelVersion: 'v2.6',
            variant: 'image-to-video',
            prompt,
            imageUrl: urlData.publicUrl,
            duration,
            generateAudio,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Gagal generate video');
      }

      alert(result.message || 'Video sedang diproses. Silakan cek riwayat dalam beberapa saat.');
      setPrompt('');
      clearImage();
      onGenerate();
    } catch (err) {
      console.error('Error:', err);
      alert(err instanceof Error ? err.message : 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-lg p-6">
      <h2 className="text-xl font-bold text-gray-800 mb-6">Kling v2.6 - Image to Video</h2>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Prompt Text
          </label>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Deskripsikan gerakan atau animasi yang ingin ditambahkan..."
            rows={4}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Upload Gambar
          </label>
          {imagePreview ? (
            <div className="relative">
              <img
                src={imagePreview}
                alt="Preview"
                className="w-full h-48 object-cover rounded-lg"
              />
              <button
                type="button"
                onClick={clearImage}
                className="absolute top-2 right-2 bg-red-600 hover:bg-red-700 text-white p-2 rounded-full transition-colors"
              >
                <ImageIcon className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <label className="flex flex-col items-center justify-center w-full h-48 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-blue-500 transition-colors">
              <ImageIcon className="w-12 h-12 text-gray-400 mb-2" />
              <span className="text-sm text-gray-600">Klik untuk upload gambar</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="hidden"
              />
            </label>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Durasi
            </label>
            <select
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value={5}>5 detik</option>
              <option value={10}>10 detik</option>
            </select>
          </div>

          <div className="flex items-end">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={generateAudio}
                onChange={(e) => setGenerateAudio(e.target.checked)}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
              />
              <span className="text-sm font-medium text-gray-700">Generate Audio</span>
            </label>
          </div>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex justify-between text-sm">
            <span className="text-gray-700">Biaya Generate:</span>
            <span className="font-semibold text-blue-600">{getCreditCost()} credits</span>
          </div>
          <div className="flex justify-between text-sm mt-1">
            <span className="text-gray-700">Sisa Kredit Setelah Generate:</span>
            <span className="font-semibold text-gray-800">{(currentCredits - getCreditCost()).toFixed(2)} credits</span>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading || currentCredits < getCreditCost() || !imageFile}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-4 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <Loader className="w-5 h-5 animate-spin" />
              Generating...
            </>
          ) : (
            <>
              <Video className="w-5 h-5" />
              Generate Video
            </>
          )}
        </button>
      </form>
    </div>
  );
}
