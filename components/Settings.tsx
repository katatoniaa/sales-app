
import React, { useState, useMemo } from 'react';
import { 
  Database, Download, RefreshCw, ExternalLink, Key, List, Truck, 
  Briefcase, Package, Plus, Trash2, Search, X, Check, Info, Sparkles, FolderOpen, ChevronRight, LayoutGrid
} from 'lucide-react';
import { AppSettings } from '../types';
import { INITIAL_SERVICES, INITIAL_FOURNISSEURS, INITIAL_PRODUIT } from '../constants';

interface SettingsProps {
  settings: AppSettings;
  setSettings: (settings: AppSettings) => void;
  onExportLocal: () => void;
  services: string[];
  fournisseurs: string[];
  produit: string[];
  categorizedProduits: Record<string, string[]>;
  onAddService: (val: string) => void;
  onDeleteService: (val: string) => void;
  onAddFournisseur: (val: string) => void;
  onDeleteFournisseur: (val: string) => void;
  onAddProduit: (val: string, category: string) => void;
  onDeleteProduit: (val: string) => void;
}

type ListTab = 'services' | 'fournisseurs' | 'produits';

const Settings: React.FC<SettingsProps> = ({ 
  settings, setSettings, onExportLocal,
  services, fournisseurs, produit, categorizedProduits,
  onAddService, onDeleteService,
  onAddFournisseur, onDeleteFournisseur,
  onAddProduit, onDeleteProduit
}) => {
  const [isKeyUpdating, setIsKeyUpdating] = useState(false);
  const [activeListTab, setActiveListTab] = useState<ListTab>('fournisseurs');
  const [searchTerm, setSearchTerm] = useState('');
  const [newItemValue, setNewItemValue] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALIMENTATION');
  const [deletingItem, setDeletingItem] = useState<string | null>(null);

  const handleUpdateApiKey = async () => {
    setIsKeyUpdating(true);
    try {
      if ((window as any).aistudio && typeof (window as any).aistudio.openSelectKey === 'function') {
        await (window as any).aistudio.openSelectKey();
      }
    } catch (err) { console.error(err); } finally { setTimeout(() => setIsKeyUpdating(false), 1000); }
  };

  const isDefault = (item: string, type: ListTab) => {
    const defaults = type === 'services' ? INITIAL_SERVICES : type === 'fournisseurs' ? INITIAL_FOURNISSEURS : INITIAL_PRODUIT;
    return defaults.includes(item.toUpperCase());
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemValue.trim()) return;
    const val = newItemValue.trim().toUpperCase();
    if (activeListTab === 'services') onAddService(val);
    else if (activeListTab === 'fournisseurs') onAddFournisseur(val);
    else if (activeListTab === 'produits') onAddProduit(val, selectedCategory);
    setNewItemValue('');
  };

  return (
    <div className="space-y-8 pb-32 animate-fade-in-up">
      <div className="bg-white p-8 rounded-3xl shadow-sm border border-zinc-200 transition-all hover:shadow-lg">
        <h2 className="text-2xl font-black mb-8 flex items-center gap-3 text-zinc-900"><Key className="text-indigo-600" /> Configuration API OpenAI</h2>
        <div className="bg-indigo-50/50 p-6 rounded-2xl border border-indigo-100 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex-1">
            <h4 className="font-bold text-indigo-900 mb-1">Intelligence Artificielle</h4>
            <p className="text-xs text-indigo-600/70 font-medium leading-relaxed">Clé nécessaire pour l'extraction OCR et la classification automatique des types de produits (Configuration via AI Studio).</p>
          </div>
          <button onClick={handleUpdateApiKey} disabled={isKeyUpdating} className="w-full md:w-auto px-8 py-3.5 bg-indigo-600 text-white rounded-xl font-black text-sm flex items-center justify-center gap-2 hover:bg-indigo-700 transition-all active:scale-95 disabled:opacity-50 shadow-lg shadow-indigo-100">
            {isKeyUpdating ? <RefreshCw size={18} className="animate-spin" /> : <Key size={18} />} Gérer la clé API
          </button>
        </div>
      </div>

      <div className="bg-white rounded-[40px] shadow-sm border border-zinc-200 overflow-hidden transition-all hover:shadow-2xl flex flex-col h-[750px]">
        <div className="p-8 pb-4">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-black flex items-center gap-3 text-zinc-900"><List className="text-indigo-600" /> Gestion des Bases</h2>
            <div className="bg-indigo-50 px-4 py-2 rounded-xl border border-indigo-100"><span className="text-[10px] font-black text-indigo-600 uppercase tracking-widest">Base Danialand Cloud</span></div>
          </div>
          <div className="flex bg-zinc-100 p-1.5 rounded-2xl mb-8">
            <button type="button" onClick={() => { setActiveListTab('fournisseurs'); setSearchTerm(''); }} className={`flex-1 py-3.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 ${activeListTab === 'fournisseurs' ? 'bg-white text-indigo-600 shadow-md' : 'text-zinc-400'}`}><Truck size={16} /> Fournisseurs</button>
            <button type="button" onClick={() => { setActiveListTab('services'); setSearchTerm(''); }} className={`flex-1 py-3.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 ${activeListTab === 'services' ? 'bg-white text-indigo-600 shadow-md' : 'text-zinc-400'}`}><Briefcase size={16} /> Services</button>
            <button type="button" onClick={() => { setActiveListTab('produits'); setSearchTerm(''); }} className={`flex-1 py-3.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 ${activeListTab === 'produits' ? 'bg-white text-indigo-600 shadow-md' : 'text-zinc-400'}`}><Package size={16} /> Produits</button>
          </div>

          <form onSubmit={handleAddItem} className="space-y-4 mb-8">
            <div className="flex gap-3">
              {activeListTab === 'produits' && (
                <select value={selectedCategory} onChange={e => setSelectedCategory(e.target.value)} className="w-48 px-4 py-4 bg-zinc-50 border-2 border-transparent rounded-[24px] focus:bg-white focus:border-indigo-500 font-bold text-xs outline-none appearance-none">
                  {Object.keys(categorizedProduits).map(cat => <option key={cat} value={cat}>{cat}</option>)}
                </select>
              )}
              <div className="relative flex-1">
                <Plus className="absolute left-5 top-1/2 -translate-y-1/2 text-indigo-400" size={20} />
                <input type="text" placeholder={`Ajouter un élément...`} value={newItemValue} onChange={(e) => setNewItemValue(e.target.value)} className="w-full pl-14 pr-6 py-4 bg-zinc-50 border-2 border-transparent rounded-[24px] focus:bg-white focus:border-indigo-500 transition-all font-bold text-sm" />
              </div>
              <button type="submit" onClick={handleAddItem} className="px-8 py-4 bg-indigo-600 text-white rounded-[24px] font-black text-xs uppercase shadow-xl hover:bg-indigo-700 transition-all">Valider</button>
            </div>
            <div className="relative group">
              <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-zinc-400 group-focus-within:text-indigo-600 transition-colors" size={18} />
              <input type="text" placeholder="Filtrer la liste..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-14 pr-6 py-3 bg-white border-2 border-zinc-100 rounded-2xl focus:border-indigo-500 transition-all font-bold text-xs text-zinc-600" />
            </div>
          </form>
        </div>

        <div className="flex-1 overflow-y-auto px-8 pb-10 custom-scrollbar">
          {activeListTab === 'produits' ? (
            <div className="space-y-10">
              {Object.entries(categorizedProduits).map(([cat, items]) => {
                // Fix: explicit cast to string[] to resolve the 'unknown' type error
                const filteredItems = (items as string[]).filter(i => i.toLowerCase().includes(searchTerm.toLowerCase()));
                if (searchTerm && filteredItems.length === 0) return null;
                return (
                  <div key={cat} className="space-y-4">
                    <div className="flex items-center gap-3 px-2 border-b border-zinc-100 pb-2">
                      <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl"><FolderOpen size={16} /></div>
                      <h4 className="font-black text-zinc-800 text-sm tracking-tight">{cat} <span className="text-zinc-400 font-medium ml-2 text-xs">({filteredItems.length} items)</span></h4>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {filteredItems.map(item => (
                        <div key={item} className={`flex items-center justify-between p-4 bg-zinc-50 border-2 border-transparent rounded-2xl group hover:bg-white hover:border-indigo-100 hover:shadow-md transition-all ${deletingItem === item ? 'bg-rose-50 border-rose-100' : ''}`}>
                          <span className="text-xs font-bold text-zinc-700 uppercase truncate flex-1 pr-2">{item}</span>
                          {deletingItem === item ? (
                            <div className="flex gap-1">
                              <button type="button" onClick={() => { onDeleteProduit(item); setDeletingItem(null); }} className="p-1.5 bg-rose-600 text-white rounded-lg"><Check size={14} /></button>
                              <button type="button" onClick={() => setDeletingItem(null)} className="p-1.5 bg-zinc-200 text-zinc-600 rounded-lg"><X size={14} /></button>
                            </div>
                          ) : (
                            <button type="button" onClick={() => setDeletingItem(item)} className="p-2 text-zinc-300 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-all"><Trash2 size={14} /></button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {/* Added explicit cast to string[] to resolve the 'unknown' type error */}
              {((activeListTab === 'fournisseurs' ? fournisseurs : services) as string[])
                .filter(i => i.toLowerCase().includes(searchTerm.toLowerCase()))
                .map(item => (
                  <div key={item} className={`flex items-center justify-between p-4 bg-zinc-50 border-2 border-transparent rounded-2xl group hover:bg-white hover:border-indigo-100 hover:shadow-md transition-all ${deletingItem === item ? 'bg-rose-50 border-rose-100' : ''}`}>
                    <span className="text-xs font-bold text-zinc-700 uppercase truncate flex-1 pr-2">{item}</span>
                    {deletingItem === item ? (
                      <div className="flex gap-1">
                        <button type="button" onClick={() => { activeListTab === 'fournisseurs' ? onDeleteFournisseur(item) : onDeleteService(item); setDeletingItem(null); }} className="p-1.5 bg-rose-600 text-white rounded-lg"><Check size={14} /></button>
                        <button type="button" onClick={() => setDeletingItem(null)} className="p-1.5 bg-zinc-200 text-zinc-600 rounded-lg"><X size={14} /></button>
                      </div>
                    ) : (
                      <button type="button" onClick={() => setDeletingItem(item)} className="p-2 text-zinc-300 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-all"><Trash2 size={14} /></button>
                    )}
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>

      <div className="bg-zinc-900 p-12 rounded-[48px] text-white relative overflow-hidden shadow-2xl transition-all hover:scale-[1.01]">
        <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-10">
          <div className="max-w-md">
            <h2 className="text-4xl font-black mb-6">Expertise IA</h2>
            <p className="text-zinc-400 font-medium leading-relaxed mb-8">Le système apprend chaque nouveau fournisseur et chaque produit (ex: poulet, thon) et les classe automatiquement par type (Alimentation, Maintenance, etc.).</p>
            <button onClick={onExportLocal} className="px-10 py-5 bg-white text-zinc-900 rounded-[24px] font-black text-xs uppercase shadow-xl hover:-translate-y-1 transition-all flex items-center gap-3"><Download size={20} /> Exporter Historique CSV</button>
          </div>
          <div className="w-32 h-32 md:w-48 md:h-48 bg-indigo-600 rounded-[40px] flex items-center justify-center transform rotate-12 shadow-2xl opacity-80"><Database size={80} className="text-white" /></div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
