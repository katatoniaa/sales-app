
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Layout from './components/Layout';
import InvoiceForm from './components/InvoiceForm';
import Dashboard from './components/Dashboard';
import Settings from './components/Settings';
import { InvoiceEntry, UserRole, AppTab, LineItem, Company } from './types';
import { INITIAL_SERVICES, INITIAL_FOURNISSEURS, INITIAL_PRODUITS_CATEGORIZED } from './constants';
import { storageService } from './services/storageService';
import { 
  motion, 
  AnimatePresence 
} from 'motion/react';
import { Trash2, RefreshCw, X, Check, Search, Inbox, FileText, Truck, AlertTriangle, ChevronRight, Package, Calculator, Sparkles, AlertCircle, Trash } from 'lucide-react';


const generateUUID = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
};

const formatMAD = (val: number | string | undefined | null) => {
  if (val === null || val === undefined) return '0,00';
  const num = typeof val === 'string' ? parseFloat(val.replace(',', '.')) : val;
  if (isNaN(num)) return '0,00';
  return num.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const formatQty = (val: number | string | undefined | null) => {
  if (val === null || val === undefined) return '0';
  const num = typeof val === 'string' ? parseFloat(val.replace(',', '.')) : val;
  if (isNaN(num)) return '0';
  return num.toLocaleString('fr-FR', { maximumFractionDigits: 3 });
};

const App: React.FC = () => {
  const [userRole, setUserRole] = useState<UserRole>('ADMIN');
  const [activeTab, setActiveTab] = useState<AppTab>('new');
  const [entries, setEntries] = useState<InvoiceEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedEntry, setSelectedEntry] = useState<InvoiceEntry | null>(null);
  
  const [customServices, setCustomServices] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('custom_services');
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });
  
  const [customFournisseurs, setCustomFournisseurs] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('custom_fournisseurs');
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });
  
  const [customProduits, setCustomProduits] = useState<Record<string, string[]>>(() => {
    try {
      const saved = localStorage.getItem('custom_produits_categorized_v2');
      return saved ? JSON.parse(saved) : {};
    } catch { return {}; }
  });

  const fetchData = useCallback(async () => {
    setIsRefreshing(true);
    setSyncError(null);
    try {
      const [invoiceData, dbFournisseurs, dbServices, dbProduits] = await Promise.all([
        storageService.fetchEntries(),
        storageService.fetchReferences('fournisseurs'),
        storageService.fetchReferences('services'),
        storageService.fetchReferences('produits')
      ]);

      setEntries(Array.isArray(invoiceData) ? invoiceData : []);
      const uniqueFournisseurs = [...new Set(invoiceData.map(i => i.fournisseur?.trim().toUpperCase()).filter(Boolean))] as string[];
      const uniqueServices = [...new Set(invoiceData.map(i => i.service?.trim().toUpperCase()).filter(Boolean))] as string[];
      const uniqueProduits = [...new Set(invoiceData.map(i => i.produit?.trim().toUpperCase()).filter(Boolean))] as string[];

      setCustomFournisseurs(prev => [...new Set([...prev, ...dbFournisseurs, ...uniqueFournisseurs])].sort());
      setCustomServices(prev => [...new Set([...prev, ...dbServices, ...uniqueServices])].sort());

      const allFetchedProduits = [...new Set([...dbProduits, ...uniqueProduits])].sort();
      if (allFetchedProduits.length > 0) {
        setCustomProduits(prev => {
          const updated = { ...prev };
          const allExisting = Object.values(updated).flat().map((i: unknown) => String(i).toUpperCase());
          const newProducts = allFetchedProduits.filter(p => !allExisting.includes(p.toUpperCase()));
          
          if (newProducts.length > 0) {
            if (!updated['DIVERS']) updated['DIVERS'] = [];
            updated['DIVERS'] = [...new Set([...updated['DIVERS'], ...newProducts])].sort();
          }
          return updated;
        });
      }

    } catch (err: any) {
      console.error("Fetch error:", err);
      setSyncError("Échec de synchronisation Cloud. Mode local actif.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => { localStorage.setItem('custom_services', JSON.stringify(customServices)); }, [customServices]);
  useEffect(() => { localStorage.setItem('custom_fournisseurs', JSON.stringify(customFournisseurs)); }, [customFournisseurs]);
  useEffect(() => { localStorage.setItem('custom_produits_categorized_v2', JSON.stringify(customProduits)); }, [customProduits]);

  const servicesList = useMemo(() => [...new Set([...INITIAL_SERVICES, ...customServices])].sort(), [customServices]);
  const fournisseursList = useMemo(() => [...new Set([...INITIAL_FOURNISSEURS, ...customFournisseurs])].sort(), [customFournisseurs]);
  
  const categorizedProduits = useMemo(() => {
    const result: Record<string, string[]> = JSON.parse(JSON.stringify(INITIAL_PRODUITS_CATEGORIZED));
    Object.entries(customProduits).forEach(([cat, items]) => {
      const upperCat = cat.toUpperCase();
      if (!result[upperCat]) result[upperCat] = [];
      result[upperCat] = [...new Set([...result[upperCat], ...(items as string[]).map(i => i.toUpperCase())])].sort();
    });
    return result;
  }, [customProduits]);

  const flatProduits = useMemo(() => Object.values(categorizedProduits).flat(), [categorizedProduits]);

  const handleAddService = async (name: string) => {
    const trimmed = name?.trim().toUpperCase();
    if (!trimmed) return;
    
    if (INITIAL_SERVICES.includes(trimmed) || customServices.includes(trimmed)) return;
    
    setCustomServices(prev => [...new Set([...prev, trimmed])].sort());
    storageService.syncReference('services', trimmed).catch(e => console.error(e));
  };

  const handleAddFournisseur = async (name: string) => {
    const trimmed = name?.trim().toUpperCase();
    if (!trimmed) return;
    
    if (INITIAL_FOURNISSEURS.includes(trimmed) || customFournisseurs.includes(trimmed)) {
      return;
    }
    
    setCustomFournisseurs(prev => [...new Set([...prev, trimmed])].sort());
    storageService.syncReference('fournisseurs', trimmed).catch(err => console.error("Sync Error:", err));
  };

  const handleAddProduitCategorized = async (item: string, category: string = "DIVERS") => {
    const trimmedItem = item?.trim().toUpperCase();
    const trimmedCat = category?.trim().toUpperCase() || "DIVERS";
    if (!trimmedItem) return;
    const allExisting = Object.values(categorizedProduits).flat();
    if (allExisting.includes(trimmedItem)) return;

    setCustomProduits(prev => {
      const updated = { ...prev };
      if (!updated[trimmedCat]) updated[trimmedCat] = [];
      updated[trimmedCat] = [...new Set([...updated[trimmedCat], trimmedItem])].sort();
      return updated;
    });
    storageService.syncReference('produits', trimmedItem).catch(e => console.error(e));
  };

  const handleAddMultipleProduitsClasses = async (mapping: Record<string, string[]>) => {
    const allExisting = Object.values(categorizedProduits).flat();
    for (const [cat, items] of Object.entries(mapping)) {
      for (const item of items) {
        if (!allExisting.includes(item.toUpperCase())) {
          await handleAddProduitCategorized(item, cat);
        }
      }
    }
  };

  const handleSaveEntry = async (entryData: any) => {
    if (entryData.fournisseur) await handleAddFournisseur(entryData.fournisseur);
    if (entryData.service) await handleAddService(entryData.service);
    if (entryData.produit) await handleAddProduitCategorized(entryData.produit, entryData.categorie || "DIVERS");

    const newEntry: InvoiceEntry = {
      ...entryData,
      id: generateUUID(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: 'PENDING',
      extractionJson: JSON.stringify({ lineItems: entryData.lineItems || [], status: 'PENDING' })
    };
    
    const result = await storageService.syncEntry(newEntry);
    if (result.success && result.data) {
      setEntries(prev => [result.data!, ...prev]);
      return { success: true };
    }
    return { success: false, error: result.error };
  };

  const handleDeleteEntry = async (id: string) => {
    setDeletingId(id);
    const result = await storageService.deleteEntry(id);
    if (result.success) {
      setEntries(prev => prev.filter(e => e.id !== id));
      setConfirmDeleteId(null);
    } else {
      setSyncError(result.error || "Erreur lors de la suppression.");
    }
    setDeletingId(null);
  };

  const duplicateStats = useMemo(() => {
    const refAmountCounts: Record<string, number> = {};
    const dateAmountCounts: Record<string, number> = {};
    entries.forEach(e => {
      const cleanRef = (e.bl_nf || '').trim().replace(/[^a-z0-9]/gi, '').toLowerCase();
      const date = (e.date || '').trim();
      const montant = Math.round(Number(e.montantTtc || 0) * 100);
      if (cleanRef !== '') {
        const keyRA = `RA-${cleanRef}-${montant}`;
        refAmountCounts[keyRA] = (refAmountCounts[keyRA] || 0) + 1;
      }
      const keyDA = `DA-${date}-${montant}`;
      dateAmountCounts[keyDA] = (dateAmountCounts[keyDA] || 0) + 1;
    });
    return { refAmountCounts, dateAmountCounts };
  }, [entries]);

  const handleUpdateStatus = async (id: string, newStatus: 'PENDING' | 'PAID' | 'ON_HOLD') => {
    const entryToUpdate = entries.find(e => e.id === id);
    if (!entryToUpdate) return;
    
    const updatedEntry = { ...entryToUpdate, status: newStatus };
    const result = await storageService.syncEntry(updatedEntry);
    
    if (result.success && result.data) {
      setEntries(prev => prev.map(e => e.id === id ? result.data! : e));
      if (selectedEntry?.id === id) {
        setSelectedEntry(result.data!);
      }
    } else {
      setSyncError(result.error || "Erreur de mise à jour du statut.");
    }
  };

  const DeleteConfirmModal = ({ id, onClose }: { id: string, onClose: () => void }) => {
    const entry = entries.find(e => e.id === id);
    if (!entry) return null;
    return (
      <motion.div 
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 z-[200] bg-zinc-900/60 backdrop-blur-md flex items-center justify-center p-6" onClick={onClose}>
        <motion.div 
          initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
          className="bg-white rounded-[40px] p-10 max-w-md w-full shadow-2xl border-4 border-rose-50" onClick={(e: any) => e.stopPropagation()}>
          <div className="w-20 h-20 bg-rose-100 text-rose-600 rounded-3xl flex items-center justify-center mx-auto mb-8"><Trash size={40} /></div>
          <h3 className="text-2xl font-black text-zinc-900 text-center mb-4 uppercase tracking-tight">Supprimer ?</h3>
          <p className="text-zinc-500 font-medium text-center mb-8 text-sm leading-relaxed">
            Supprimer la pièce pour <span className="font-black text-zinc-800">{entry.fournisseur}</span> de <span className="font-black text-zinc-800">{formatMAD(entry.montantTtc)} MAD</span> ?
          </p>
          <div className="flex flex-col gap-4">
            <button onClick={() => handleDeleteEntry(id)} disabled={deletingId === id} className="w-full py-5 bg-rose-600 text-white rounded-[24px] font-black text-xs uppercase tracking-widest shadow-lg hover:bg-rose-700 transition-all flex items-center justify-center gap-3 disabled:opacity-50">
              {deletingId === id ? <RefreshCw size={18} className="animate-spin" /> : <Trash size={18} />} Confirmer
            </button>
            <button onClick={onClose} disabled={deletingId === id} className="w-full py-5 bg-zinc-100 text-zinc-500 rounded-[24px] font-black text-xs uppercase tracking-widest hover:bg-zinc-200 transition-all disabled:opacity-50">Annuler</button>
          </div>
        </motion.div>
      </motion.div>
    );
  };

  const DetailModal = ({ entry, onClose }: { entry: InvoiceEntry, onClose: () => void }) => {
    let items: LineItem[] = entry.lineItems || [];
    if (items.length === 0 && entry.extractionJson) {
      try { items = JSON.parse(entry.extractionJson); } catch(e) {}
    }
    return (
      <AnimatePresence>
      <motion.div 
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 z-[150] bg-zinc-900/80 backdrop-blur-xl flex items-center justify-center p-4 md:p-8" onClick={onClose}>
        <motion.div 
          initial={{ scale: 0.95, opacity: 0, y: 10 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 10 }}
          className="bg-white rounded-[40px] w-full max-w-4xl max-h-[90vh] overflow-hidden shadow-2xl flex flex-col" onClick={(e: any) => e.stopPropagation()}>
          <div className="p-6 md:p-8 border-b border-zinc-100 flex items-center justify-between bg-indigo-600 text-white">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center shrink-0">{entry.documentType === 'BL' ? <FileText size={24} /> : <Truck size={24} />}</div>
              <div className="min-w-0">
                <h3 className="text-xl font-black truncate">{entry.fournisseur}</h3>
                <p className="text-[10px] font-black uppercase tracking-widest opacity-70 truncate">{entry.documentType === 'BL' ? 'Livraison' : 'Facture'} • {entry.bl_nf || 'Sans Réf'}</p>
              </div>
            </div>
            <button onClick={onClose} className="p-3 hover:bg-white/10 rounded-full transition-colors active:scale-90"><X size={24} /></button>
          </div>
          <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-10">
              <div className="bg-zinc-50 p-5 rounded-3xl border border-zinc-100"><p className="text-[8px] font-black text-zinc-400 uppercase tracking-widest mb-1">Entité</p><p className="text-xs font-black text-zinc-800">{entry.company}</p></div>
              <div className="bg-zinc-50 p-5 rounded-3xl border border-zinc-100"><p className="text-[8px] font-black text-zinc-400 uppercase tracking-widest mb-1">Service</p><p className="text-xs font-black text-zinc-800">{entry.service}</p></div>
              <div className="bg-zinc-50 p-5 rounded-3xl border border-zinc-100"><p className="text-[8px] font-black text-zinc-400 uppercase tracking-widest mb-1">Catégorie</p><p className="text-xs font-black text-zinc-800">{entry.produit}</p></div>
              <div className="bg-zinc-50 p-5 rounded-3xl border border-zinc-100">
                <p className="text-[8px] font-black text-zinc-400 uppercase tracking-widest mb-2">Statut</p>
                <div className="flex bg-white rounded-xl border border-zinc-200 p-1">
                  <button 
                    onClick={(e) => { e.stopPropagation(); handleUpdateStatus(entry.id, 'PENDING'); }}
                    className={`flex-1 text-[9px] font-black py-1.5 rounded-lg uppercase transition-all ${(!entry.status || entry.status === 'PENDING') ? 'bg-amber-100 text-amber-700 shadow-sm' : 'text-zinc-400 hover:bg-zinc-50'}`}>Attente</button>
                  <button 
                    onClick={(e) => { e.stopPropagation(); handleUpdateStatus(entry.id, 'ON_HOLD'); }}
                    className={`flex-1 text-[9px] font-black py-1.5 rounded-lg uppercase transition-all ${entry.status === 'ON_HOLD' ? 'bg-rose-100 text-rose-700 shadow-sm' : 'text-zinc-400 hover:bg-zinc-50'}`}>Pause</button>
                  <button 
                    onClick={(e) => { e.stopPropagation(); handleUpdateStatus(entry.id, 'PAID'); }}
                    className={`flex-1 text-[9px] font-black py-1.5 rounded-lg uppercase transition-all ${entry.status === 'PAID' ? 'bg-emerald-100 text-emerald-700 shadow-sm' : 'text-zinc-400 hover:bg-zinc-50'}`}>Payé</button>
                </div>
              </div>
            </div>
            {Array.isArray(items) && items.length > 0 ? (
              <div className="border border-zinc-100 rounded-3xl overflow-hidden shadow-sm mb-6">
                <div className="overflow-x-auto">
                  <table className="w-full text-left min-w-[500px]">
                    <thead className="bg-zinc-50">
                      <tr>
                        <th className="px-6 py-4 text-[9px] font-black text-zinc-400 uppercase tracking-widest">Article</th>
                        <th className="px-6 py-4 text-[9px] font-black text-zinc-400 uppercase tracking-widest text-center">Qté</th>
                        <th className="px-6 py-4 text-[9px] font-black text-zinc-400 uppercase tracking-widest text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {items.map((item, idx) => (
                        <tr key={idx} className="hover:bg-zinc-50 transition-colors">
                          <td className="px-6 py-4 text-xs font-bold text-zinc-700">{item.description}</td>
                          <td className="px-6 py-4 text-xs font-black text-zinc-900 text-center">{formatQty(item.quantity)}</td>
                          <td className="px-6 py-4 text-xs font-black text-indigo-600 text-right">{formatMAD(item.total)} MAD</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="py-12 flex flex-col items-center text-zinc-400 border-2 border-dashed border-zinc-100 rounded-3xl bg-zinc-50/50"><p className="text-[10px] font-black uppercase tracking-widest">Aucun détail disponible</p></div>
            )}
          </div>
          <div className="p-8 bg-zinc-50 border-t border-zinc-100 flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="flex gap-10">
              <div className="flex flex-col"><span className="text-[8px] font-black text-zinc-400 uppercase tracking-widest">Hors Taxe</span><span className="text-sm font-black text-zinc-700">{formatMAD(entry.montantHt)} MAD</span></div>
              <div className="flex flex-col"><span className="text-[8px] font-black text-zinc-400 uppercase tracking-widest">TVA ({entry.tvaPercent}%)</span><span className="text-sm font-black text-zinc-700">{formatMAD(entry.tva)} MAD</span></div>
            </div>
            <div className="text-center md:text-right w-full md:w-auto"><span className="text-[9px] font-black text-indigo-500 uppercase tracking-widest mb-1 block">Net à Payer</span><p className="text-3xl md:text-4xl font-black text-indigo-600 tracking-tighter">{formatMAD(entry.montantTtc)} <span className="text-xs md:text-sm uppercase ml-1">MAD</span></p></div>
          </div>
        </motion.div>
      </motion.div>
      </AnimatePresence>
    );
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-zinc-50 flex flex-col items-center justify-center p-10">
        <div className="w-16 h-16 border-4 border-indigo-100 border-t-indigo-600 rounded-full animate-spin mb-4"></div>
        <p className="text-zinc-400 font-black text-[10px] uppercase tracking-widest">Chargement Danialand Pro...</p>
      </div>
    );
  }

  const filteredEntries = entries.filter(e => {
    const s = searchTerm.toLowerCase();
    return (e.fournisseur || '').toLowerCase().includes(s) || 
           (e.produit || '').toLowerCase().includes(s) || 
           (e.bl_nf || '').toLowerCase().includes(s);
  });

  return (
    <Layout activeTab={activeTab} setActiveTab={setActiveTab} userRole={userRole}>
      {selectedEntry && <DetailModal entry={selectedEntry} onClose={() => setSelectedEntry(null)} />}
      {confirmDeleteId && <DeleteConfirmModal id={confirmDeleteId} onClose={() => setConfirmDeleteId(null)} />}
      
      {activeTab === 'new' && (
        <InvoiceForm 
          services={servicesList} 
          fournisseurs={fournisseursList} 
          categorizedProduits={categorizedProduits}
          onSave={handleSaveEntry}
          onAddMultipleProduitsClasses={handleAddMultipleProduitsClasses}
          onAddFournisseur={handleAddFournisseur}
          onAddService={handleAddService}
          onAddProduit={handleAddProduitCategorized}
          entries={entries}
        />
      )}
      {activeTab === 'history' && (
        <div className="space-y-6 w-full max-w-full">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-2">
            <div><h2 className="text-3xl font-black text-zinc-900 tracking-tight">Historique</h2><p className="text-[10px] font-black text-zinc-400 uppercase tracking-widest mt-1">{entries.length} documents archivés</p></div>
            <div className="flex gap-2 w-full md:w-auto">
              <div className="relative flex-1">
                <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400" />
                <input type="text" placeholder="Rechercher..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-11 pr-6 py-3 bg-white border border-zinc-200 rounded-2xl text-xs font-bold w-full md:w-64 focus:ring-4 focus:ring-indigo-50 transition-all outline-none" />
              </div>
              <button onClick={fetchData} className="p-3 bg-white border border-zinc-200 rounded-2xl text-zinc-400 hover:text-indigo-600 transition-all active:scale-95 shadow-sm">
                <RefreshCw size={18} className={isRefreshing ? 'animate-spin' : ''} />
              </button>
            </div>
          </div>
          <div className="flex flex-col gap-3 w-full">
            {filteredEntries.map(entry => {
              const cleanRef = (entry.bl_nf || '').trim().replace(/[^a-z0-9]/gi, '').toLowerCase();
              const montant = Math.round(Number(entry.montantTtc || 0) * 100);
              const isDuplicate = (cleanRef !== '' && duplicateStats.refAmountCounts[`RA-${cleanRef}-${montant}`] > 1) || duplicateStats.dateAmountCounts[`DA-${entry.date}-${montant}`] > 1;
              return (
                <div key={entry.id} onClick={() => setSelectedEntry(entry)} className={`bg-white rounded-3xl p-4 md:p-5 border border-zinc-100 flex flex-col md:flex-row md:items-center gap-4 hover:shadow-xl hover:border-indigo-200 transition-all group relative cursor-pointer active:scale-[0.99] w-full ${isDuplicate ? 'border-amber-300 bg-amber-50/5' : ''}`}>
                  <div className="flex items-center gap-3 md:gap-4 flex-1 min-w-0">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-all ${isDuplicate ? 'bg-amber-100 text-amber-700' : 'bg-zinc-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white'}`}>{entry.documentType === 'BL' ? <FileText size={20} /> : <Truck size={20} />}</div>
                    <div className="flex-1 min-w-0">
                      <div className="flex wrap items-center gap-2 mb-1">
                        <span className={`text-[7px] md:text-[8px] font-black px-1.5 py-0.5 rounded-md uppercase whitespace-nowrap ${entry.company === 'DANIALAND' ? 'bg-indigo-100 text-indigo-600' : entry.company === 'SOUSS CAMP' ? 'bg-amber-100 text-amber-600' : 'bg-emerald-100 text-emerald-600'}`}>{entry.company}</span>
                        {!entry.status || entry.status === 'PENDING' ? (
                          <span className="text-[7px] md:text-[8px] font-black px-1.5 py-0.5 rounded-md uppercase whitespace-nowrap bg-amber-100 text-amber-700">ATTENTE</span>
                        ) : entry.status === 'PAID' ? (
                          <span className="text-[7px] md:text-[8px] font-black px-1.5 py-0.5 rounded-md uppercase whitespace-nowrap bg-emerald-100 text-emerald-700">PAYÉ</span>
                        ) : (
                          <span className="text-[7px] md:text-[8px] font-black px-1.5 py-0.5 rounded-md uppercase whitespace-nowrap bg-rose-100 text-rose-700">PAUSE</span>
                        )}
                        <h4 className="text-xs md:text-sm font-black text-zinc-900 truncate flex-1 min-w-0">{entry.fournisseur}</h4>
                        {isDuplicate && <span className="flex items-center gap-1 bg-amber-500 text-white px-1.5 py-0.5 rounded-full text-[7px] md:text-[8px] font-black shadow-sm shrink-0"><AlertTriangle size={8} /> DOUBLON</span>}
                      </div>
                      <p className="text-[10px] md:text-xs font-bold text-zinc-500 truncate">{entry.produit}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 shrink-0 md:px-4 md:border-x md:border-zinc-50">
                    <div className="text-left md:text-center min-w-[70px]"><p className="text-[8px] font-black text-zinc-400 uppercase tracking-widest mb-0.5">Réf</p><p className="text-[10px] font-black text-zinc-700 truncate max-w-[80px]">{entry.bl_nf || 'S/REF'}</p></div>
                    <div className="text-left md:text-center min-w-[70px]"><p className="text-[8px] font-black text-zinc-400 uppercase tracking-widest mb-0.5">Date</p><p className="text-[10px] font-black text-zinc-700">{entry.date?.split('-').reverse().join('/')}</p></div>
                  </div>
                  <div className="flex items-center justify-between md:justify-end gap-4 md:gap-6 shrink-0 w-full md:w-auto mt-2 md:mt-0 pt-3 md:pt-0 border-t md:border-none">
                    <div className="flex flex-col items-end gap-1">
                      <div className="flex items-center gap-3">
                        <div className="flex flex-col items-end mr-2">
                          <span className="text-[9px] font-black text-zinc-500 uppercase tracking-[0.1em]">HT: {formatMAD(entry.montantHt)}</span>
                          <span className="text-[9px] font-black text-zinc-400 uppercase tracking-[0.1em]">TVA: {formatMAD(entry.tva)}</span>
                        </div>
                        <div className="text-right border-l pl-3 border-zinc-100">
                          <p className="text-[8px] md:text-[9px] font-black text-zinc-400 uppercase tracking-widest mb-0.5">Total TTC</p>
                          <p className={`text-base md:text-lg font-black tracking-tight ${isDuplicate ? 'text-amber-700' : 'text-indigo-600'}`}>{formatMAD(entry.montantTtc)} <span className="text-[9px] uppercase">MAD</span></p>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={(e) => { e.stopPropagation(); setConfirmDeleteId(entry.id); }} className="p-2.5 md:p-3 text-zinc-200 hover:text-rose-600 hover:bg-rose-50 rounded-2xl transition-all md:opacity-0 group-hover:opacity-100">{deletingId === entry.id ? <RefreshCw size={18} className="animate-spin" /> : <Trash2 size={18} />}</button>
                      <ChevronRight size={20} className="text-zinc-300 group-hover:text-indigo-600 transition-all ml-1 hidden md:block" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      {activeTab === 'dashboard' && <Dashboard entries={entries} onViewEntry={(entry) => setSelectedEntry(entry)} />}
      {activeTab === 'settings' && (
        <Settings settings={{ storageType: 'LOCAL_EXPORT', isLoggedIn: true }} setSettings={() => {}} onExportLocal={() => {
          const csv = entries.map(e => `${e.date},${e.company},${e.fournisseur},${e.produit},${e.montantTtc}`).join('\n');
          const blob = new Blob([`Date,Société,Fournisseur,Produit,MontantTTC\n${csv}`], { type: 'text/csv' });
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a'); a.href = url; a.download = `danialand-export-${new Date().toISOString().slice(0,10)}.csv`; a.click();
        }}
        services={servicesList} fournisseurs={fournisseursList} produit={flatProduits} categorizedProduits={categorizedProduits}
        onAddService={handleAddService} onDeleteService={(i) => setCustomServices(customServices.filter(s => s !== i))}
        onAddFournisseur={handleAddFournisseur} onDeleteFournisseur={(i) => setCustomFournisseurs(customFournisseurs.filter(f => f !== i))}
        onAddProduit={(i, cat) => handleAddProduitCategorized(i, cat)}
        onDeleteProduit={(i) => {
          const updated = { ...customProduits };
          let changed = false;
          Object.keys(updated).forEach(cat => {
            const originalLen = (updated[cat] || []).length;
            updated[cat] = (updated[cat] || []).filter(item => item !== i);
            if (updated[cat].length !== originalLen) changed = true;
          });
          if (changed) setCustomProduits(updated);
        }}
        />
      )}
    </Layout>
  );
};

export default App;
