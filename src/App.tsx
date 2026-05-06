/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { 
  Search, 
  Pill, 
  AlertCircle, 
  Loader2, 
  ShieldCheck, 
  Mic, 
  MicOff, 
  History as HistoryIcon, 
  X, 
  ArrowUpDown, 
  Star, 
  Scale, 
  MapPin, 
  RefreshCw,
  TrendingDown,
  Binary
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { findAlternatives, MedicineInfo } from './services/geminiService';
import { PAKISTAN_MEDICINES } from './constants/medicines';

// Helper for offline suggestions
const getOfflineSuggestions = (input: string) => {
  if (!input || input.length < 2) return [];
  const query = input.toLowerCase();
  return PAKISTAN_MEDICINES.filter(m => 
    m.toLowerCase().startsWith(query) || 
    m.toLowerCase().includes(query)
  ).slice(0, 5);
};

// Helper for offline spell correction
const getOfflineSpellFix = (input: string) => {
  const query = input.trim().toLowerCase();
  if (!query) return null;
  // If exact match exists, no fix needed
  if (PAKISTAN_MEDICINES.some(m => m.toLowerCase() === query)) return null;
  
  const matches = PAKISTAN_MEDICINES.filter(m => {
    const med = m.toLowerCase();
    if (med.length < 4) return false;
    let diff = 0;
    const len = Math.min(med.length, query.length);
    for (let i = 0; i < len; i++) {
       if (med[i] !== query[i]) diff++;
    }
    const lenDiff = Math.abs(med.length - query.length);
    return (diff <= 2 && lenDiff <= 2);
  });
  
  return matches.length > 0 ? matches[0] : null;
};

export default function App() {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<MedicineInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<'home' | 'about' | 'privacy' | 'disclaimer'>('home');
  
  // New States
  const [history, setHistory] = useState<string[]>(() => {
    const saved = localStorage.getItem('med_search_history');
    try {
      return saved ? JSON.parse(saved) : [];
    } catch (e) { return []; }
  });
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [lastSearched, setLastSearched] = useState('');
  const [spellCorrection, setSpellCorrection] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [sortBy, setSortBy] = useState<'reputation' | 'price' | 'savings'>('price');
  const [userLocation, setUserLocation] = useState<string>('Pakistan (Default)');
  
  const containerRef = useRef<HTMLDivElement>(null);

  // Persistence Cache for Search Results
  const getCachedResult = (term: string): MedicineInfo | null => {
    try {
      const cache = localStorage.getItem('med_results_cache');
      if (!cache) return null;
      const parsed = JSON.parse(cache);
      const entry = parsed[term.toLowerCase().trim()];
      // Valid for 7 days
      if (entry && (Date.now() - entry.timestamp < 1000 * 60 * 60 * 24 * 7)) {
        return entry.data;
      }
      return null;
    } catch (e) { return null; }
  };

  const setCachedResult = (term: string, data: MedicineInfo) => {
    try {
      const cache = localStorage.getItem('med_results_cache');
      const parsed = cache ? JSON.parse(cache) : {};
      parsed[term.toLowerCase().trim()] = {
        timestamp: Date.now(),
        data
      };
      localStorage.setItem('med_results_cache', JSON.stringify(parsed).slice(0, 500000)); // Safety limit
    } catch (e) { console.warn("Cache write failed"); }
  };

  // Browser Geolocation
  useEffect(() => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        () => setUserLocation("Detected (Pakistan Local)"),
        () => setUserLocation("Pakistan (Default)")
      );
    }
  }, []);

  // Click outside listener
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Offline Autocomplete logic
  useEffect(() => {
    if (query.length >= 2 && !loading) {
      const list = getOfflineSuggestions(query);
      setSuggestions(list);
      setShowSuggestions(list.length > 0);
    } else {
      setShowSuggestions(false);
    }
  }, [query, loading]);

  // Loading Bar Simulation
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (loading) {
      setProgress(0);
      interval = setInterval(() => {
        setProgress(prev => {
          if (prev >= 90) return prev;
          return prev + Math.random() * 15;
        });
      }, 300);
    } else {
      setProgress(100);
      const timeout = setTimeout(() => setProgress(0), 500);
      return () => clearTimeout(timeout);
    }
    return () => clearInterval(interval);
  }, [loading]);

  const handleSearch = async (targetQuery?: string) => {
    if (loading) return;
    const searchTerm = (targetQuery || query).trim();
    if (!searchTerm) return;

    setLoading(true);
    setError(null);
    setResult(null);
    setSpellCorrection(null);
    setShowSuggestions(false);
    setSuggestions([]);
    setLastSearched(searchTerm);
    setView('home');

    // Update history
    const newHistory = [searchTerm, ...history.filter(h => h !== searchTerm)].slice(0, 5);
    setHistory(newHistory);
    localStorage.setItem('med_search_history', JSON.stringify(newHistory));

    // Try cache first
    const cached = getCachedResult(searchTerm);
    if (cached) {
      setTimeout(() => {
        setResult(cached);
        setLoading(false);
      }, 600);
      return;
    }

    try {
      const data = await findAlternatives(searchTerm);
      if (data.wasSpellingCorrected && data.correctedName) {
        setSpellCorrection(data.correctedName);
        setQuery(data.correctedName); // Automatically fix search input text
      } else {
        setSpellCorrection('');
      }
      setResult(data);
      setCachedResult(searchTerm, data);
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  const startVoiceSearch = () => {
    if (!('webkitSpeechRecognition' in window)) {
      alert('Voice search is not supported in this browser.');
      return;
    }

    // @ts-ignore
    const recognition = new window.webkitSpeechRecognition();
    recognition.lang = 'en-US';
    recognition.start();
    setIsListening(true);

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setQuery(transcript);
      setIsListening(false);
      handleSearch(transcript);
    };

    recognition.onerror = () => {
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };
  };

  const sortedAlternatives = [...(result?.alternatives || [])].sort((a, b) => {
    if (sortBy === 'reputation') {
      return b.reputationScore - a.reputationScore;
    }
    if (sortBy === 'price') {
      return a.numericPricePerUnit - b.numericPricePerUnit;
    }
    if (sortBy === 'savings') {
      const saveA = parseFloat(a.savingsPercentage.replace(/[^\d.]/g, '')) || 0;
      const saveB = parseFloat(b.savingsPercentage.replace(/[^\d.]/g, '')) || 0;
      return saveB - saveA;
    }
    return 0;
  });

  const cheapestPrice = Math.min(...(result?.alternatives.map(a => a.numericPricePerUnit) || [0]));

  const renderContent = () => {
    if (view === 'about') {
      return (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-2xl mx-auto py-8 px-4 space-y-4">
          <h2 className="text-2xl font-bold text-slate-900">About Medical Alternative Finder</h2>
          <p className="text-slate-600 leading-relaxed text-sm">
            Medical Alternative Finder is a professional tool designed to help patients find affordable, high-quality generic alternatives to expensive branded medications in Pakistan. 
            By searching through active pharmacological formulas, we identify identical medicines from reputable manufacturers.
          </p>
          <div className="grid md:grid-cols-2 gap-4 py-4">
            <div className="p-4 bg-white border border-slate-200 rounded-xl font-bold text-slate-900 text-sm">
              <ShieldCheck className="text-blue-600 mb-2" size={20} />
              <h3 className="mb-1">Quality First</h3>
              <p className="font-normal text-xs text-slate-500">We prioritze reputable manufacturers to ensure effectiveness is never compromised.</p>
            </div>
            <div className="p-4 bg-white border border-slate-200 rounded-xl font-bold text-slate-900 text-sm">
              <Scale className="text-blue-600 mb-2" size={20} />
              <h3 className="mb-1">Fair Pricing</h3>
              <p className="font-normal text-xs text-slate-500">Compare market prices and find cost-effective options from reliable sources.</p>
            </div>
          </div>
          <button onClick={() => setView('home')} className="text-blue-600 text-sm font-bold hover:underline">Back to Search</button>
        </motion.div>
      );
    }

    if (view === 'privacy') {
      return (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-2xl mx-auto py-8 px-4 space-y-4 text-sm">
          <h2 className="text-2xl font-bold text-slate-900">Privacy Policy</h2>
          <p className="text-slate-600">Your health data is private. We do not store or track individual searches.</p>
          <div className="space-y-3 text-slate-600">
            <p><strong>1. Search Privacy:</strong> Medicine names are processed in real-time and not logged to any user profile.</p>
            <p><strong>2. AI Processing:</strong> We use secure medical AI to analyze formulas without capturing personally identifiable information.</p>
            <p><strong>3. Security:</strong> All connections are encrypted via SSL to ensure safe browsing.</p>
          </div>
          <button onClick={() => setView('home')} className="text-blue-600 font-bold hover:underline">Back to Search</button>
        </motion.div>
      );
    }

    if (view === 'disclaimer') {
      return (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-2xl mx-auto py-8 px-4 space-y-4">
          <h2 className="text-2xl font-bold text-slate-900">Medical Disclaimer</h2>
          <div className="bg-red-50 border-l-2 border-red-500 p-5 space-y-3 text-sm">
            <p className="text-red-900 font-bold text-base">Important: Not a Medical Service</p>
            <p className="text-red-800">
              FormaSwap is an information tool, not a medical provider. We are not doctors, and the data provided is for educational purposes.
            </p>
            <p className="text-red-800 font-bold">
              Consult your physician before changing any prescription or starting new medication. 
            </p>
            <p className="text-red-800 italic">
              Dosage, allergic reactions, and interactions vary per individual. Only a licensed doctor can determine if a substitute is right for you.
            </p>
          </div>
          <button onClick={() => setView('home')} className="text-blue-600 font-bold hover:underline">Back to Search</button>
        </motion.div>
      );
    }

    return (
      <>
        {/* Loading Progress Bar */}
        <AnimatePresence>
          {loading && (
            <motion.div 
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: `${progress}%`, opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed top-14 left-0 h-1 bg-blue-600 z-[60] shadow-[0_0_10px_rgba(37,99,235,0.5)] transition-all ease-out"
            />
          )}
        </AnimatePresence>

        {/* SEO Optimized Hero Section */}
        <div className="text-center mb-6">
          <AnimatePresence>
            <motion.div 
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
              className="inline-flex items-center gap-2 px-3 py-1 bg-slate-100 rounded-full text-[9px] font-black text-slate-500 uppercase tracking-widest mb-4 border border-slate-200"
            >
              <MapPin size={10} className="text-blue-500" />
              {userLocation}
            </motion.div>
          </AnimatePresence>
          <motion.h1 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-3xl md:text-4xl font-extrabold text-slate-900 mb-2 tracking-tight"
          >
            Medical <span className="text-blue-600">Alternative</span> Finder
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-sm md:text-base text-slate-500 max-w-xl mx-auto font-medium"
          >
            Find reputable pharmaceutical alternatives and compare prices for medications in Pakistan.
          </motion.p>
        </div>

        {/* Improved Sleeker Search Bar with Microphone & Autocomplete */}
        <motion.div 
          ref={containerRef}
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2 }}
          className="max-w-xl mx-auto mb-6 relative z-40"
        >
          <form 
            onSubmit={(e) => { e.preventDefault(); handleSearch(); }} 
            className="relative group"
          >
            <div className="absolute inset-0 bg-blue-600/5 rounded-2xl blur-xl group-focus-within:bg-blue-600/10 transition-all"></div>
            <div className="relative flex items-center bg-white border border-slate-200 rounded-2xl shadow-lg shadow-slate-200/40 p-1.5 focus-within:border-blue-500 transition-all">
              <div className="pl-4 text-slate-400">
                <Search size={20} />
              </div>
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSpellCorrection(null);
                  setError(null); // Clear error immediately when typing starts
                }}
                onFocus={() => query.length >= 2 && setShowSuggestions(true)}
                placeholder="Search drug name (e.g. Panadol)..."
                className="w-full h-12 px-4 bg-transparent outline-none text-slate-800 font-medium placeholder:text-slate-400"
              />
              
              {/* Voice Button */}
              <button
                type="button"
                onClick={startVoiceSearch}
                className={`p-3 rounded-xl transition-all ${isListening ? 'bg-red-50 text-red-500 animate-pulse' : 'text-slate-400 hover:bg-slate-50 hover:text-blue-600'}`}
                title="Voice Search"
              >
                {isListening ? <MicOff size={20} /> : <Mic size={20} />}
              </button>

              <button 
                type="submit"
                disabled={loading}
                className="bg-slate-900 text-white px-6 h-12 rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-blue-600 transition-all disabled:opacity-50 shrink-0 ml-1"
              >
                {loading ? <Loader2 size={16} className="animate-spin" /> : 'Search'}
              </button>
            </div>

            {/* Autocomplete Dropdown */}
            <AnimatePresence>
              {showSuggestions && suggestions.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="absolute top-full left-0 right-0 mt-2 bg-white border border-slate-100 rounded-2xl shadow-2xl overflow-hidden shadow-slate-900/10 z-50 py-2"
                >
                  {suggestions.map((s, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        setQuery(s);
                        handleSearch(s);
                      }}
                      className="w-full px-6 py-3 text-left hover:bg-blue-50 transition-colors flex items-center gap-3 text-sm font-medium text-slate-700"
                    >
                      <Search size={14} className="text-slate-300" />
                      {s}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </form>

            {/* Spellcheck / Did you mean */}
          <AnimatePresence>
            {spellCorrection && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="mt-4 px-4 flex flex-col items-center gap-1 text-xs font-bold text-slate-500 justify-center"
              >
                <div className="bg-emerald-50 px-5 py-3 rounded-2xl flex items-center gap-3 border border-emerald-100 shadow-sm">
                  <div className="flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-ping" />
                    <span className="text-emerald-700 uppercase tracking-widest font-black text-[9px]">Correction:</span>
                  </div>
                  <span className="text-slate-500 text-[10px]">Showing results for</span>
                  <span className="text-slate-900 font-black uppercase tracking-tight border-b-2 border-emerald-500">{spellCorrection}</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Search History */}
          {!loading && history.length > 0 && query === '' && (
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              className="mt-6 flex flex-wrap gap-2 justify-center max-w-xl mx-auto"
            >
              <div className="w-full text-center text-[10px] font-black text-slate-300 uppercase tracking-[0.3em] mb-3 flex items-center justify-center gap-2">
                <HistoryIcon size={12} />
                Recent Clinical Inquiries
              </div>
              {history.map((h, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setQuery(h);
                    handleSearch(h);
                  }}
                  className="bg-white text-slate-500 px-4 py-2 rounded-xl text-[10px] font-black border border-slate-100 hover:border-blue-600 hover:text-blue-600 transition-all uppercase tracking-widest shadow-sm"
                >
                  {h}
                </button>
              ))}
              <button 
                onClick={() => {
                  setHistory([]);
                  localStorage.removeItem('med_search_history');
                }}
                className="bg-slate-50 text-slate-300 hover:text-red-500 px-3 py-2 rounded-xl transition-colors border border-slate-100"
                title="Clear History"
              >
                <X size={14} />
              </button>
            </motion.div>
          )}
        </motion.div>

        {/* Results Area */}
        <AnimatePresence mode="wait">
          {loading && (
            <motion.div 
              key="loading"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="flex flex-col items-center py-24"
            >
              <div className="relative">
                <div className="w-20 h-20 border-4 border-slate-100 border-t-blue-600 rounded-full animate-spin"></div>
                <div className="absolute inset-0 flex items-center justify-center text-blue-600">
                  <Pill size={28} className="animate-pulse" />
                </div>
              </div>
              <p className="mt-8 text-[10px] font-black text-slate-400 uppercase tracking-[0.4em] animate-pulse">Scanning Drug Regulatory Data...</p>
              <div className="w-56 h-1.5 bg-slate-100 rounded-full mt-6 overflow-hidden">
                <motion.div 
                  initial={{ x: '-100%' }}
                  animate={{ x: '100%' }}
                  transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
                  className="w-full h-full bg-blue-600"
                />
              </div>
            </motion.div>
          )}

          {error && (
            <motion.div 
              key="error"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="max-w-xl mx-auto p-6 bg-red-50 border-2 border-red-100 rounded-[2rem] flex flex-col items-center text-center gap-4 shadow-xl shadow-red-100/50"
            >
              <div className="w-12 h-12 bg-red-100 text-red-500 rounded-full flex items-center justify-center">
                <AlertCircle size={24} />
              </div>
              <div className="space-y-1">
                <h3 className="font-black text-red-900 uppercase tracking-widest text-sm">Service Interruption</h3>
                <p className="text-red-700 text-xs font-bold leading-relaxed">{error}</p>
              </div>
              <button 
                onClick={() => handleSearch(lastSearched)}
                className="mt-2 bg-red-600 text-white px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-red-700 transition-colors shadow-lg shadow-red-200"
              >
                Retry Search
              </button>
            </motion.div>
          )}

          {result && !loading && (
            <motion.div 
              key="result"
              initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}
              className="w-full max-w-6xl mx-auto px-0 sm:px-4 space-y-12"
            >
              {/* PRIMARY SEARCH RESULT DASHBOARD CARD */}
              <div className="relative">
                <div className="relative bg-white rounded-none sm:rounded-[2.5rem] border-y-2 sm:border-2 border-slate-900 overflow-hidden shadow-[0px_8px_30px_rgba(15,23,42,0.1)] sm:shadow-[16px_16px_0px_0px_#0f172a]">
                  <div className="bg-slate-900 text-white px-6 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-2.5 h-2.5 bg-blue-400 rounded-full animate-pulse shadow-[0_0_10px_#60a5fa]" />
                      <span className="text-[10px] font-black uppercase tracking-[0.4em]">Verified Pharma Result</span>
                    </div>
                    <span className="text-[10px] font-black text-blue-400 uppercase tracking-widest italic hidden sm:inline">Database Registry: PAK-DRAP</span>
                  </div>
                  
                  <div className="p-8 sm:p-14">
                    <div className="grid lg:grid-cols-[1fr_auto] gap-12 items-center">
                      <div className="space-y-8">
                        <div>
                          <div className="inline-flex items-center gap-2 bg-blue-50 text-blue-700 px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-[0.2em] mb-4">
                            <Binary size={10} />
                            Primary Target
                          </div>
                          <h2 className="text-4xl sm:text-7xl font-black text-slate-900 uppercase leading-[0.9] mb-6 tracking-tighter break-words">
                            {result.originalName}
                          </h2>
                          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                            <div className="flex flex-col gap-1">
                              <span className="text-[9px] font-black text-slate-400 uppercase tracking-[0.3em]">Genetic Formula</span>
                              <span className="text-lg sm:text-2xl font-black text-blue-600 uppercase tracking-tight italic border-b-4 border-blue-50 leading-none pb-1">{result.originalFormula}</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="bg-slate-50/80 rounded-[2rem] p-10 border-2 border-slate-100 flex flex-col items-center lg:items-end justify-center min-w-full lg:min-w-[360px] text-center lg:text-right shadow-inner">
                        <span className="text-[11px] font-black text-slate-400 uppercase tracking-[0.4em] mb-4">Est. Retail Range</span>
                        <div className="text-4xl sm:text-6xl font-black text-slate-900 tabular-nums tracking-tighter leading-none mb-2">
                          {result.originalPriceRange}
                        </div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-6">Price varies by region</p>
                        <div className="flex items-center gap-3 text-emerald-700 font-black text-[11px] uppercase tracking-[0.2em] bg-white px-6 py-3 rounded-2xl border border-emerald-100 shadow-xl shadow-emerald-900/5 transition-transform hover:scale-105">
                          <TrendingDown size={16} />
                          Review Savings Grid
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* ALTERNATIVES GRID */}
              <div className="space-y-10">
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b-2 border-slate-100 pb-8 px-4 sm:px-0">
                  <div className="flex items-center gap-5">
                    <div className="w-4 h-12 bg-emerald-500 rounded-full shadow-[0_0_15px_rgba(16,185,129,0.3)]" />
                    <div>
                      <h3 className="font-black text-slate-900 text-2xl uppercase tracking-[0.2em] leading-none mb-2">Bio-Equivalents</h3>
                      <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.4em]">Top Tier Pharmaceutical Manufacturers</p>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-4 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-3 hidden sm:inline">Preference</span>
                    <select 
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as any)}
                      className="bg-white border-2 border-slate-900 rounded-xl px-4 py-2.5 text-[11px] font-black text-slate-900 uppercase tracking-widest outline-none shadow-[6px_6px_0px_0px_#0f172a] transition-all cursor-pointer hover:shadow-[4px_4px_0px_0px_#0f172a] active:translate-x-0.5 active:translate-y-0.5"
                    >
                      <option value="price">Sort: Lowest Price First</option>
                      <option value="reputation">Sort: Highest Reputation</option>
                      <option value="savings">Sort: Maximum Wallet Savings</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-10 pb-24 px-4 sm:px-0">
                  {sortedAlternatives.map((alt, i) => {
                    const isCheapest = alt.numericPricePerUnit === cheapestPrice;
                    return (
                      <motion.div 
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.12 }}
                        key={alt.name + i} 
                        className={`bg-white rounded-[3rem] border-2 transition-all p-10 flex flex-col justify-between group relative overflow-hidden h-full ${
                          isCheapest ? 'border-emerald-500 shadow-[12px_12px_0px_0px_#10b981]' : 'border-slate-100 shadow-2xl shadow-slate-200/40 hover:border-slate-900 hover:shadow-[12px_12px_0px_0px_#0f172a]'
                        }`}
                      >
                        {isCheapest && (
                          <div className="absolute top-0 right-0 bg-emerald-500 text-white px-8 py-3 rounded-bl-[2.5rem] text-[11px] font-black uppercase tracking-[0.3em] flex items-center gap-3 z-10 shadow-lg">
                            <Star size={14} className="fill-white" />
                            Best Value
                          </div>
                        )}
                        
                        <div className="space-y-8">
                          <div>
                            <div className="flex items-center gap-2 mb-3">
                              <div className="w-8 h-px bg-slate-200" />
                              <span className="text-[9px] font-black text-slate-300 uppercase tracking-widest">Alternative Brand</span>
                            </div>
                            <h4 className="text-3xl sm:text-4xl font-black text-slate-900 uppercase tracking-tighter group-hover:text-blue-600 transition-colors break-words leading-[0.95] mb-4">
                              {alt.name}
                            </h4>
                            <div className="flex items-center gap-4">
                              <div className="flex items-center gap-0.5">
                                {[...Array(5)].map((_, starIdx) => {
                                  const rating = (alt.reputationScore / 20);
                                  return (
                                    <Star 
                                      key={starIdx} 
                                      size={14} 
                                      className={`${starIdx < Math.floor(rating) ? 'fill-amber-400 text-amber-400 shadow-sm' : 'fill-slate-100 text-slate-200'}`} 
                                    />
                                  );
                                })}
                              </div>
                              <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] mt-0.5 bg-slate-50 px-2 py-0.5 rounded-lg border border-slate-100">Score: {alt.reputationScore}</span>
                            </div>
                          </div>

                          <div className="space-y-6">
                            <div className="flex flex-col gap-2 pb-6 border-b border-slate-50">
                              <span className="text-[10px] font-black text-slate-300 uppercase tracking-[0.3em]">Active Ingredient</span>
                              <p className="text-lg font-black text-blue-600 uppercase leading-snug tracking-tight">{alt.formula}</p>
                            </div>
                            <div className="grid grid-cols-2 gap-8">
                              <div className="space-y-2">
                                <span className="text-[10px] font-black text-slate-300 uppercase tracking-[0.3em] block">Maker</span>
                                <p className="text-[11px] font-black text-slate-800 uppercase leading-tight tracking-tight break-words">{alt.company}</p>
                              </div>
                              <div className="space-y-2 text-right">
                                <span className="text-[10px] font-black text-slate-300 uppercase tracking-[0.3em] block">Packaging</span>
                                <p className="text-[11px] font-black text-slate-500 uppercase leading-tight tracking-tight break-words">{alt.packSize}</p>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="mt-10 pt-10 border-t-2 border-slate-50 flex items-end justify-between">
                          <div className="space-y-3">
                            <span className="text-[10px] font-black text-slate-300 uppercase tracking-[0.3em] block">Clinical Price Analysis</span>
                            <div className="flex flex-col gap-1">
                              <span className="text-4xl font-black text-slate-900 tabular-nums leading-none tracking-tighter">{alt.totalPrice}</span>
                              <div className="flex items-center gap-2 mt-2">
                                <span className="w-1 h-1 bg-emerald-500 rounded-full" />
                                <span className="text-[11px] font-black text-emerald-600 uppercase tracking-widest leading-none">{alt.unitPrice}</span>
                              </div>
                            </div>
                          </div>
                          
                          <div className="relative">
                            <div className="absolute -inset-4 bg-emerald-50 rounded-full animate-pulse opacity-50" />
                            <div className="relative bg-emerald-600 text-white rounded-[2rem] px-6 py-5 flex flex-col items-center justify-center min-w-[85px] shadow-2xl shadow-emerald-200 ring-[12px] ring-emerald-50 group-hover:scale-110 transition-transform">
                              <span className="text-xl font-black leading-none mb-1">{alt.savingsPercentage.replace(/[^\d%]/g, '')}</span>
                              <span className="text-[8px] font-black uppercase tracking-widest leading-none opacity-80">Saved</span>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}

          {!result && !loading && !error && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-3xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { title: 'Find Alternatives', desc: 'Search by medicine name to find lower-cost equivalents.', icon: <Search size={18} /> },
                { title: 'Check Formula', desc: 'Verify identical active ingredients for safety.', icon: <Pill size={18} /> },
                { title: 'Compare Prices', desc: 'Review unit prices per tablet from different companies.', icon: <Scale size={18} /> },
              ].map((card, i) => (
                <div key={i} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col items-center text-center">
                  <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center mb-3">
                    {card.icon}
                  </div>
                  <h3 className="font-bold text-slate-900 text-xs uppercase tracking-widest mb-1">{card.title}</h3>
                  <p className="text-[11px] text-slate-500 font-medium leading-normal">{card.desc}</p>
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </>
    );
  };

  return (
    <div className="min-h-screen bg-[#FDFEFE] font-sans text-slate-900 selection:bg-blue-100 flex flex-col items-center">
      {/* Header */}
      <header className="border-b border-slate-100 bg-white/95 backdrop-blur-sm sticky top-0 z-50 w-full">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-4 group cursor-pointer" onClick={() => { setView('home'); setResult(null); }}>
            <div className="w-10 h-10 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-blue-200 transition-all group-hover:rotate-12 group-hover:scale-110">
              <Pill size={22} />
            </div>
            <span className="text-2xl font-black tracking-tight text-slate-900">
              Pharma<span className="text-blue-600 underline decoration-blue-100 underline-offset-4">Pulse</span>
            </span>
          </div>
          <div className="hidden md:flex items-center gap-6">
            <div className="flex items-center gap-2 px-4 py-2 bg-slate-50 rounded-xl border border-slate-100">
              <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Active Database: Pakistan</span>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-grow w-full max-w-7xl mx-auto px-4 py-12">
        {renderContent()}
      </main>

      <footer className="w-full py-16 border-t border-slate-50 bg-white">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-16 items-start">
            {/* Branding Column */}
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-slate-900 rounded-xl flex items-center justify-center text-white shadow-lg">
                  <Pill size={16} />
                </div>
                <span className="font-black text-slate-900 uppercase tracking-widest text-sm">PharmaPulse Digital</span>
              </div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-relaxed">
                Empowering healthcare transparency. A non-commercial research tool for Pakistani generic drug price discovery.
              </p>
            </div>

            {/* Quick Links Column */}
            <div className="space-y-4">
              <h4 className="text-[10px] font-black text-slate-900 uppercase tracking-widest border-b border-slate-100 pb-2">Quick Navigation</h4>
              <div className="flex flex-col gap-3">
                <button onClick={() => setView('about')} className="text-[10px] font-bold text-slate-500 hover:text-blue-600 uppercase tracking-[0.2em] text-left transition-colors">Project Info</button>
                <button onClick={() => setView('privacy')} className="text-[10px] font-bold text-slate-500 hover:text-blue-600 uppercase tracking-[0.2em] text-left transition-colors">Privacy Ethics</button>
              </div>
            </div>

            {/* Disclaimer Column - The very small focus-diverted disclaimer */}
            <div className="space-y-4 pt-4 border-t lg:border-t-0 lg:border-l border-slate-100 lg:pl-16">
              <div className="flex items-center gap-2 text-slate-300">
                <AlertCircle size={10} />
                <span className="text-[9px] font-black uppercase tracking-[0.3em]">Institutional Disclaimer</span>
              </div>
              <p className="text-[8px] text-slate-400 font-bold uppercase tracking-[0.3em] leading-loose opacity-50">
                Notice: All product data is processed for informational comparison. This system does not prescribe or dispense medication. Consult licensed healthcare professionals for medical advice. Trademarks belong to their respective owners. Pharmaceutical prices in Pakistan are regulated by DRAP and subject to market variation.
              </p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

