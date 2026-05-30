import { useState } from 'react';
import { UploadScreen } from './components/UploadScreen';
import { TypingView } from './components/TypingView';
import { LyricLine } from './types';
import { Headphones, Pause, SkipForward } from 'lucide-react';

export default function App() {
  const [lyrics, setLyrics] = useState<LyricLine[] | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [syncMode, setSyncMode] = useState<'pause' | 'skip'>('pause');

  const handleReady = (newLyrics: LyricLine[], url: string) => {
    setLyrics(newLyrics);
    setAudioUrl(url);
  };

  const handleRestart = () => {
    setLyrics(null);
    setAudioUrl(null);
  };

  return (
    <div className="min-h-screen bg-[#323437] text-[#d1d0c5] flex flex-col font-mono selection:bg-[#e2b714] selection:text-[#323437] p-10">
      <header className="flex justify-between items-center mb-16 mx-auto w-full max-w-5xl">
        <div className="flex items-center gap-8">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-[#e2b714] text-[#323437] rounded-sm flex items-center justify-center font-bold">
              <Headphones className="w-5 h-5" strokeWidth={2.5} />
            </div>
            <span className="text-2xl font-bold tracking-tight text-[#e2b714]">lyrictype</span>
          </div>
        </div>

        <nav className="flex gap-6 text-[#646669] text-sm font-mono tracking-wide">
          <button 
            onClick={() => setSyncMode(prev => prev === 'pause' ? 'skip' : 'pause')}
            className="flex items-center gap-2 hover:text-[#d1d0c5] transition-colors"
            title="What happens when you type slower than the song"
          >
            {syncMode === 'pause' ? (
              <>
                <Pause className="w-4 h-4" />
                <span>Wait For User</span>
              </>
            ) : (
              <>
                <SkipForward className="w-4 h-4" />
                <span>Auto-Skip</span>
              </>
            )}
          </button>
        </nav>
      </header>

      <main className="flex-1 flex items-center justify-center">
        {(!lyrics || !audioUrl) ? (
          <UploadScreen onReady={handleReady} />
        ) : (
          <TypingView 
            lyrics={lyrics} 
            audioUrl={audioUrl} 
            onRestart={handleRestart}
            syncMode={syncMode}
          />
        )}
      </main>
      
      <footer className="p-6 text-center font-mono text-sm text-[#646669]">
        <p>Use headphones for the best experience. Press Space to jump to next word.</p>
      </footer>
    </div>
  );
}
