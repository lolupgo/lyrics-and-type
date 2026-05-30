import { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { LyricLine } from '../types';
import { RotateCcw } from 'lucide-react';

interface TypingViewProps {
  lyrics: LyricLine[];
  audioUrl: string;
  onRestart: () => void;
  syncMode: 'pause' | 'skip';
}

interface WordState {
  original: string;
  typed: string;
  lineIdx: number;
}

export function TypingView({ lyrics, audioUrl, onRestart, syncMode }: TypingViewProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  
  const [words, setWords] = useState<WordState[]>([]);
  const [currentWordIdx, setCurrentWordIdx] = useState(0);
  const [currentInput, setCurrentInput] = useState("");
  const [hasStarted, setHasStarted] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isWaitingForUser, setIsWaitingForUser] = useState(false);
  const [activeLineIdx, setActiveLineIdx] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const activeWordRef = useRef<HTMLDivElement>(null);

  // Initialize words
  useEffect(() => {
    let newWords: WordState[] = [];
    lyrics.forEach((line, lineIdx) => {
      const lineWords = line.text.trim().split(/\s+/);
      lineWords.forEach(w => {
        if (w) newWords.push({ original: w, typed: "", lineIdx });
      });
    });
    setWords(newWords);
    setCurrentWordIdx(0);
    setCurrentInput("");
    setHasStarted(false);
    setIsPaused(false);
    setIsWaitingForUser(false);
    setIsFinished(false);
    setActiveLineIdx(0);
    setCurrentTime(0);
  }, [lyrics]);

  const [progress, setProgress] = useState(0);

  // Audio time update for highlighting the active line
  const handleTimeUpdate = () => {
    if (!audioRef.current) return;
    const time = audioRef.current.currentTime;
    setCurrentTime(time);
    const duration = audioRef.current.duration || 1;
    setProgress((time / duration) * 100);
    
    // Find the last line that starts before or at current time
    let newActiveIdx = 0;
    for (let i = lyrics.length - 1; i >= 0; i--) {
      if (lyrics[i].time <= time) {
        newActiveIdx = i;
        break;
      }
    }
    setActiveLineIdx(newActiveIdx);
  };

  useEffect(() => {
    if (!audioRef.current) {
      audioRef.current = new Audio(audioUrl);
      audioRef.current.addEventListener('timeupdate', handleTimeUpdate);
      audioRef.current.addEventListener('ended', () => setIsFinished(true));
    }
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeEventListener('timeupdate', handleTimeUpdate);
        audioRef.current = null;
      }
    };
  }, [audioUrl, lyrics]);

  useEffect(() => {
    // Keep active word in view
    if (activeWordRef.current && containerRef.current) {
      const container = containerRef.current;
      const el = activeWordRef.current;
      
      const containerRect = container.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();

      // If the word is going out of the middle of the container, scroll down
      const offset = elRect.top - containerRect.top;
      if (offset > containerRect.height * 0.6) {
         container.scrollBy({ top: 32, behavior: 'smooth' }); // approximate line height
      } else if (offset < 0) {
         container.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  }, [currentWordIdx, currentInput]);

  useEffect(() => {
    if (!hasStarted || isFinished || isPaused || words.length === 0) return;

    const userLineIdx = words[currentWordIdx]?.lineIdx ?? 0;

    if (activeLineIdx > userLineIdx) {
      if (syncMode === 'pause') {
         if (!isWaitingForUser) {
           setIsWaitingForUser(true);
           audioRef.current?.pause();
         }
      } else if (syncMode === 'skip') {
         // Auto skip to the activeLineIdx
         const targetIdx = words.findIndex(w => w.lineIdx === activeLineIdx);
         if (targetIdx !== -1 && targetIdx > currentWordIdx) {
            setWords(ws => {
               const newWs = [...ws];
               for (let i = currentWordIdx; i < targetIdx; i++) {
                  if (!newWs[i].typed) {
                     // Fill with underscores to indicate missed/wrong
                     newWs[i] = { ...newWs[i], typed: "_".repeat(newWs[i].original.length) };
                  }
               }
               return newWs;
            });
            setCurrentWordIdx(targetIdx);
            setCurrentInput("");
         }
      }
    } else if (activeLineIdx <= userLineIdx && isWaitingForUser) {
      setIsWaitingForUser(false);
      audioRef.current?.play().catch(e => console.error("Audio resume failed", e));
    }
  }, [activeLineIdx, currentWordIdx, syncMode, hasStarted, isFinished, isPaused, words, isWaitingForUser]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isFinished) return;

      if (e.key === 'Escape') {
        if (isPaused) {
          setIsPaused(false);
          audioRef.current?.play().catch(err => console.error("Audio playback failed", err));
        } else if (hasStarted) {
          setIsPaused(true);
          audioRef.current?.pause();
        }
        return;
      }

      if (isPaused) return;

      // Ignore modifiers
      if (e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta' || e.key === 'Tab') return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (!hasStarted) {
        setHasStarted(true);
        audioRef.current?.play().catch(err => console.error("Audio playback failed", err));
      }

      if (e.key === 'Backspace') {
        setCurrentInput(prev => {
          if (prev.length > 0) return prev.slice(0, -1);
          
          // Move to previous word if current input is empty
          if (currentWordIdx > 0) {
            setCurrentWordIdx(currentWordIdx - 1);
            const prevWord = words[currentWordIdx - 1];
            
            // Revert typed status
            setWords(ws => {
              const newWs = [...ws];
              newWs[currentWordIdx - 1] = { ...newWs[currentWordIdx - 1], typed: "" };
              return newWs;
            });
            
            return prevWord.typed;
          }
          return prev;
        });
      } else if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        
        // Move to next word if we typed something
        if (currentInput.length > 0 || words[currentWordIdx]?.original.length === 0) {
          setWords(ws => {
            const newWs = [...ws];
            newWs[currentWordIdx] = { ...newWs[currentWordIdx], typed: currentInput };
            return newWs;
          });
          setCurrentInput("");
          setCurrentWordIdx(prev => {
             const next = prev + 1;
             if (next >= words.length) {
               setIsFinished(true);
               audioRef.current?.pause();
             }
             return next;
          });
        }
      } else if (e.key.length === 1) { // Normal printable character
        setCurrentInput(prev => prev + e.key);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentInput, currentWordIdx, hasStarted, isPaused, isFinished, words]);

  // Group words into lines for rendering
  const linesToRender: { lineIdx: number, words: { word: WordState, idx: number }[] }[] = [];
  let currentGroup = -1;
  let currentArr: any[] = [];
  words.forEach((w, i) => {
    if (w.lineIdx !== currentGroup) {
      if (currentGroup !== -1) {
         linesToRender.push({ lineIdx: currentGroup, words: currentArr });
      }
      currentGroup = w.lineIdx;
      currentArr = [];
    }
    currentArr.push({ word: w, idx: i });
  });
  if (currentArr.length > 0) {
    linesToRender.push({ lineIdx: currentGroup, words: currentArr });
  }

  // Calculate WPM and Accuracy if finished
  let correctChars = 0;
  let totalTypedChars = 0;
  
  if (isFinished) {
    words.forEach(w => {
       const typed = w.typed;
       const orig = w.original;
       for (let i = 0; i < Math.max(typed.length, orig.length); i++) {
         if (typed[i] === orig[i]) correctChars++;
         if (typed[i] !== undefined) totalTypedChars++;
       }
    });
  }
  
  const accuracy = totalTypedChars === 0 ? 0 : Math.round((correctChars / totalTypedChars) * 100);
  const timeElapsed = audioRef.current ? audioRef.current.currentTime : 1;
  const wpm = timeElapsed === 0 ? 0 : Math.round((correctChars / 5) / (timeElapsed / 60));

  return (
    <div className="w-full max-w-4xl mx-auto px-6 h-[80vh] flex flex-col justify-center relative">
      {!hasStarted && !isFinished && (
         <div className="absolute top-10 left-1/2 -translate-x-1/2 text-[#646669] font-mono text-sm tracking-wide">
           Start typing to play music
         </div>
      )}
      
      {isFinished ? (
         <motion.div 
           initial={{ opacity: 0, scale: 0.9 }} 
           animate={{ opacity: 1, scale: 1 }}
           className="flex flex-col items-center justify-center space-y-6"
         >
           <h2 className="text-[#e2b714] text-sm font-mono font-bold uppercase tracking-widest mb-6">Song Completed</h2>
           <div className="grid grid-cols-2 gap-10">
             <div className="flex flex-col text-center">
               <span className="text-[#646669] text-sm uppercase tracking-wider mb-2">wpm</span>
               <span className="text-5xl font-mono text-[#e2b714] font-bold">{wpm}</span>
             </div>
             <div className="flex flex-col text-center">
               <span className="text-[#646669] text-sm uppercase tracking-wider mb-2">accuracy</span>
               <span className="text-5xl font-mono text-[#e2b714] font-bold">{accuracy}%</span>
             </div>
           </div>
           
           <button 
             onClick={onRestart}
             className="mt-8 flex items-center gap-2 px-6 py-3 border border-[#646669] text-[#d1d0c5] rounded hover:bg-[#d1d0c5] hover:text-[#323437] transition font-mono"
           >
             <RotateCcw className="w-4 h-4" /> Try another song
           </button>
         </motion.div>
      ) : (
        <div 
          ref={containerRef} 
          className="w-full h-full max-h-[50vh] overflow-hidden font-mono tracking-wide relative"
        >
          {/* Scroll fade effect at top and bottom */}
          <div className="absolute top-0 left-0 right-0 h-10 bg-gradient-to-b from-[#323437] to-transparent z-10 pointer-events-none" />
          <div className="absolute bottom-0 left-0 right-0 h-10 bg-gradient-to-t from-[#323437] to-transparent z-10 pointer-events-none" />
          
          <div className="flex flex-col gap-4 py-[20vh] px-4">
            {linesToRender.map((lineObj) => {
              const isLineActiveSong = lineObj.lineIdx === activeLineIdx;

              let sungCharsInLine = 0;
              if (isLineActiveSong) {
                const lineStartTime = lyrics[lineObj.lineIdx].time;
                const nextLineTime = lyrics[lineObj.lineIdx + 1]?.time || ((audioRef.current?.duration || 0) || lineStartTime + 5);
                const lineDuration = Math.max(0.1, nextLineTime - lineStartTime);
                const timeInLine = Math.max(0, currentTime - lineStartTime);
                const lineText = lineObj.words.map(w => w.word.original).join(' ');
                sungCharsInLine = Math.floor((timeInLine / lineDuration) * lineText.length);
              }

              let charOffset = 0;

              return (
                <div 
                  key={lineObj.lineIdx} 
                  className={`flex flex-wrap transition-opacity duration-300 ${
                    isLineActiveSong ? 'text-5xl leading-tight opacity-100' : 'text-3xl leading-relaxed opacity-40'
                  }`}
                >
                  {lineObj.words.map(({ word, idx }) => {
                    const isCurrentWord = idx === currentWordIdx;
                    const isPastWord = idx < currentWordIdx;

                    const wordStartCharIdx = charOffset;
                    charOffset += word.original.length + 1; // 1 for space

                    const isSongCursorHere = isLineActiveSong && sungCharsInLine >= wordStartCharIdx && sungCharsInLine <= wordStartCharIdx + word.original.length;
                    const songCursorPos = Math.max(0, Math.min(word.original.length, sungCharsInLine - wordStartCharIdx));

                    let wordContent = null;

                    if (isPastWord) {
                      // Render fully typed word
                      wordContent = (
                        <>
                          {word.original.split('').map((char, cIdx) => (
                            <span 
                              key={cIdx} 
                              className={word.typed[cIdx] === char ? 'text-[#d1d0c5]' : 'text-[#ca4754] bg-[#ca4754]/10'}
                            >
                              {word.typed[cIdx] !== char ? word.typed[cIdx] || '_' : char}
                            </span>
                          ))}
                          {word.typed.length > word.original.length && (
                             <span className="text-[#ca4754] text-opacity-80">
                               {word.typed.slice(word.original.length)}
                             </span>
                          )}
                        </>
                      );
                    } else if (isCurrentWord) {
                      // Render word currently being typed
                      wordContent = (
                        <>
                          {word.original.split('').map((char, cIdx) => {
                            const isTyped = cIdx < currentInput.length;
                            const isCorrect = isTyped && currentInput[cIdx] === char;
                            const isWrong = isTyped && currentInput[cIdx] !== char;
                            
                            return (
                              <span 
                                key={cIdx} 
                                className={`
                                  ${isWrong ? 'text-[#ca4754] bg-[#ca4754]/10' : ''}
                                  ${isCorrect ? 'text-[#d1d0c5]' : ''}
                                  ${!isTyped ? 'text-[#646669]' : ''}
                                `}
                              >
                                {isWrong ? currentInput[cIdx] : char}
                              </span>
                            );
                          })}
                          {currentInput.length > word.original.length && (
                             <span className="text-[#ca4754] text-opacity-80">
                               {currentInput.slice(word.original.length)}
                             </span>
                          )}
                        </>
                      );
                    } else {
                      // Render future word
                      wordContent = (
                        <span className="text-[#646669]">
                          {word.original}
                        </span>
                      );
                    }

                    return (
                      <div 
                        key={idx} 
                        ref={isCurrentWord ? activeWordRef : null}
                        className={`relative rounded mr-4 ${isCurrentWord ? 'bg-[#2c2e31]/50 px-1 -mx-1' : ''}`}
                      >
                        {wordContent}
                        {isSongCursorHere && (
                          <motion.span 
                            className="absolute bg-[#646669] w-[2px] h-[80%] bottom-[10%] left-0 opacity-40"
                            initial={false}
                            animate={{ left: `calc(${songCursorPos}ch + ${songCursorPos > 0 ? '1px' : '0px'})` }}
                            transition={{ type: 'tween', duration: 0.1, ease: 'linear' }}
                          />
                        )}
                        {isCurrentWord && (
                          <motion.span 
                            className="absolute bg-[#e2b714] w-[2px] h-[80%] bottom-[10%] left-0"
                            initial={false}
                            animate={{ left: `calc(${currentInput.length}ch + ${currentInput.length > 0 ? '1px' : '0px'})` }}
                            transition={{ type: 'tween', duration: 0.08, ease: 'easeOut' }}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {isPaused && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#323437]/50 backdrop-blur-sm pointer-events-none">
              <div className="text-[#e2b714] font-mono text-2xl tracking-widest font-bold uppercase py-2 px-6 border-2 border-[#e2b714] rounded">
                Paused
              </div>
            </div>
          )}

          {isWaitingForUser && !isPaused && (
            <div className="absolute top-10 right-10 z-20 flex items-center justify-center gap-2 bg-[#2c2e31]/80 backdrop-blur-sm border border-[#e2b714]/20 text-[#e2b714] px-4 py-2 rounded-full font-mono text-sm tracking-widest uppercase animate-pulse">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              <span>Waiting</span>
            </div>
          )}

          {!isFinished && hasStarted && (
            <div className="absolute bottom-4 left-0 w-full h-1 bg-[#2c2e31] rounded-full relative">
              <div className="w-full h-full rounded-full overflow-hidden relative">
                <motion.div 
                  className="absolute top-0 left-0 h-full bg-[#e2b714] shadow-[0_0_10px_rgba(226,183,20,0.5)] z-10" 
                  style={{ width: `${progress}%` }} 
                  transition={{ duration: 0.1, ease: 'linear' }}
                />
                {lyrics.map((line, idx) => {
                  const dur = audioRef.current?.duration || 1;
                  if (dur <= 1) return null;
                  const leftPct = (line.time / dur) * 100;
                  return (
                    <div 
                      key={idx}
                      className="absolute top-0 h-full w-[2px] bg-[#323437] z-20"
                      style={{ left: `${leftPct}%` }}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
