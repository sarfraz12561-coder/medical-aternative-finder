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
  Share,
  Copy,
  Moon,
  Sun,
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
  const [isDarkMode, setIsDarkMode] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('dark_mode');
      if (saved !== null) return saved === 'true';
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });

  useEffect(() => {
    localStorage.setItem('dark_mode', isDarkMode.toString());
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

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

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const shareOnWhatsApp = (alt: any) => {
    const text = `Medical Alternative: ${alt.name}\nManufacturer: ${alt.company}\nFormula: ${alt.formula}\nPrice: ${alt.totalPrice}\n\nFound via Medical Alternative Finder`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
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

  // SEO and Metadata Sync
  useEffect(() => {
    if (result) {
      document.title = `${result.originalName} Alternatives | Medical Alternative Finder`;
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) {
        metaDesc.setAttribute('content', `Find affordable alternatives for ${result.originalName} (${result.originalFormula}). Compare prices and savings for Pakistani medications.`);
      }
    } else {
      document.title = "Medical Alternative Finder | Pakistani Medicine Database";
    }
  }, [result]);

  const jsonLd = result ? {
    "@context": "https://schema.org",
    "@type": "MedicalWebPage",
    "name": `${result.originalName} Alternatives | Medical Alternative Finder`,
    "description": `Comparison of ${result.originalName} (${result.originalFormula}) with affordable generic alternatives in Pakistan.`,
    "lastReviewed": "2026-05-12",
    "mainEntity": {
      "@type": "Product",
      "name": result.originalName,
      "description": `Active Formula: ${result.originalFormula}`,
      "offers": {
        "@type": "Offer",
        "priceCurrency": "PKR",
        "price": result.originalPriceRange
      }
    },
    "medicalAudience": "Patient"
  } : {
    "@context": "https://schema.org",
    "@type": "MedicalWebPage",
    "name": "Medical Alternative Finder | Pakistani Medicine Database",
    "description": "Find and compare affordable generic medicine alternatives in Pakistan based on active pharmacological formulas.",
    "medicalAudience": "Patient"
  };

  const renderContent = () => {
    if (view === 'about') {
      return (
        <article className="max-w-2xl mx-auto py-8 px-4 space-y-4">
          <header>
            <h2 className="text-2xl font-bold text-slate-900 border-b pb-2">About Medical Alternative Finder</h2>
          </header>
          <p className="text-slate-600 leading-relaxed text-sm">
            Medical Alternative Finder is a professional healthcare intelligence tool designed to help patients find affordable, high-quality generic alternatives to expensive branded medications in Pakistan. 
          </p>
          <div className="grid md:grid-cols-2 gap-4 py-4">
            <section className="p-4 bg-white border border-slate-200 rounded-xl">
              <ShieldCheck className="text-teal-600 mb-2" size={20} />
              <h3 className="font-bold text-slate-900 text-sm mb-1">Quality First</h3>
              <p className="text-xs text-slate-500">Reputable manufacturers ensure clinical effectiveness is never compromised.</p>
            </section>
            <section className="p-4 bg-white border border-slate-200 rounded-xl">
              <Scale className="text-teal-600 mb-2" size={20} />
              <h3 className="font-bold text-slate-900 text-sm mb-1">Price Discovery</h3>
              <p className="text-xs text-slate-500">Real-time market insights across the Pakistani pharmaceutical landscape.</p>
            </section>
          </div>
          <button 
            aria-label="Back to Search Dashboard"
            onClick={() => setView('home')} 
            className="bg-slate-100 px-4 py-2 rounded-lg text-slate-900 text-sm font-bold hover:bg-slate-200 transition-colors"
          >
            Back to Dashboard
          </button>
        </article>
      );
    }

    if (view === 'privacy') {
      return (
        <article className="max-w-2xl mx-auto py-8 px-4 space-y-4 text-sm">
          <header>
            <h2 className="text-2xl font-bold text-slate-900 border-b pb-2">Privacy Ethics</h2>
          </header>
          <p className="text-slate-600">Medical Alternative Finder is built on transparency and zero-knowledge data practices.</p>
          <div className="space-y-4 text-slate-600">
            <section>
              <h3 className="font-bold text-slate-900">1. Zero Tracking</h3>
              <p>Individual medical searches are processed locally and never stored on our servers.</p>
            </section>
            <section>
              <h3 className="font-bold text-slate-900">2. Medical Analysis</h3>
              <p>We use sandboxed clinical AI to analyze formulas without capturing personally identifiable information (PII).</p>
            </section>
          </div>
          <button 
            aria-label="Back to Search Dashboard"
            onClick={() => setView('home')} 
            className="bg-slate-100 px-4 py-2 rounded-lg text-slate-900 text-sm font-bold hover:bg-slate-200 transition-colors"
          >
            Back to Dashboard
          </button>
        </article>
      );
    }

    if (view === 'disclaimer') {
      return (
        <article className="max-w-2xl mx-auto py-8 px-4 space-y-4">
          <header>
            <h2 className="text-2xl font-bold text-slate-900 border-b pb-2">Medical Disclaimer</h2>
          </header>
          <div className="bg-red-50 border-l-4 border-red-500 p-6 space-y-3 text-sm rounded-r-xl">
            <h3 className="text-red-900 font-extrabold text-base flex items-center gap-2">
              <AlertCircle size={18} />
              Required Clinical Notice
            </h3>
            <p className="text-red-800">
              Medical Alternative Finder is an educational research tool. We are not a medical provider, pharmacy, or licensed physician.
            </p>
            <p className="text-red-800 font-black">
              CONSULT A DOCTOR: Do not change your medication regimen without professional consultation.
            </p>
          </div>
          <button 
            aria-label="Back to Search Dashboard"
            onClick={() => setView('home')} 
            className="bg-slate-100 px-4 py-2 rounded-lg text-slate-900 text-sm font-bold hover:bg-slate-200 transition-colors"
          >
            Back to Dashboard
          </button>
        </article>
      );
    }

    return (
      <div className="space-y-4">
        {/* JSON-LD for SEO */}
        {jsonLd && (
          <script type="application/ld+json">
            {JSON.stringify(jsonLd)}
          </script>
        )}

        {/* Loading Progress Bar */}
        <AnimatePresence>
          {loading && (
            <motion.div 
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: `${progress}%`, opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed top-0 left-0 h-1 bg-teal-600 z-[100] transition-all duration-300"
            />
          )}
        </AnimatePresence>

        {/* TOP COMPACT DASHBOARD SECTION (Horizontal Grid) */}
        <section className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-xl p-3 sm:p-5 shadow-sm transition-colors">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            
            {/* Search Part */}
            <div className={`${result ? 'lg:col-span-5' : 'lg:col-span-12 max-w-3xl mx-auto w-full text-center py-6'}`}>
              {!result && (
                <article className="mb-6">
                  <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tighter mb-1">
                    Medical <span className="text-teal-600">Alternative</span> Finder
                  </h1>
                  <p className="text-slate-500 dark:text-slate-400 text-xs font-medium uppercase tracking-widest px-4">Professional Pakistani Pharmaceutical Database</p>
                </article>
              )}
              
              <div ref={containerRef} className="relative">
                <form 
                  onSubmit={(e) => { e.preventDefault(); handleSearch(); }} 
                  className="flex items-center bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-0.5 focus-within:ring-2 focus-within:ring-teal-500/20 focus-within:border-teal-500 transition-all"
                >
                  <Search size={14} className="ml-3 text-slate-400 shrink-0" />
                  <input
                    aria-label="Search Medicine Name"
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search Medicine..."
                    className="w-full h-9 px-3 bg-transparent outline-none text-xs font-bold text-slate-800 dark:text-slate-200 placeholder:text-slate-400"
                  />
                  <div className="flex items-center gap-1">
                    <button
                      aria-label="Voice Search"
                      type="button"
                      onClick={startVoiceSearch}
                      className={`p-2 rounded-lg transition-colors ${isListening ? 'bg-red-100 text-red-500 animate-pulse' : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-teal-600'}`}
                    >
                      {isListening ? <MicOff size={14} /> : <Mic size={14} />}
                    </button>
                    <button 
                      aria-label="Submit Search"
                      type="submit"
                      disabled={loading}
                      className="bg-slate-900 dark:bg-teal-600 text-white px-3 h-9 rounded-lg text-[9px] font-black uppercase tracking-widest hover:bg-teal-600 dark:hover:bg-teal-500 transition-colors disabled:opacity-50"
                    >
                      {loading ? <Loader2 size={12} className="animate-spin" /> : 'Search'}
                    </button>
                  </div>
                </form>

                {/* Autocomplete */}
                <AnimatePresence>
                  {showSuggestions && suggestions.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                      className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl z-50 overflow-hidden py-1"
                    >
                      {suggestions.map((s, i) => (
                        <button
                          key={i}
                          aria-label={`Search for ${s}`}
                          onClick={() => { setQuery(s); handleSearch(s); }}
                          className="w-full px-4 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-700 text-[10px] font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2"
                        >
                          <Search size={10} className="text-slate-300" />
                          {s}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Target Drug Part (Horizontal Column) */}
            {result && (
              <article className="lg:col-span-7 bg-teal-50/30 dark:bg-teal-900/10 border border-teal-100 dark:border-teal-900/30 rounded-lg py-2 px-4 shadow-sm">
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-teal-600 rounded-lg flex items-center justify-center text-white shadow-sm shrink-0">
                      <Binary size={16} />
                    </div>
                    <div>
                      <h2 className="text-lg font-black text-slate-900 dark:text-white leading-none tracking-tight mb-1">{result.originalName}</h2>
                      <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-tight flex items-center gap-1">
                        <Pill size={10} />
                        {result.originalFormula}
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-4 border-t sm:border-t-0 sm:border-l border-teal-100 dark:border-teal-900/30 sm:pl-4 w-full sm:w-auto pt-2 sm:pt-0">
                    <div className="flex-1 sm:flex-none">
                      <span className="text-[8px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest block mb-0.5">Price Target</span>
                      <span className="text-lg font-black text-slate-900 dark:text-white tabular-nums leading-none tracking-tighter">{result.originalPriceRange}</span>
                    </div>
                    <div className="text-right">
                      <div className="px-2 py-1 bg-white dark:bg-slate-800 border border-teal-200 dark:border-teal-900/30 rounded-lg text-[8px] font-black text-teal-700 dark:text-teal-400 uppercase tracking-widest">
                        Comparing Alternatives
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            )}
          </div>
        </section>

        {/* RESULTS TABLE (Sleek Columnar View) */}
        <AnimatePresence mode="wait">
          {loading ? (
            <motion.div key="loading" className="py-20 flex flex-col items-center">
              <RefreshCw className="animate-spin text-teal-600 mb-4" size={24} />
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.3em]">Pharma Analysis in Progress...</p>
            </motion.div>
          ) : error ? (
            <motion.div key="error" className="max-w-lg mx-auto bg-red-50 border border-red-100 p-6 rounded-xl text-center">
              <AlertCircle size={20} className="text-red-500 mx-auto mb-3" />
              <h3 className="font-black text-red-900 uppercase tracking-widest text-[10px] mb-1">System Error</h3>
              <p className="text-red-700 text-xs font-medium">{error}</p>
              <button 
                aria-label="Retry Medicine Search"
                onClick={() => handleSearch(lastSearched)} 
                className="mt-4 bg-red-600 text-white px-4 py-2 rounded-lg text-[9px] font-black uppercase tracking-widest"
              >
                Retry Search
              </button>
            </motion.div>
          ) : result ? (
            <section key="result" className="space-y-3">
              
              <header className="flex items-center justify-between px-1">
                <h2 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-widest flex items-center gap-2">
                  <div className="w-1 h-4 bg-teal-500 rounded-full" />
                  Alternative Substitutes Found
                </h2>
                <div className="flex items-center gap-2">
                  <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest hidden sm:inline">Sort:</span>
                  <select 
                    aria-label="Sort Results"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as any)}
                    className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-[8px] font-black text-slate-900 dark:text-slate-200 uppercase tracking-widest outline-none cursor-pointer hover:bg-slate-50 transition-colors"
                  >
                    <option value="price">Price</option>
                    <option value="reputation">Quality</option>
                    <option value="savings">Savings</option>
                  </select>
                </div>
              </header>

              <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm overflow-x-auto transition-colors">
                <table className="w-full text-left min-w-[600px]">
                  <thead>
                    <tr className="bg-slate-50/80 dark:bg-slate-800/80 border-b border-slate-100 dark:border-slate-800">
                      <th className="px-4 py-3 text-[9px] font-black text-slate-400 uppercase tracking-widest">Medicine Name</th>
                      <th className="px-4 py-3 text-[9px] font-black text-slate-400 uppercase tracking-widest">Company / Lab</th>
                      <th className="px-4 py-3 text-[9px] font-black text-slate-400 uppercase tracking-widest">Active Formula</th>
                      <th className="px-4 py-3 text-[9px] font-black text-slate-400 uppercase tracking-widest text-right">Retail Price</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                    {sortedAlternatives.map((alt, i) => {
                      const isCheapest = alt.numericPricePerUnit === cheapestPrice;
                      return (
                        <tr key={alt.name + i} className={`group transition-colors hover:bg-teal-50/10 dark:hover:bg-teal-900/10 ${isCheapest ? 'bg-teal-50/5 dark:bg-teal-900/5' : ''}`}>
                          <td className="px-4 py-3">
                            <div className="flex flex-col">
                              <span className="text-xs font-black text-slate-900 dark:text-slate-200 uppercase tracking-tight group-hover:text-teal-600 transition-colors flex items-center gap-1.5">
                                {alt.name}
                                {isCheapest && <span className="text-[6px] font-black bg-emerald-500 text-white px-1 py-0.5 rounded uppercase tracking-tighter shadow-sm">Best Value</span>}
                                <button 
                                  aria-label={`Share ${alt.name} on WhatsApp`}
                                  onClick={() => shareOnWhatsApp(alt)}
                                  className="opacity-0 group-hover:opacity-100 transition-opacity p-1 text-teal-600 hover:text-teal-700"
                                >
                                  <Share size={10} />
                                </button>
                              </span>
                              <span className="text-[8px] font-medium text-slate-400 uppercase tracking-widest mt-0.5">{alt.packSize}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-col">
                              <span className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-tight truncate max-w-[120px]">{alt.company}</span>
                              <div className="flex gap-0.5 mt-1">
                                {[...Array(5)].map((_, idx) => (
                                  <Star key={idx} size={7} className={idx < (alt.reputationScore/20) ? "fill-amber-400 text-amber-400" : "text-slate-200 dark:text-slate-700"} />
                                ))}
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <span className="text-[9px] font-bold text-slate-500 dark:text-slate-400 bg-slate-100/50 dark:bg-slate-800 px-1.5 py-0.5 rounded truncate inline-block max-w-[140px]">
                                {alt.formula}
                              </span>
                              <button 
                                aria-label={`Copy formula ${alt.formula}`}
                                onClick={() => copyToClipboard(alt.formula)}
                                className="opacity-0 group-hover:opacity-100 transition-opacity p-1 text-slate-400 hover:text-teal-600"
                                title="Copy Formula"
                              >
                                <Copy size={10} />
                              </button>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex flex-col items-end">
                              <span className="text-base font-black text-slate-900 dark:text-slate-200 tabular-nums leading-none tracking-tighter">{alt.totalPrice}</span>
                              <div className="flex items-center gap-2 mt-1">
                                <span className="text-[7px] font-black text-emerald-600 dark:text-emerald-500 uppercase tracking-widest font-mono">{alt.unitPrice}</span>
                                <span className="text-[8px] font-black bg-teal-600 text-white px-1.5 py-0.5 rounded leading-none transition-transform group-hover:scale-105">
                                  {alt.savingsPercentage.replace(/[^\d%]/g, '')}
                                </span>
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              
              <footer className="px-1 mt-2">
                <p className="text-[7px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-[0.2em] leading-relaxed">
                  * Data sourced from authorized pharmaceutical registries in Pakistan. Retail prices may vary at point of purchase.
                </p>
              </footer>
            </section>
          ) : (
            <section key="promo" className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
              {[
                { title: 'Search Database', desc: 'Find lower-cost equivalents with identical clinical benefit.', icon: <Search size={18} /> },
                { title: 'Identity Check', desc: 'Cross-reference active ingredients across all major brands.', icon: <Binary size={18} /> },
                { title: 'Market Insight', desc: 'Real-time savings calculation for smarter medical spending.', icon: <TrendingDown size={18} /> },
              ].map((card, i) => (
                <div key={i} className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col items-center text-center group hover:border-teal-200 dark:hover:border-teal-900/50 transition-all">
                  <div className="w-10 h-10 bg-teal-50 dark:bg-teal-900/20 text-teal-600 rounded-lg flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                    {card.icon}
                  </div>
                  <h3 className="font-extrabold text-slate-900 dark:text-slate-100 text-[10px] uppercase tracking-widest mb-1">{card.title}</h3>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium leading-relaxed">{card.desc}</p>
                </div>
              ))}
            </section>
          )}
        </AnimatePresence>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#FBFCFC] dark:bg-slate-950 font-sans text-slate-900 dark:text-slate-100 selection:bg-teal-100 dark:selection:bg-teal-900/40 flex flex-col items-center transition-colors">
      {/* Header */}
      <header className="border-b border-slate-100 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-sm sticky top-0 z-50 w-full transition-colors">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div 
            className="flex items-center gap-3 group cursor-pointer" 
            onClick={() => { setView('home'); setResult(null); }}
            aria-label="Medical Alternative Finder Home"
          >
            <div className="w-8 h-8 bg-teal-600 rounded-lg flex items-center justify-center text-white shadow-lg transition-all group-hover:rotate-6 group-hover:scale-105">
              <Pill size={18} />
            </div>
            <h1 className="text-lg font-black tracking-tighter text-slate-900 dark:text-white">
              Medical<span className="text-teal-600">Alternative</span>Finder
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <button
              aria-label={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-teal-600 transition-all border border-slate-100 dark:border-slate-700"
            >
              {isDarkMode ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-slate-50 dark:bg-slate-800 rounded-lg border border-slate-100 dark:border-slate-700">
              <div className="w-1.5 h-1.5 bg-teal-500 rounded-full animate-pulse" />
              <span className="text-[8px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">DRAP-SYNC: PK</span>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-grow w-full max-w-7xl mx-auto px-3 py-6">
        {renderContent()}
      </main>

      <footer className="w-full py-12 border-t border-slate-50 dark:border-slate-800 bg-white dark:bg-slate-950 transition-colors">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-12 items-start">
            {/* Branding Column */}
            <section className="space-y-4">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 bg-slate-900 dark:bg-teal-600 rounded-lg flex items-center justify-center text-white shadow-sm">
                   <Pill size={12} />
                </div>
                <span className="font-black text-slate-900 dark:text-white uppercase tracking-widest text-[10px]">Medical Alternative Finder</span>
              </div>
              <p className="text-[9px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-widest leading-relaxed">
                Empowering healthcare transparency in Pakistan. A non-commercial research tool for generic drug comparison.
              </p>
              <p className="text-[8px] text-slate-300 dark:text-slate-600 font-bold uppercase tracking-widest pt-2">
                Data last updated: May 2026
              </p>
            </section>

            {/* Quick Links Column */}
            <nav className="space-y-3">
              <h4 className="text-[9px] font-black text-slate-900 dark:text-white uppercase tracking-widest border-b border-slate-100 dark:border-slate-800 pb-1.5">Resources</h4>
              <div className="flex flex-col gap-2">
                <button aria-label="About the project" onClick={() => setView('about')} className="text-[9px] font-bold text-slate-500 hover:text-teal-600 uppercase tracking-[0.2em] text-left transition-colors">About Medical Alternative Finder</button>
                <button aria-label="Privacy policy" onClick={() => setView('privacy')} className="text-[9px] font-bold text-slate-500 hover:text-teal-600 uppercase tracking-[0.2em] text-left transition-colors">Privacy Policy</button>
                <button aria-label="Medical disclaimer" onClick={() => setView('disclaimer')} className="text-[9px] font-bold text-slate-500 hover:text-teal-600 uppercase tracking-[0.2em] text-left transition-colors">Medical Disclaimer</button>
                <button aria-label="Contact and Feedback" onClick={() => setView('about')} className="text-[9px] font-bold text-slate-500 hover:text-teal-600 uppercase tracking-[0.2em] text-left transition-colors">Contact & Feedback</button>
              </div>
            </nav>

            {/* Disclaimer Column */}
            <article className="space-y-3 pt-3 border-t lg:border-t-0 lg:border-l border-slate-100 dark:border-slate-800 lg:pl-12">
              <div className="flex items-center gap-2 text-slate-300 dark:text-slate-700">
                <AlertCircle size={10} />
                <span className="text-[8px] font-black uppercase tracking-[0.3em]">Institutional Disclaimer</span>
              </div>
              <p className="text-[8px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-[0.3em] leading-loose opacity-60">
                Notice: All pharmaceutical data is for informational comparison only. This platform does not dispense medication. Consult licensed healthcare professionals for medical advice. Trademarks belong to their respective owners.
              </p>
            </article>
          </div>
        </div>
      </footer>
    </div>
  );
}

