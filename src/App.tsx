/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { Search, Pill, AlertCircle, Loader2, ShieldCheck, ChevronRight, Scale, HeartPulse, HardDrive, Mic, MicOff, History as HistoryIcon, X, LayoutGrid, List as ListIcon, ArrowUpDown, Star } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { findAlternatives, MedicineInfo, getSuggestions, checkSpelling, SpellCheckResult } from './services/geminiService';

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
    return saved ? JSON.parse(saved) : [];
  });
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [lastSearched, setLastSearched] = useState('');
  const [spellCheck, setSpellCheck] = useState<SpellCheckResult | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [sortBy, setSortBy] = useState<'reputation' | 'price' | 'savings'>('reputation');
  
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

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

  // Autocomplete logic
  useEffect(() => {
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);

    if (query.length >= 2 && query !== lastSearched && !loading) {
      searchTimeoutRef.current = setTimeout(async () => {
        try {
          const list = await getSuggestions(query);
          if (list && list.length > 0) {
            setSuggestions(list);
            setShowSuggestions(true);
          } else {
            setShowSuggestions(false);
          }
        } catch (e) {
          setShowSuggestions(false);
        }
      }, 500); // Higher debounce to save quota
    } else {
      setShowSuggestions(false);
    }
  }, [query, lastSearched, loading]);

  // Loading Bar Simulation
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (loading) {
      setProgress(0);
      interval = setInterval(() => {
        setProgress(prev => {
          if (prev >= 90) return prev;
          return prev + Math.random() * 10;
        });
      }, 400);
    } else {
      setProgress(100);
      setTimeout(() => setProgress(0), 500);
    }
    return () => clearInterval(interval);
  }, [loading]);

  const handleSearch = async (targetQuery?: string) => {
    const searchTerm = targetQuery || query;
    if (!searchTerm.trim()) return;

    setLoading(true);
    setError(null);
    setResult(null);
    setSpellCheck(null);
    setShowSuggestions(false);
    setSuggestions([]);
    setLastSearched(searchTerm);
    setView('home');

    // Update history
    const newHistory = [searchTerm, ...history.filter(h => h !== searchTerm)].slice(0, 5);
    setHistory(newHistory);
    localStorage.setItem('med_search_history', JSON.stringify(newHistory));

    try {
      // Parallelize calls for 2x faster performance
      const [spell, data] = await Promise.all([
        checkSpelling(searchTerm),
        findAlternatives(searchTerm)
      ]);

      if (!spell.isCorrect && spell.suggestions && spell.suggestions.length > 0) {
        setSpellCheck(spell);
      }

      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred');
      setResult(null);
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
      const priceA = parseFloat(a.totalPrice.replace(/[^\d.]/g, '')) || 0;
      const priceB = parseFloat(b.totalPrice.replace(/[^\d.]/g, '')) || 0;
      return priceA - priceB;
    }
    if (sortBy === 'savings') {
      const saveA = parseFloat(a.savingsPercentage.replace(/[^\d.]/g, '')) || 0;
      const saveB = parseFloat(b.savingsPercentage.replace(/[^\d.]/g, '')) || 0;
      return saveB - saveA;
    }
    return 0;
  });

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
        <div className="text-center mb-8">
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
                  setSpellCheck(null);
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
            {spellCheck && (
              <motion.div
                initial={{ opacity: 0, h: 0 }}
                animate={{ opacity: 1, h: 'auto' }}
                className="mt-3 px-4 flex items-center gap-2 text-xs font-bold text-slate-500"
              >
                <span>Did you mean:</span>
                {spellCheck.suggestions?.map((s, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      setQuery(s);
                      handleSearch(s);
                    }}
                    className="text-blue-600 hover:underline px-2 py-1 bg-blue-50 rounded-lg"
                  >
                    {s}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Search History */}
          {!loading && history.length > 0 && query === '' && (
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              className="mt-6 flex flex-wrap gap-2 justify-center"
            >
              <div className="w-full text-center text-[10px] font-black text-slate-300 uppercase tracking-[0.2em] mb-2 flex items-center justify-center gap-2">
                <HistoryIcon size={12} />
                Recent Searches
              </div>
              {history.map((h, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setQuery(h);
                    handleSearch(h);
                  }}
                  className="bg-slate-50 text-slate-500 px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-100 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-100 transition-all flex items-center gap-1.5"
                >
                  {h}
                </button>
              ))}
              <button 
                onClick={() => {
                  setHistory([]);
                  localStorage.removeItem('med_search_history');
                }}
                className="text-slate-300 hover:text-red-400 p-1"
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
              className="flex flex-col items-center py-20"
            >
              <div className="relative">
                <div className="w-16 h-16 border-4 border-blue-50 border-t-blue-600 rounded-full animate-spin"></div>
                <div className="absolute inset-0 flex items-center justify-center text-blue-600">
                  <Pill size={24} className="animate-pulse" />
                </div>
              </div>
              <p className="mt-6 text-xs font-black text-slate-400 uppercase tracking-widest animate-pulse">Searching Pakistani Market...</p>
              <div className="w-48 h-1 bg-slate-100 rounded-full mt-4 overflow-hidden">
                <motion.div 
                  initial={{ x: '-100%' }}
                  animate={{ x: '100%' }}
                  transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
                  className="w-full h-full bg-blue-600"
                />
              </div>
            </motion.div>
          )}

          {error && (
            <motion.div 
              key="error"
              className="max-w-lg mx-auto p-4 bg-red-50 border border-red-100 rounded-xl flex gap-3 items-start"
            >
              <AlertCircle size={18} className="text-red-500" />
              <div className="text-xs">
                <h3 className="font-bold text-red-900">System Error</h3>
                <p className="text-red-700 mt-1">{error}</p>
              </div>
            </motion.div>
          )}

          {result && !loading && (
            <motion.div 
              key="result"
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              className="max-w-6xl mx-auto"
            >
              <div className="flex flex-col lg:flex-row gap-6 items-start">
                {/* Left Column: Searched Product Info */}
                <div className="w-full lg:w-1/4 lg:sticky lg:top-20 shrink-0">
                  <div className="bg-white rounded-xl p-3 shadow-md shadow-slate-200/30 border border-slate-100">
                    <div className="flex items-center gap-2 mb-3 pb-3 border-b border-slate-50">
                      <div className="w-7 h-7 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center shrink-0">
                        <Search size={12} />
                      </div>
                      <div className="min-w-0">
                        <span className="text-[7px] font-black text-slate-400 uppercase tracking-widest block leading-none mb-0.5">Original</span>
                        <h2 className="text-sm font-black text-slate-900 leading-tight truncate">{result.originalName}</h2>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="bg-slate-50/50 rounded-lg p-2 border border-slate-100/50">
                        <p className="text-[7px] font-bold text-slate-400 uppercase tracking-[0.1em] mb-0.5">Formula</p>
                        <p className="text-[10px] font-bold text-blue-600 leading-snug">{result.originalFormula}</p>
                      </div>

                      <div className="bg-slate-50/50 rounded-lg p-2 border border-slate-100/50">
                        <p className="text-[7px] font-bold text-slate-400 uppercase tracking-[0.1em] mb-0.5">Price</p>
                        <p className="text-base font-black text-slate-900 leading-none">{result.originalPriceRange}</p>
                      </div>

                      <div className="bg-amber-50 rounded-lg p-2 border border-amber-100 text-amber-600">
                        <div className="flex gap-1.5 items-center">
                          <AlertCircle size={10} className="shrink-0" />
                          <p className="text-[7px] font-black uppercase tracking-tighter">
                            Consult doctor first
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Column: High Quality Alternatives */}
                <div className="w-full lg:w-3/4 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-2 px-2 gap-3">
                    <h3 className="font-black text-slate-900 text-xs uppercase tracking-[0.2em] flex items-center gap-2">
                      <ShieldCheck size={16} className="text-emerald-500" />
                      Quality Verified Alternatives
                    </h3>
                    
                    <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl">
                      <div className="flex items-center gap-1.5 px-3">
                        <ArrowUpDown size={12} className="text-slate-400" />
                        <select 
                          value={sortBy}
                          onChange={(e) => setSortBy(e.target.value as any)}
                          className="bg-transparent text-[10px] font-black uppercase tracking-widest outline-none text-slate-600 cursor-pointer"
                        >
                          <option value="reputation">Sort by Quality</option>
                          <option value="price">Sort by Price</option>
                          <option value="savings">Sort by Savings</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden"
                  >
                    <div className="overflow-x-auto">
                      <table className="w-full text-left min-w-[500px]">
                        <thead>
                          <tr className="bg-slate-50/80 border-b border-slate-100">
                            <th className="px-4 py-3 text-[9px] font-black text-slate-400 uppercase tracking-[0.15em]">Medicine & Type</th>
                            <th className="px-4 py-3 text-[9px] font-black text-slate-400 uppercase tracking-[0.15em]">Company</th>
                            <th className="px-4 py-3 text-[9px] font-black text-slate-400 uppercase tracking-[0.15em] text-right">Pricing & Saving</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                          {sortedAlternatives.map((alt, i) => (
                            <tr key={alt.name + i} className="hover:bg-blue-50/30 transition-all group">
                              <td className="px-4 py-4">
                                <div className="flex flex-col">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-black text-slate-900 text-sm group-hover:text-blue-600 transition-colors uppercase tracking-tight">{alt.name}</span>
                                    {alt.reputationScore >= 90 && (
                                      <span className="text-[6px] font-black bg-emerald-500 text-white px-1 py-0.5 rounded-full uppercase tracking-widest">Top Tier</span>
                                    )}
                                  </div>
                                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter mt-1 line-clamp-1">{alt.formula}</span>
                                </div>
                              </td>
                              <td className="px-4 py-4">
                                <div className="flex flex-col">
                                  <div className="flex items-center gap-1 text-amber-500 mb-0.5">
                                    <Star size={9} className="fill-amber-500" />
                                    <span className="text-[8px] font-black">{alt.reputationScore}</span>
                                  </div>
                                  <span className="text-[9px] font-black text-slate-700 uppercase tracking-tight line-clamp-1">{alt.company}</span>
                                  <span className="text-[8px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">{alt.packSize}</span>
                                </div>
                              </td>
                              <td className="px-4 py-4 text-right">
                                <div className="flex items-center justify-end gap-3">
                                  <div className="flex flex-col text-right">
                                    <span className="font-black text-slate-900 text-base tabular-nums leading-none">{alt.totalPrice}</span>
                                    <span className="text-[9px] text-emerald-600 font-bold mt-1 line-clamp-1">{alt.unitPrice}</span>
                                  </div>
                                  <div className="flex flex-col items-center justify-center p-1.5 rounded-xl bg-emerald-50 border border-emerald-100 min-w-[55px]">
                                    <span className="text-[10px] font-black text-emerald-700 leading-none">{alt.savingsPercentage}</span>
                                    <span className="text-[7px] font-black text-emerald-600 uppercase tracking-tighter mt-0.5">Save</span>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </motion.div>

                  {/* Safety Disclaimer */}
                  <div className="bg-slate-900 text-white p-6 rounded-[2rem] shadow-xl mt-6 border border-white/5">
                    <div className="flex gap-4 items-start">
                      <AlertCircle size={20} className="text-amber-500 shrink-0 mt-0.5" />
                      <div className="space-y-2">
                        <h4 className="text-xs font-black uppercase tracking-widest text-amber-500">Legal Safety Disclaimer</h4>
                        <p className="text-[11px] text-slate-400 leading-relaxed font-medium">
                          {result.disclaimer} Always verify prices with your local pharmacist as prices in Pakistan can fluctuate.
                        </p>
                      </div>
                    </div>
                  </div>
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
    <div className="min-h-screen bg-[#FDFEFE] font-sans text-slate-900 selection:bg-blue-100 flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-100 bg-white/95 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2 group cursor-pointer" onClick={() => { setView('home'); setResult(null); }}>
            <div className="w-7 h-7 bg-blue-600 rounded-lg flex items-center justify-center text-white transition-all group-hover:rotate-12">
              <Pill size={16} />
            </div>
            <span className="text-lg font-black tracking-tighter text-slate-900">
              Medical<span className="text-blue-600">Alt</span>
            </span>
          </div>
          <nav className="flex items-center gap-4 md:gap-8">
            <button onClick={() => setView('about')} className="text-[10px] font-black text-slate-400 hover:text-slate-900 transition-colors uppercase tracking-[0.2em]">About</button>
            <button onClick={() => setView('disclaimer')} className="text-[10px] font-black bg-slate-900 text-white px-3 py-1.5 rounded-lg hover:bg-blue-600 transition-all uppercase tracking-[0.2em]">
              Legal
            </button>
          </nav>
        </div>
      </header>

      <main className="flex-grow max-w-5xl mx-auto px-4 py-8 w-full">
        {renderContent()}
      </main>

      <footer className="mt-auto py-8 border-t border-slate-50 bg-white">
        <div className="max-w-5xl mx-auto px-4 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="text-center md:text-left">
            <div className="flex items-center justify-center md:justify-start gap-2 mb-2">
              <Pill className="text-blue-600" size={18} />
              <span className="font-black text-slate-900">Medical Alternative Finder</span>
            </div>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest max-w-xs">
              Quality pharmaceutical alternatives in Pakistan. Find trusted formulas and save safely.
            </p>
          </div>
          
          <div className="flex gap-6 items-center">
            <button onClick={() => setView('privacy')} className="text-[10px] font-black text-slate-400 hover:text-slate-900 uppercase tracking-widest">Privacy</button>
            <div className="h-1 w-1 bg-slate-200 rounded-full"></div>
            <a href="mailto:sarfraz12561@gmail.com" className="text-[10px] font-black text-slate-400 hover:text-slate-900 uppercase tracking-widest">Contact Support</a>
          </div>

          <div className="text-[9px] text-slate-300 font-bold uppercase tracking-[0.2em]">
            &copy; {new Date().getFullYear()} Medical Alternative Finder. Pakistan.
          </div>
        </div>
      </footer>
    </div>
  );
}

