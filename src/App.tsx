/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useMemo, ReactNode } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BookOpen, 
  Brain, 
  RotateCcw, 
  ChevronRight, 
  Eye, 
  EyeOff, 
  Search, 
  Sparkles,
  RefreshCw,
  Trophy,
  History as HistoryIcon,
  Image as ImageIcon,
  Lightbulb,
  Clock,
  Trash2,
  Volume2,
  VolumeX,
  Sun,
  Moon,
  Coffee
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { cn } from './lib/utils';
import { Verse, PracticeMode, MemoryAid, HistoryItem } from './types';
import { getVerseMemoryAid, suggestVerses, getRelatedVerses, generateQuizOptions, generateVerseImage } from './services/geminiService';

const INITIAL_VERSES: Verse[] = [
  { 
    id: '1', 
    reference: 'Salmos 23:1', 
    text: 'O Senhor é o meu pastor; nada me faltará.', 
    category: 'Conforto' 
  },
  { 
    id: '2', 
    reference: 'João 3:16', 
    text: 'Porque Deus amou o mundo de tal maneira que deu o seu Filho unigênito, para que todo aquele que nele crê não pereça, mas tenha a vida eterna.', 
    category: 'Salvação' 
  },
  { 
    id: '3', 
    reference: 'Filipenses 4:13', 
    text: 'Posso todas as coisas naquele que me fortalece.', 
    category: 'Força' 
  }
];

export default function App() {
  const [verses, setVerses] = useState<Verse[]>(INITIAL_VERSES);
  const [selectedVerse, setSelectedVerse] = useState<Verse | null>(null);
  const [mode, setMode] = useState<PracticeMode>('reading');
  const [maskLevel, setMaskLevel] = useState(0);
  const [memoryAid, setMemoryAid] = useState<MemoryAid | null>(null);
  const [isLoadingAid, setIsLoadingAid] = useState(false);
  const [relatedVerses, setRelatedVerses] = useState<Verse[]>([]);
  const [isLoadingRelated, setIsLoadingRelated] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>(() => {
    const saved = localStorage.getItem('bible-memory-history');
    return saved ? JSON.parse(saved) : [];
  });
  const [sidebarTab, setSidebarTab] = useState<'journey' | 'history'>('journey');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [quizOptions, setQuizOptions] = useState<string[]>([]);
  const [isLoadingQuiz, setIsLoadingQuiz] = useState(false);
  const [quizFeedback, setQuizFeedback] = useState<'correct' | 'wrong' | null>(null);
  const [verseImages, setVerseImages] = useState<Record<string, string>>(() => {
    const saved = localStorage.getItem('bible-memory-images');
    return saved ? JSON.parse(saved) : {};
  });
  const [isLoadingImage, setIsLoadingImage] = useState(false);
  const [verseProgress, setVerseProgress] = useState<Record<string, { maskLevel: number, mode: PracticeMode }>>(() => {
    const saved = localStorage.getItem('bible-memory-progress');
    return saved ? JSON.parse(saved) : {};
  });
  const [theme, setTheme] = useState<'dark' | 'light' | 'sepia'>(() => {
    return (localStorage.getItem('bible-memory-theme') as any) || 'dark';
  });

  useEffect(() => {
    localStorage.setItem('bible-memory-history', JSON.stringify(history));
  }, [history]);

  useEffect(() => {
    localStorage.setItem('bible-memory-progress', JSON.stringify(verseProgress));
  }, [verseProgress]);

  useEffect(() => {
    localStorage.setItem('bible-memory-theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('bible-memory-images', JSON.stringify(verseImages));
  }, [verseImages]);

  useEffect(() => {
    return () => {
      window.speechSynthesis.cancel();
    };
  }, []);

  const stopSpeaking = () => {
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  };

  const speak = (text: string) => {
    if (isSpeaking) {
      stopSpeaking();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    
    // Try to find a good Portuguese voice
    const voices = window.speechSynthesis.getVoices();
    const ptVoice = voices.find(v => v.lang.startsWith('pt')) || voices[0];
    if (ptVoice) utterance.voice = ptVoice;
    
    utterance.lang = 'pt-BR';
    utterance.rate = 0.85; // Slightly slower for memorization clarity
    utterance.pitch = 1.0;
    
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  // Split text into words for masking mode
  const words = useMemo(() => {
    if (!selectedVerse) return [];
    return selectedVerse.text.split(' ');
  }, [selectedVerse]);

  // Handle search with Gemini
  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    try {
      const results = await suggestVerses(searchQuery);
      setVerses(results);
    } catch (error) {
      console.error("Search error:", error);
    } finally {
      setIsSearching(false);
    }
  };

  // Generate Memory Aid
  const loadMemoryAid = async (verse: Verse) => {
    setIsLoadingAid(true);
    setMemoryAid(null);
    try {
      const aid = await getVerseMemoryAid(verse);
      setMemoryAid(aid);
      
      // Auto-generate image if not exists
      if (!verseImages[verse.id]) {
        generateImage(verse, aid);
      }
    } catch (error) {
      console.error("Memory aid error:", error);
    } finally {
      setIsLoadingAid(false);
    }
  };

  const generateImage = async (verse: Verse, aid: MemoryAid) => {
    setIsLoadingImage(true);
    try {
      const url = await generateVerseImage(verse, aid);
      setVerseImages(prev => ({ ...prev, [verse.id]: url }));
    } catch (error) {
      console.error("Image generation error:", error);
    } finally {
      setIsLoadingImage(false);
    }
  };

  const loadRelatedVerses = async (verse: Verse) => {
    setIsLoadingRelated(true);
    setRelatedVerses([]);
    try {
      const related = await getRelatedVerses(verse);
      setRelatedVerses(related);
    } catch (error) {
      console.error("Related verses error:", error);
    } finally {
      setIsLoadingRelated(false);
    }
  };

  const loadQuizOptions = async (verse: Verse) => {
    setIsLoadingQuiz(true);
    setQuizOptions([]);
    setQuizFeedback(null);
    try {
      const incorrect = await generateQuizOptions(verse);
      const allOptions = [...incorrect, verse.text].sort(() => Math.random() - 0.5);
      setQuizOptions(allOptions);
    } catch (error) {
      console.error("Quiz options error:", error);
    } finally {
      setIsLoadingQuiz(false);
    }
  };

  useEffect(() => {
    if (selectedVerse) {
      const saved = verseProgress[selectedVerse.id];
      if (saved) {
        setMode(saved.mode);
        setMaskLevel(saved.maskLevel);
      } else {
        setMode('reading');
        setMaskLevel(0);
      }
      loadMemoryAid(selectedVerse);
      loadRelatedVerses(selectedVerse);
      stopSpeaking();
      setQuizFeedback(null);
    }
  }, [selectedVerse]);

  useEffect(() => {
    if (selectedVerse) {
      setVerseProgress(prev => ({
        ...prev,
        [selectedVerse.id]: { maskLevel, mode }
      }));
    }
  }, [maskLevel, mode, selectedVerse]);

  useEffect(() => {
    if (selectedVerse && mode === 'quiz') {
      loadQuizOptions(selectedVerse);
    }
  }, [mode, selectedVerse]);

  // Celebrate completion
  const handleComplete = (isMaskingStep?: boolean) => {
    if (!selectedVerse) return;

    if (isMaskingStep) {
      // Subtle sparkle for intermediate mask levels
      confetti({
        particleCount: 40,
        spread: 50,
        origin: { y: 0.7 },
        colors: ['#FFD700', '#FFFFFF'],
        ticks: 200,
        gravity: 1.2,
        scalar: 0.7
      });
      return;
    }

    confetti({
      particleCount: 150,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#FFD700', '#F7FAFC', '#B8860B']
    });

    const newItem: HistoryItem = {
      id: Math.random().toString(36).substr(2, 9),
      verseId: selectedVerse.id,
      reference: selectedVerse.reference,
      timestamp: Date.now(),
      mode: mode
    };

    setHistory(prev => [newItem, ...prev].slice(0, 50));
  };

  const clearHistory = () => {
    setHistory([]);
  };

  const renderVerseContent = () => {
    if (!selectedVerse) return null;

    if (mode === 'reading') {
      return (
        <motion.p 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-3xl md:text-4xl text-center bible-text leading-relaxed glow-text"
        >
          {selectedVerse.text}
        </motion.p>
      );
    }

    if (mode === 'masking') {
      return (
        <div className="flex flex-wrap justify-center gap-x-2 gap-y-3 px-4">
          {words.map((word, idx) => {
            const isMasked = (idx * 13) % 10 < maskLevel;
            return (
              <motion.span
                key={idx}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ 
                  opacity: isMasked ? 0.1 : 1,
                  scale: 1,
                  filter: isMasked ? 'blur(4px)' : 'none'
                }}
                className={cn(
                  "text-3xl md:text-4xl bible-text transition-all duration-500",
                  !isMasked && "glow-text"
                )}
              >
                {word}
              </motion.span>
            );
          })}
        </div>
      );
    }

    if (mode === 'initials') {
      return (
        <div className="flex flex-wrap justify-center gap-x-2 gap-y-3 px-4">
          {words.map((word, idx) => {
            const firstLetter = word[0]?.toUpperCase();
            const rest = word.slice(1).replace(/[a-zA-Záàâãéèêíïóôõöúç]/g, '_');
            return (
              <motion.span
                key={idx}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-3xl md:text-4xl bible-text font-medium tracking-widest text-white/90"
              >
                {firstLetter}{rest}
              </motion.span>
            );
          })}
        </div>
      );
    }

    if (mode === 'quiz') {
      return (
        <div className="w-full max-w-2xl mx-auto space-y-6">
          <div className="flex flex-col items-center gap-4">
             {isLoadingQuiz ? (
               <div className="flex flex-col gap-4 w-full">
                 {[1, 2, 3, 4].map(i => (
                   <div key={i} className="h-16 w-full bg-white/5 rounded-2xl animate-pulse" />
                 ))}
               </div>
             ) : (
               <div className="grid grid-cols-1 gap-3 w-full">
                 {quizOptions.map((opt, i) => (
                   <button
                    key={i}
                    disabled={quizFeedback !== null}
                    onClick={() => {
                      if (opt === selectedVerse.text) {
                        setQuizFeedback('correct');
                        handleComplete();
                      } else {
                        setQuizFeedback('wrong');
                      }
                    }}
                    className={cn(
                      "p-5 rounded-2xl text-left transition-all border text-sm font-serif leading-relaxed",
                      quizFeedback === null 
                        ? "bg-white/5 border-white/10 hover:border-[#FFD700]/50 hover:bg-white/10" 
                        : opt === selectedVerse.text
                          ? "bg-green-500/20 border-green-500/50 text-white shadow-[0_0_15px_rgba(34,197,94,0.3)]"
                          : quizFeedback === 'wrong' && opt !== selectedVerse.text
                            ? "bg-red-500/10 border-red-500/30 text-[#A0AEC0] opacity-50"
                            : "bg-white/5 border-white/10 opacity-50"
                    )}
                   >
                     {opt}
                   </button>
                 ))}
                 
                 {quizFeedback === 'wrong' && (
                   <motion.p 
                     initial={{ opacity: 0 }} 
                     animate={{ opacity: 1 }}
                     className="text-center text-red-400 text-[10px] uppercase font-bold tracking-widest mt-2"
                   >
                     Tente novamente! Releia o versículo para firmar na memória.
                   </motion.p>
                 )}
                 
                 {quizFeedback === 'correct' && (
                   <motion.button
                     initial={{ scale: 0.9, opacity: 0 }}
                     animate={{ scale: 1, opacity: 1 }}
                     whileHover={{ scale: 1.05 }}
                     whileTap={{ scale: 0.95 }}
                     onClick={() => loadQuizOptions(selectedVerse)}
                     className="mt-4 py-3 bg-accent text-app-bg rounded-xl font-bold uppercase text-[10px] tracking-widest flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(255,215,0,0.2)]"
                   >
                     <RefreshCw className="w-3 h-3" /> Próximo Desafio
                   </motion.button>
                 )}
               </div>
             )}
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <div className={cn(
      "relative min-h-screen overflow-hidden selection:bg-accent/30 transition-colors duration-500",
      theme === 'light' && "theme-light",
      theme === 'sepia' && "theme-sepia"
    )}>
      <div className="atmosphere" />
      
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 h-20 px-10 flex justify-between items-center border-b border-white/10 bg-app-bg/80 backdrop-blur-md">
        <div className="flex items-center gap-6">
          <h1 className="text-xl font-bold tracking-[2px] uppercase text-accent drop-shadow-[0_0_15px_rgba(255,215,0,0.3)]">
            Mnemósine Bíblica
          </h1>
          
          <div className="flex bg-white/5 p-1 rounded-lg border border-white/10">
            <button 
              onClick={() => setTheme('dark')}
              className={cn("p-1.5 rounded-md transition-all", theme === 'dark' ? "bg-white/10 text-accent" : "text-dim hover:text-white")}
            >
              <Moon className="w-4 h-4" />
            </button>
            <button 
              onClick={() => setTheme('sepia')}
              className={cn("p-1.5 rounded-md transition-all", theme === 'sepia' ? "bg-white/10 text-accent" : "text-dim hover:text-white")}
            >
              <Coffee className="w-4 h-4" />
            </button>
            <button 
              onClick={() => setTheme('light')}
              className={cn("p-1.5 rounded-md transition-all", theme === 'light' ? "bg-white/10 text-accent" : "text-dim hover:text-white")}
            >
              <Sun className="w-4 h-4" />
            </button>
          </div>
        </div>
        
        <div className="hidden md:flex flex-col items-end w-72">
          <span className="text-[10px] uppercase tracking-widest text-dim">Progresso de Memorização</span>
          <div className="progress-bar-bg overflow-hidden rounded-full h-1 w-full bg-white/10 mt-2">
            <motion.div 
              className="progress-bar-fill h-full bg-accent shadow-[0_0_10px_rgba(255,215,0,0.3)]"
              initial={{ width: 0 }}
              animate={{ width: selectedVerse ? `${maskLevel * 10}%` : '0%' }}
            />
          </div>
          <span className="text-[10px] mt-1 text-dim">
            {selectedVerse ? `${maskLevel * 10}% concluído` : 'Selecione um versículo'}
          </span>
        </div>
      </header>

      <main className="min-h-screen pt-20">
        <AnimatePresence mode="wait">
          {!selectedVerse ? (
            <motion.div 
              key="selection"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="grid grid-cols-1 md:grid-cols-[280px_1fr] h-[calc(100vh-80px)]"
            >
              {/* Sidebar */}
              <aside className="border-r border-white/10 p-8 bg-black/20 flex flex-col gap-6 overflow-y-auto">
                <div className="flex gap-4 border-b border-white/10 p-1 bg-white/5 rounded-xl">
                  <button 
                    onClick={() => setSidebarTab('journey')}
                    className={cn(
                      "flex-1 py-2 text-[10px] uppercase font-bold tracking-widest rounded-lg transition-all",
                      sidebarTab === 'journey' ? "bg-white/10 text-accent" : "text-dim hover:text-white"
                    )}
                  >
                    Jornada
                  </button>
                  <button 
                    onClick={() => setSidebarTab('history')}
                    className={cn(
                      "flex-1 py-2 text-[10px] uppercase font-bold tracking-widest rounded-lg transition-all",
                      sidebarTab === 'history' ? "bg-white/10 text-accent" : "text-dim hover:text-white"
                    )}
                  >
                    Histórico
                  </button>
                </div>

                {sidebarTab === 'journey' ? (
                  <>
                    <h3 className="text-[12px] uppercase tracking-[2px] text-dim mb-2 font-bold flex items-center gap-2">
                       <BookOpen className="w-3 h-3" /> Minha Jornada
                    </h3>
                    <div className="flex flex-col gap-4">
                      {verses.map(v => (
                        <button
                          key={v.id}
                          onClick={() => setSelectedVerse(v)}
                          className={cn(
                            "glass-card text-left group transition-all",
                            selectedVerse?.id === v.id && "active"
                          )}
                        >
                          <div className="font-bold text-sm tracking-tight group-hover:text-accent transition-colors">{v.reference}</div>
                          <div className="text-[10px] text-dim mt-1">{v.category || 'Biblia'}</div>
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex justify-between items-center mb-2">
                      <h3 className="text-[12px] uppercase tracking-[2px] text-dim font-bold flex items-center gap-2">
                        <Clock className="w-3 h-3" /> Histórico
                      </h3>
                      {history.length > 0 && (
                        <button onClick={clearHistory} className="p-1 hover:text-red-400 text-dim">
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    <div className="flex flex-col gap-4">
                      {history.length === 0 ? (
                        <div className="text-center py-10 text-[10px] text-dim uppercase tracking-widest border border-dashed border-white/10 rounded-xl">
                          Nenhum registro
                        </div>
                      ) : (
                        history.map(item => (
                          <div key={item.id} className="glass-card flex justify-between items-center gap-3">
                            <div className="flex flex-col">
                              <span className="font-bold text-sm text-app-text/90">{item.reference}</span>
                              <span className="text-[10px] text-dim">{new Date(item.timestamp).toLocaleDateString()}</span>
                            </div>
                            <span className="text-[10px] px-2 py-0.5 bg-white/5 rounded-full text-accent uppercase font-bold border border-white/5">
                              {item.mode}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </>
                )}

                <div className="mt-auto pt-6 border-t border-white/5 space-y-4">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                    <input 
                      type="text" 
                      placeholder="Novo tema..."
                      className="w-full pl-9 pr-3 py-2 bg-white/5 border border-white/10 rounded-lg text-sm focus:outline-none focus:border-accent/50 text-app-text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                    />
                  </div>
                  <button 
                    onClick={handleSearch}
                    disabled={isSearching}
                    className="w-full py-2 bg-accent text-app-bg rounded-lg text-xs font-bold uppercase tracking-widest hover:bg-accent/90 transition-all disabled:opacity-50"
                  >
                    {isSearching ? <RefreshCw className="w-4 h-4 animate-spin mx-auto text-app-bg" /> : "Explorar"}
                  </button>
                </div>
              </aside>

              {/* Selection Hero */}
              <section className="flex flex-col items-center justify-center p-12 text-center space-y-8">
                <div className="space-y-4 max-w-2xl">
                  <h2 className="text-6xl font-bold tracking-tighter sm:text-7xl bible-text italic text-app-text">
                    A Palavra no seu <br/> 
                    <span className="text-accent drop-shadow-[0_0_20px_rgba(255,215,0,0.3)]">
                      Coração
                    </span>
                  </h2>
                  <p className="text-dim text-lg">
                    Selecione um versículo ou busque um tema para começar sua jornada de memorização imersiva.
                  </p>
                </div>
              </section>
            </motion.div>
          ) : (
            <motion.div 
              key="practice"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col h-[calc(100vh-80px)] p-10"
            >
              {/* Practice Area */}
              <div className="canvas-area flex-1 flex flex-col items-center justify-center p-12 space-y-10 relative">
                <div className="reference text-center italic text-dim text-lg font-serif">
                  {selectedVerse.reference}
                </div>
                
                <div className="flex-1 w-full flex items-center justify-center">
                  <AnimatePresence mode="wait">
                    <motion.div 
                      key={`${mode}-${maskLevel}`}
                      initial={{ opacity: 0, scale: 0.98 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 1.02 }}
                      transition={{ duration: 0.5 }}
                      className="max-w-4xl"
                    >
                      {renderVerseContent()}
                    </motion.div>
                  </AnimatePresence>
                </div>

                {/* Memory Hooks */}
                {!isLoadingAid && memoryAid && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex flex-wrap justify-center gap-4"
                  >
                    <div className="hook-pill glass px-5 py-2 rounded-full flex items-center gap-3 text-sm border-white/5 hover:border-accent/30 transition-all">
                      <ImageIcon className="w-4 h-4 text-accent" />
                      <span className="text-dim">Âncora: </span>
                      <span className="text-app-text/80">{memoryAid.visualization.split('.')[0]}</span>
                    </div>
                    <div className="hook-pill glass px-5 py-2 rounded-full flex items-center gap-3 text-sm border-white/5 hover:border-accent/30 transition-all">
                      <Brain className="w-4 h-4 text-accent" />
                      <span className="text-dim">Mnemônica: </span>
                      <span className="text-app-text/80">{memoryAid.story.split('.')[0]}</span>
                    </div>
                  </motion.div>
                )}

                {/* Control Box */}
                <div className="flex items-center gap-4 pt-10">
                  <div className="flex bg-white/5 p-1 rounded-full border border-white/10">
                    <ControlButton 
                      active={false} 
                      onClick={() => speak(selectedVerse.text)}
                      icon={isSpeaking ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
                      label={isSpeaking ? "Parar" : "Ouvir"}
                    />
                    <div className="w-px h-6 bg-white/10 self-center mx-1" />
                    <ControlButton 
                      active={mode === 'reading'} 
                      onClick={() => setMode('reading')}
                      icon={<Eye className="w-4 h-4" />}
                      label="Visualizar"
                    />
                    <ControlButton 
                      active={mode === 'masking'} 
                      onClick={() => {
                        setMode('masking');
                        if (maskLevel < 10) {
                          setMaskLevel(prev => prev + 2);
                          handleComplete(true);
                        } else {
                          handleComplete();
                        }
                      }}
                      icon={<EyeOff className="w-4 h-4" />}
                      label={maskLevel >= 10 ? "Completar" : "Ocultar"}
                    />
                    <ControlButton 
                      active={mode === 'initials'} 
                      onClick={() => {
                        setMode('initials');
                        handleComplete();
                      }}
                      icon={<HistoryIcon className="w-4 h-4" />}
                      label="Iniciais"
                    />
                    <ControlButton 
                      active={mode === 'quiz'} 
                      onClick={() => setMode('quiz')}
                      icon={<Trophy className="w-4 h-4" />}
                      label="Quiz"
                    />
                  </div>
                  <button 
                    onClick={() => { setMaskLevel(0); setMode('reading'); }}
                    className="p-3 bg-white/5 hover:bg-white/10 rounded-full border border-white/10 text-dim hover:text-accent transition-all"
                  >
                    <RotateCcw className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Memory Details Section */}
              <div className="grid grid-cols-1 md:grid-cols-5 gap-6 mt-8">
                <div className="md:col-span-2 glass p-1 rounded-[32px] overflow-hidden border-white/5 h-48 group relative">
                  {isLoadingImage ? (
                    <div className="w-full h-full bg-white/5 animate-pulse flex flex-col items-center justify-center gap-2">
                       <ImageIcon className="w-8 h-8 text-accent animate-bounce" />
                       <span className="text-[10px] uppercase tracking-widest text-dim">Gerando Visão Espiritual...</span>
                    </div>
                  ) : verseImages[selectedVerse.id] ? (
                    <motion.div 
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="w-full h-full relative"
                    >
                      <img 
                        src={verseImages[selectedVerse.id]} 
                        alt="Visão do Versículo" 
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                        referrerPolicy="no-referrer"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-app-bg/80 via-transparent to-transparent" />
                      <div className="absolute bottom-4 left-6">
                        <span className="text-[10px] uppercase tracking-[3px] font-bold text-accent drop-shadow-md">A Visão do Profeta</span>
                      </div>
                      <button 
                        onClick={() => generateImage(selectedVerse, memoryAid!)}
                        className="absolute top-4 right-4 p-2 glass rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:text-accent"
                        title="Regerar Imagem"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>
                    </motion.div>
                  ) : (
                    <div className="w-full h-full bg-white/5 flex flex-col items-center justify-center gap-4">
                       <button 
                        onClick={() => memoryAid && generateImage(selectedVerse, memoryAid)}
                        className="px-6 py-2 bg-accent/10 border border-accent/30 rounded-full text-[10px] uppercase font-bold tracking-widest text-accent hover:bg-accent/20 transition-all"
                       >
                         Gerar Visão Artística
                       </button>
                    </div>
                  )}
                </div>

                <div className="md:col-span-3 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  <BoxSmall title="Visualização" loading={isLoadingAid}>{memoryAid?.visualization}</BoxSmall>
                  <BoxSmall title="História" loading={isLoadingAid}>{memoryAid?.story}</BoxSmall>
                  
                  <div className="glass p-6 rounded-3xl space-y-3 flex flex-col border-white/5 overflow-hidden h-48">
                    <div className="flex items-center gap-2 opacity-40">
                      <Sparkles className="w-3 h-3 text-accent" />
                      <h3 className="font-bold uppercase tracking-[2px] text-[10px]">Relacionados</h3>
                    </div>
                    <div className="flex-1 overflow-y-auto pr-1 space-y-3 scrollbar-hide">
                      {isLoadingRelated ? (
                        <div className="space-y-2">
                          <div className="h-6 w-full bg-white/5 rounded animate-pulse" />
                          <div className="h-6 w-full bg-white/5 rounded animate-pulse" />
                        </div>
                      ) : relatedVerses.length > 0 ? (
                        relatedVerses.map(rv => (
                          <button 
                            key={rv.id} 
                            onClick={() => setSelectedVerse(rv)}
                            className="w-full text-left p-2 rounded-xl bg-white/5 hover:bg-white/10 transition-all border border-transparent hover:border-accent/30"
                          >
                            <div className="text-[10px] font-bold text-accent mb-0.5">{rv.reference}</div>
                            <div className="text-[10px] text-dim line-clamp-1 italic">"{rv.text}"</div>
                          </button>
                        ))
                      ) : (
                        <div className="text-[10px] text-dim italic py-2">Busque mais sabedoria...</div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

  // Navigation Footer for when verse is selected
  <AnimatePresence>
    {selectedVerse && (
      <motion.footer 
        initial={{ y: 100 }}
        animate={{ y: 0 }}
        exit={{ y: 100 }}
        className="fixed bottom-10 left-0 right-0 p-8 flex justify-center z-50 pointer-events-none"
      >
        <button 
          onClick={() => setSelectedVerse(null)}
          className="glass px-8 py-3 rounded-full flex items-center gap-3 pointer-events-auto border-white/10 hover:border-accent/50 transition-all text-dim hover:text-accent"
        >
          <RotateCcw className="w-4 h-4" />
          <span className="font-bold text-[10px] tracking-[2px] uppercase">Retornar à Jornada</span>
        </button>
      </motion.footer>
    )}
  </AnimatePresence>
</div>
);
}

function ControlButton({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: ReactNode, label: string }) {
return (
<button 
  onClick={onClick}
  className={cn(
    "flex items-center gap-2 px-6 py-2 rounded-full font-bold transition-all text-xs uppercase tracking-widest",
    active 
      ? "bg-accent text-app-bg shadow-[0_0_15px_rgba(255,215,0,0.3)]" 
      : "text-dim hover:text-app-text"
  )}
>
  {icon}
  <span>{label}</span>
</button>
);
}

function BoxSmall({ title, children, loading }: { title: string, children: ReactNode, loading?: boolean }) {
return (
<div className="glass p-6 rounded-3xl space-y-3 flex flex-col border-white/5 overflow-hidden">
  <div className="flex items-center gap-2 opacity-40">
    <h3 className="font-bold uppercase tracking-[2px] text-[10px]">{title}</h3>
  </div>
  <div className="flex-1 overflow-y-auto pr-2 scrollbar-hide">
    {loading ? (
      <div className="space-y-2">
        <div className="h-2 w-full bg-white/5 rounded animate-pulse" />
        <div className="h-2 w-3/4 bg-white/5 rounded animate-pulse" />
      </div>
    ) : (
      <p className="text-dim text-sm font-serif leading-relaxed italic">
        {children || "Processando auxílio..."}
      </p>
    )}
  </div>
</div>
);
}
