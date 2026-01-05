import { useState, useEffect } from 'react';
import { Video, Loader, Image as ImageIcon } from 'lucide-react';
import { User, CreditPricing } from '../../types';
import { supabase } from '../../lib/supabase';

interface Kling25ImageToVideoProProps {
  user: User;
  currentCredits: number;
  onGenerate: () => void;
  reusedPrompt?: string | null;
  onPromptUsed?: () => void;
}

export default function Kling25ImageToVideoPro({ user, currentCredits, onGenerate, reusedPrompt, onPromptUsed }: Kling25ImageToVideoProProps) {
  const [prompt, setPrompt] = useState('');
  const [duration, setDuration] = useState(5);
  const [imageFile1, setImageFile1] = useState<File | null>(null);
  const [imageFile2, setImageFile2] = useState<File | null>(null);
  const [imagePreview1, setImagePreview1] = useState<string>('');
  const [imagePreview2, setImagePreview2] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [pricing, setPricing] = useState<CreditPricing[]>([]);

  useEffect(() => {
    const loadPricing = async () => {
      const { data } = await supabase
        .from('credit_pricing')
        .select('*')
        .eq('model_type', 'kling')
        .eq('model_version', 'v2.5-turbo')
        .eq('variant', 'image-to-video-pro')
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
    const item = pricing.find(p => p.duration === duration);
    return item ? item.price : 0;
  };

  const handleImageChange1 = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile1(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview1(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleImageChange2 = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile2(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview2(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const clearImage1 = () => {
    setImageFile1(null);
    setImagePreview1('');
  };

  const clearImage2 = () => {
    setImageFile2(null);
    setImagePreview2('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!imageFile1) {
      alert('Silakan upload gambar pertama terlebih dahulu');
      return;
    }

    const creditCost = getCreditCost();
    if (currentCredits < creditCost) {
      alert('Kredit tidak cukup!');
      return;
    }

    setLoading(true);
    try {
      let imageUrl1 = null;
      let imageUrl2 = null;

      const fileExt1 = imageFile1.name.split('.').pop();
      const fileName1 = `${user.id}/${Date.now()}.${fileExt1}`;

      const { error: uploadError1 } = await supabase.storage
        .from('images')
        .upload(fileName1, imageFile1, {
          cacheControl: '3600',
          upsert: false
        });

      if (uploadError1) {
        throw new Error('Gagal upload gambar pertama: ' + uploadError1.message);
      }

      const { data: urlData1 } = supabase.storage
        .from('images')
        .getPublicUrl(fileName1);

      imageUrl1 = urlData1.publicUrl;

      if (imageFile2) {
        const fileExt2 = imageFile2.name.split('.').pop();
        const fileName2 = `${user.id}/${Date.now()}_2.${fileExt2}`;

        const { error: uploadError2 } = await supabase.storage
          .from('images')
          .upload(fileName2, imageFile2, {
            cacheControl: '3600',
            upsert: false
          });

        if (uploadError2) {
          throw new Error('Gagal upload gambar kedua: ' + uploadError2.message);
        }

        const { data: urlData2 } = supabase.storage
          .from('images')
          .getPublicUrl(fileName2);

        imageUrl2 = urlData2.publicUrl;
        console.log('End frame uploaded:', imageUrl2);
      }

      const requestBody = {
        userId: user.id,
        modelType: 'kling',
        modelVersion: 'v2.5-turbo',
        variant: 'image-to-video-pro',
        prompt,
        imageUrl: imageUrl1,
        imageUrl2,
        duration,
      };

      console.log('Sending request with:', requestBody);

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-video`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
          },
          body: JSON.stringify(requestBody),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Gagal generate video');
      }

      alert(result.message || 'Video sedang diproses. Silakan cek riwayat dalam beberapa saat.');
      setPrompt('');
      clearImage1();
      clearImage2();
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
      <h2 className="text-xl font-bold text-gray-800 mb-6">Kling v2.5 Turbo - Image to Video Pro</h2>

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

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Upload Gambar (Start Frame)
            </label>
            {imagePreview1 ? (
              <div className="relative">
                <img
                  src={imagePreview1}
                  alt="Preview 1"
                  className="w-full h-40 object-cover rounded-lg"
                />
                <button
                  type="button"
                  onClick={clearImage1}
                  className="absolute top-2 right-2 bg-red-600 hover:bg-red-700 text-white p-2 rounded-full transition-colors"
                >
                  <ImageIcon className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center w-full h-40 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-blue-500 transition-colors">
                <ImageIcon className="w-8 h-8 text-gray-400 mb-2" />
                <span className="text-sm text-gray-600">Klik untuk upload start frame</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange1}
                  className="hidden"
                />
              </label>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Upload Gambar 2 (End Frame - Optional)
            </label>
            {imagePreview2 ? (
              <div className="relative">
                <img
                  src={imagePreview2}
                  alt="Preview 2"
                  className="w-full h-40 object-cover rounded-lg"
                />
                <button
                  type="button"
                  onClick={clearImage2}
                  className="absolute top-2 right-2 bg-red-600 hover:bg-red-700 text-white p-2 rounded-full transition-colors"
                >
                  <ImageIcon className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center w-full h-40 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-blue-500 transition-colors">
                <ImageIcon className="w-8 h-8 text-gray-400 mb-2" />
                <span className="text-sm text-gray-600">Klik untuk upload end frame</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange2}
                  className="hidden"
                />
              </label>
            )}
          </div>
        </div>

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
          disabled={loading || currentCredits < getCreditCost() || !imageFile1}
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
