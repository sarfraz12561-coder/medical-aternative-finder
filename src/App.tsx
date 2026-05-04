/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { Search, Pill, AlertCircle, Loader2, ShieldCheck, ChevronRight, Scale, HeartPulse, HardDrive } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { findAlternatives, MedicineInfo } from './services/geminiService';

export default function App() {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<MedicineInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<'home' | 'about' | 'privacy' | 'disclaimer'>('home');

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setLoading(true);
    setError(null);
    setView('home');
    try {
      const data = await findAlternatives(query);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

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

        {/* Improved Sleeker Search Bar */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2 }}
          className="max-w-xl mx-auto mb-10"
        >
          <form onSubmit={handleSearch} className="relative group">
            <div className="absolute inset-0 bg-blue-600/5 rounded-2xl blur-xl group-focus-within:bg-blue-600/10 transition-all"></div>
            <div className="relative flex items-center bg-white border border-slate-200 rounded-2xl shadow-lg shadow-slate-200/40 p-1.5 focus-within:border-blue-500 transition-all overflow-hidden">
              <div className="pl-4 text-slate-400">
                <Search size={20} />
              </div>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search medication (e.g. Lipitor)..."
                className="w-full h-12 px-4 bg-transparent outline-none text-slate-800 font-medium placeholder:text-slate-400"
              />
              <button 
                type="submit"
                disabled={loading}
                className="bg-slate-900 text-white px-6 h-12 rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-blue-600 transition-all disabled:opacity-50 shrink-0"
              >
                {loading ? <Loader2 size={16} className="animate-spin" /> : 'Find Formulas'}
              </button>
            </div>
          </form>
        </motion.div>

        {/* Results Area */}
        <AnimatePresence mode="wait">
          {loading && (
            <motion.div 
              key="loading"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="flex flex-col items-center py-12"
            >
              <div className="w-10 h-10 border-2 border-blue-100 border-t-blue-600 rounded-full animate-spin"></div>
              <p className="mt-4 text-xs font-bold text-slate-400 uppercase tracking-widest">Identifying Formula...</p>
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
                <div className="w-full lg:w-1/3 lg:sticky lg:top-20">
                  <div className="bg-slate-900 text-white rounded-3xl p-6 shadow-xl border border-white/5">
                    <div className="flex items-center gap-3 mb-6">
                      <div className="w-12 h-12 bg-blue-600/20 text-blue-400 rounded-2xl flex items-center justify-center border border-blue-500/30">
                        <Search size={22} />
                      </div>
                      <div>
                        <span className="text-[10px] font-black text-blue-400 uppercase tracking-widest block mb-1">Searched Product</span>
                        <h2 className="text-2xl font-black leading-tight">{result.originalName}</h2>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="bg-white/5 rounded-2xl p-4 border border-white/10">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Pharmacological Formula</p>
                        <p className="text-sm font-bold text-blue-400 leading-tight">{result.originalFormula}</p>
                      </div>

                      <div className="bg-white/5 rounded-2xl p-4 border border-white/10">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Market Price (PKR)</p>
                        <p className="text-2xl font-black text-white">{result.originalPriceRange}</p>
                      </div>

                      <div className="bg-amber-500/10 rounded-2xl p-4 border border-amber-500/20 text-amber-500">
                        <div className="flex gap-2 items-start">
                          <AlertCircle size={16} className="shrink-0 mt-0.5" />
                          <p className="text-[10px] font-black leading-snug">
                            CONSULT DOCTOR BEFORE SWITCHING. DOSAGE VARY PER BRAND.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Column: High Quality Alternatives */}
                <div className="w-full lg:w-2/3 space-y-4">
                  <div className="flex items-center justify-between mb-4 px-2">
                    <h3 className="font-black text-slate-900 text-xs uppercase tracking-[0.2em] flex items-center gap-2">
                      <ShieldCheck size={16} className="text-emerald-500" />
                      Reputable Alternatives
                    </h3>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Available in Pakistan</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {result.alternatives.map((alt, i) => (
                      <motion.div 
                        key={i}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className="bg-white p-5 rounded-3xl border border-slate-200 hover:border-blue-400 hover:shadow-lg transition-all group relative overflow-hidden"
                      >
                        {/* Savings Tag with Tooltip */}
                        <div className="absolute right-0 top-0 group/tooltip">
                          <span className="text-[10px] font-black bg-emerald-500 text-white px-3 py-1.5 rounded-bl-2xl uppercase tracking-tighter shadow-sm cursor-help block">
                            {alt.savingsPercentage}
                          </span>
                          <div className="absolute right-0 top-full mt-2 w-48 p-2 bg-slate-900 text-white text-[10px] font-bold rounded-xl opacity-0 invisible group-hover/tooltip:opacity-100 group-hover/tooltip:visible transition-all z-20 shadow-2xl pointer-events-none text-center">
                            Calculated against {result.originalName} market price
                            <div className="absolute -top-1 right-4 w-2 h-2 bg-slate-900 rotate-45"></div>
                          </div>
                        </div>

                        <div className="flex flex-col h-full justify-between">
                          <div>
                            <div className="flex justify-between items-start pr-16 mb-1">
                              <h4 className="text-lg font-black text-slate-900 group-hover:text-blue-600 transition-colors leading-tight truncate">{alt.name}</h4>
                            </div>
                            <p className="text-[10px] font-bold text-blue-600/70 tracking-widest uppercase mb-3 truncate">{alt.formula}</p>
                          </div>
                          
                          <div className="space-y-3">
                            <div className="flex items-center justify-between bg-slate-50/80 px-3 py-2 rounded-xl border border-slate-100">
                              <div className="text-[10px]">
                                <p className="font-black text-slate-800 uppercase tracking-tighter leading-none mb-1">{alt.company}</p>
                                <p className="text-slate-400 font-bold uppercase tracking-widest text-[8px]">{alt.packSize}</p>
                              </div>
                              <Scale size={14} className="text-slate-300" />
                            </div>

                            <div className="flex items-end justify-between pt-1">
                              <div className="bg-emerald-50 px-2 py-1 rounded-lg border border-emerald-100">
                                <p className="text-[9px] font-black text-emerald-700 uppercase tracking-tighter leading-none mb-0.5">Unit Price</p>
                                <p className="text-[10px] font-bold text-emerald-600 leading-none">{alt.unitPrice.replace(' per tab', '')}</p>
                              </div>
                              <div className="text-right">
                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">Total Estimate</p>
                                <p className="font-black text-slate-900 text-xl leading-none">{alt.totalPrice}</p>
                              </div>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>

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

