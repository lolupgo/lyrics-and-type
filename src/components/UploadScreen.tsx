import React, { useState, useRef } from 'react';
import { UploadCloud, Loader2, Music } from 'lucide-react';
import { motion } from 'motion/react';
import { LyricLine } from '../types';

interface UploadScreenProps {
  onReady: (lyrics: LyricLine[], audioUrl: string) => void;
}

export function UploadScreen({ onReady }: UploadScreenProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('audio/')) {
        setError("Please select a valid audio file (mp3, wav).");
        return;
    }

    try {
      setIsUploading(true);
      setError(null);
      
      const formData = new FormData();
      formData.append('song', file);

      const res = await fetch('/api/transcribe', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to analyze song');
      }

      // We have the lyrics, now create a local URL for the audio
      const audioUrl = URL.createObjectURL(file);
      onReady(data.lyrics, audioUrl);

    } catch (err: any) {
      console.error(err);
      setError(err.message || 'An error occurred while analyzing the song.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] w-full max-w-2xl mx-auto px-6">
      <motion.div 
        initial={{ opacity: 0, y: 20 }} 
        animate={{ opacity: 1, y: 0 }}
        className="w-full"
      >
        <h1 className="text-4xl md:text-5xl font-mono tracking-tight font-bold text-[#d1d0c5] mb-4 text-center">
          LyricType
        </h1>
        <p className="text-[#646669] font-mono text-center mb-12">
          Upload an audio track. We'll generate lyrics and let you type along in sync.
        </p>

        <div 
          onClick={() => !isUploading && fileInputRef.current?.click()}
          className={`
            border-2 border-dashed border-[#646669] rounded-2xl p-12 flex flex-col items-center justify-center
            transition-all duration-300 group cursor-pointer
            ${isUploading ? 'opacity-50 cursor-not-allowed' : 'hover:border-[#d1d0c5] hover:bg-[#2c2e31]/20'}
          `}
        >
          {isUploading ? (
            <Loader2 className="w-12 h-12 text-[#e2b714] animate-spin mb-4" />
          ) : (
            <UploadCloud className="w-12 h-12 text-[#646669] group-hover:text-[#d1d0c5] transition-colors mb-4" />
          )}
          
          <h3 className="text-xl font-mono text-[#d1d0c5] mb-2">
            {isUploading ? 'Analyzing song & extracting lyrics...' : 'Click to Browse or Drag Audio'}
          </h3>
          <p className="text-[#646669] font-mono text-sm max-w-sm text-center">
            {isUploading ? 'This takes about 10-20 seconds depending on the song length.' : 'Supports MP3, WAV, M4A up to 25MB.'}
          </p>

          <input 
            type="file" 
            ref={fileInputRef}
            onChange={handleFileChange}
            accept="audio/*" 
            className="hidden" 
          />
        </div>

        {error && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} 
            className="mt-6 text-[#ca4754] font-mono text-center bg-[#ca4754]/10 py-3 rounded-lg border border-[#ca4754]/20"
          >
            {error}
          </motion.div>
        )}
      </motion.div>
    </div>
  );
}
