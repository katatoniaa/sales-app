import React, { useState, useRef, useEffect } from 'react';
import { 
  Plus, X, Check, Sparkles, Loader2, Upload, Camera, Calendar as CalendarIcon, 
  Hash, Calculator, CheckCircle, Target, Briefcase, Truck, DollarSign, Trash2, 
  ShoppingCart, Percent, FileSearch, CheckCircle2, AlertCircle, ChevronDown, Edit3, Image as ImageIcon, Layers
} from 'lucide-react';
import { InvoiceEntry, Company, LineItem } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { FIXED_COMPANIES } from '../constants';
import { extractInvoiceData, FileData } from '../services/geminiService';
import * as pdfjsLib from 'pdfjs-dist';

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@5.7.284/build/pdf.worker.min.mjs`;

const DANIALAND_LOGO = 'https://lh3.googleusercontent.com/d/1d77m-neYBVMbpDwMZUP82yRMIJhN_WcL';
const SOUSS_CAMP_LOGO = 'https://lh3.googleusercontent.com/d/1_sOaK21vDzEMr0GnQHHMiQcwXBNNmGNe';
const PLEIN_AIR_LOGO = 'https://lh3.googleusercontent.com/d/1__EDm3CQ1g-VPOCt3eK6Y2-iqi1X-8Fs';

const COMPANY_META: Record<string, { logo: string, color: string, bg: string, label: string }> = {
  'DANIALAND': { logo: DANIALAND_LOGO, color: 'text-indigo-600', bg: 'bg-indigo-50', label: 'DANIALAND' },
  'SOUSS CAMP': { logo: SOUSS_CAMP_LOGO, color: 'text-amber-500', bg: 'bg-amber-50', label: 'SOUSS CAMP' },
  'AYOUR CONCEPT': { logo: PLEIN_AIR_LOGO, color: 'text-emerald-500', bg: 'bg-emerald-50', label: 'PLEIN AIR' }
};

const FormInput: React.FC<{ label: string; icon?: React.ReactNode; children: React.ReactNode; isAi?: boolean }> = ({ label, icon, children, isAi }) => (
  <div className="flex flex-col gap-2 w-full">
    <div className="flex items-center gap-1.5 px-1">
      {icon && <div className="text-zinc-400">{icon}</div>}
      <label className="text-xs font-semibold text-zinc-500 uppercase tracking-wider flex-1 flex items-center gap-1.5">
        {label} {isAi && <Sparkles size={12} className="text-indigo-500 animate-pulse" />}
      </label>
    </div>
    <div className="w-full relative">
      {children}
    </div>
  </div>
);

const InvoiceForm: React.FC<any> = ({ 
  services, fournisseurs, categorizedProduits, onSave, 
  onAddMultipleProduitsClasses, onAddFournisseur, onAddService, onAddProduit, entries 
}) => {
  const [loading, setLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [aiUsed, setAiUsed] = useState(false);
  const [syncError, setSyncError] = useState<{ message: string; type?: string; title?: string } | null>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [scanStep, setScanStep] = useState(0);
  const [reviewData, setReviewData] = useState<Partial<InvoiceEntry> | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const dateInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState<Partial<InvoiceEntry>>({
    date: new Date().toISOString().split('T')[0], company: null, produit: '', service: '', 
    fournisseur: '', documentType: 'FA', bl_nf: '', montantHt: 0, tva: 0, tvaPercent: 20, montantTtc: 0, lineItems: []
  });

  const scanSteps = ["Initialisation...", "Identification des caractères", "Extraction sémantique", "Structuration des données"];

  useEffect(() => {
    let i: any;
    if (loading) i = setInterval(() => setScanStep(p => (p < 3 ? p + 1 : p)), 500);
    return () => clearInterval(i);
  }, [loading]);

  const getDateRelativeLabel = (dateStr?: string) => {
    if (!dateStr) return null;
    const today = new Date().toISOString().split('T')[0];
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    if (dateStr === today) return "Aujourd'hui";
    if (dateStr === yesterday) return "Hier";
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
    } catch { return null; }
  };

  const handleFileUpload = async (e: any) => {
    const files = Array.from(e.target.files || []) as File[];
    if (files.length === 0) return;

    setLoading(true); setSyncError(null);
    try {
      const payload: FileData[] = [];
      for (const f of files) {
        if (f.type.includes('pdf')) {
          const arrayBuffer = await f.arrayBuffer();
          const pdf = await pdfjsLib.getDocument(arrayBuffer).promise;
          const numPages = Math.min(pdf.numPages, 3); // Limiter à 3 pages max
          for (let i = 1; i <= numPages; i++) {
            const page = await pdf.getPage(i);
            const viewport = page.getViewport({ scale: 1.5 });
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            if (ctx) {
              canvas.width = viewport.width;
              canvas.height = viewport.height;
              await page.render({ canvasContext: ctx, viewport: viewport, canvas: canvas }).promise;
              const dataUrl = canvas.toDataURL('image/jpeg', 0.6);
              payload.push({ base64Data: dataUrl.split(',')[1], mimeType: 'image/jpeg' });
            }
          }
        } else {
          const compressedBase64 = await new Promise<string>((resolve) => {
            const img = new Image();
            img.onload = () => {
              const canvas = document.createElement('canvas');
              let width = img.width;
              let height = img.height;
              const maxDim = 1600;
              if (width > maxDim || height > maxDim) {
                if (width > height) {
                  height = Math.round(height * (maxDim / width));
                  width = maxDim;
                } else {
                  width = Math.round(width * (maxDim / height));
                  height = maxDim;
                }
              }
              canvas.width = width;
              canvas.height = height;
              const ctx = canvas.getContext('2d');
              ctx?.drawImage(img, 0, 0, width, height);
              resolve(canvas.toDataURL('image/jpeg', 0.6).split(',')[1]);
            };
            img.src = URL.createObjectURL(f);
          });
          payload.push({ base64Data: compressedBase64, mimeType: 'image/jpeg' });
        }
      }

      if (payload.length === 0) {
        setSyncError({ title: "Erreur de traitement", message: "Aucune image n'a pu être extraite du fichier fourni.", type: "PROCESS_ERROR" });
        setLoading(false);
        return;
      }

      const result = await extractInvoiceData(payload, services, fournisseurs);
      if (!result.isBillingDocument) { 
        setSyncError({ title: "Document non reconnu", message: "Le document n'est pas reconnu comme une facture ou un document de livraison valide.", type: "PROCESS_ERROR" }); 
        setLoading(false); 
        return; 
      }
      
      setReviewData({ ...result });
      if (result.produitsClasses) onAddMultipleProduitsClasses(result.produitsClasses);
      setAiUsed(true);
    } catch (err: any) { 
      let title = "Erreur de traitement";
      if (err.type === "AUTH_ERROR") title = "Problème d'Authentification";
      else if (err.type === "NETWORK_ERROR" || err.type === "CONNECTION_ERROR") title = "Erreur de Connexion";
      else if (err.type === "QUOTA_ERROR") title = "Quota Dépassé";
      setSyncError({ title, message: err.message || "Erreur de connexion avec l'IA.", type: err.type || "PROCESS_ERROR" }); 
    } finally { 
      setLoading(false); 
      if (fileInputRef.current) fileInputRef.current.value = ''; 
    }
  };

  const confirmAiReview = () => {
    if (reviewData) {
      setFormData(prev => ({ ...prev, ...reviewData }));
      if (reviewData.fournisseur) onAddFournisseur(String(reviewData.fournisseur).trim().toUpperCase());
      if (reviewData.service) onAddService(String(reviewData.service).trim().toUpperCase());
      const cat = String(reviewData.categorie || "DIVERS");
      if (reviewData.produit) onAddProduit(String(reviewData.produit).trim().toUpperCase(), cat);
      if (reviewData.lineItems && reviewData.lineItems.length > 0) {
        for (const item of reviewData.lineItems) {
          if (item.description) {
            onAddProduit(String(item.description).trim().toUpperCase(), cat);
          }
        }
      }
      setReviewData(null);
    }
  };

  const performSave = async () => {
    setIsSaving(true);
    try {
      if (formData.fournisseur) await onAddFournisseur(String(formData.fournisseur).trim().toUpperCase());
      if (formData.service) await onAddService(String(formData.service).trim().toUpperCase());
      const cat = String(formData.categorie || "DIVERS");
      if (formData.produit) await onAddProduit(String(formData.produit).trim().toUpperCase(), cat);
      if (formData.lineItems && formData.lineItems.length > 0) {
        for (const item of formData.lineItems) {
          if (item.description) {
            await onAddProduit(String(item.description).trim().toUpperCase(), cat);
          }
        }
      }
      const entryToSave = { ...formData, source: aiUsed ? 'scan' : 'manual' };
      const result = await onSave(entryToSave);
      if (result.success) {
        setSaveSuccess(true);
        setTimeout(() => { 
          setSaveSuccess(false); setAiUsed(false);
          setFormData({ date: new Date().toISOString().split('T')[0], company: null, produit: '', service: '', fournisseur: '', documentType: 'FA', bl_nf: '', montantHt: 0, tva: 0, tvaPercent: 20, montantTtc: 0, lineItems: [] });
        }, 1500);
      } else setSyncError({ title: "Erreur de sauvegarde", message: result.error, type: "PROCESS_ERROR" });
    } catch { setSyncError({ title: "Erreur système", message: "Erreur lors de la sauvegarde.", type: "PROCESS_ERROR" }); } finally { setIsSaving(false); }
  };

  const handleSubmit = (e: any) => {
    e.preventDefault(); 
    if (isSaving || !formData.company) return;
    performSave();
  };

  const formatAmount = (v: any) => {
    if (v == null) return '0,00';
    const num = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : v;
    return isNaN(num) ? '0,00' : num.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const removeLineItem = (index: number) => setFormData(prev => ({ ...prev, lineItems: prev.lineItems?.filter((_, i) => i !== index) }));
  
  const handleHtChange = (val: string) => {
    const ht = parseFloat(val.replace(',', '.')) || 0;
    const currentTvaPercent = formData.tvaPercent ?? 20;
    if (currentTvaPercent === -1) {
      setFormData(prev => ({ ...prev, montantHt: ht, montantTtc: Number((ht + (prev.tva || 0)).toFixed(2)) }));
    } else {
      const tva = (ht * currentTvaPercent) / 100;
      setFormData(prev => ({ ...prev, montantHt: ht, tva: Number(tva.toFixed(2)), montantTtc: Number((ht + tva).toFixed(2)) }));
    }
  };

  const handleTvaPercentChange = (val: string) => {
    const tvaPercent = parseFloat(val.replace(',', '.'));
    const ht = formData.montantHt || 0;
    if (isNaN(tvaPercent)) {
      setFormData(prev => ({ ...prev, tvaPercent: undefined })); return;
    }
    const tva = (ht * tvaPercent) / 100;
    setFormData(prev => ({ ...prev, tvaPercent, tva: Number(tva.toFixed(2)), montantTtc: Number((ht + tva).toFixed(2)) }));
  };

  const handleTvaChange = (val: string) => {
    const tva = parseFloat(val.replace(',', '.')) || 0;
    const ht = formData.montantHt || 0;
    setFormData(prev => ({ ...prev, tva, tvaPercent: -1, montantTtc: Number((ht + tva).toFixed(2)) }));
  };

  const updateLineItem = (index: number, field: keyof LineItem, value: string) => {
    setFormData(prev => {
      const items = [...(prev.lineItems || [])];
      items[index] = { ...items[index], [field]: field === 'description' ? value.toUpperCase() : value.replace(',', '.') };
      if (field === 'quantity' || field === 'unitPrice') {
        const q = parseFloat(items[index].quantity.toString()) || 0;
        const p = parseFloat(items[index].unitPrice.toString()) || 0;
        items[index].total = (q * p).toFixed(2);
      }
      return { ...prev, lineItems: items };
    });
  };

  const addManualLineItem = () => setFormData(prev => ({ ...prev, lineItems: [...(prev.lineItems || []), { description: '', quantity: '1', unitPrice: '', total: '' }] }));
  const handleDateClick = () => { if (dateInputRef.current && typeof dateInputRef.current.showPicker === 'function') dateInputRef.current.showPicker(); };

  const inputClass = "w-full h-11 px-4 bg-white border border-zinc-200 rounded-xl font-semibold text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all text-zinc-800 placeholder:text-zinc-300 shadow-sm";

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="space-y-6 pb-20 max-w-[1400px] mx-auto w-full">
      
      {/* AI REVIEW MODAL */}
      <AnimatePresence>
        {reviewData && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[300] bg-zinc-900/40 backdrop-blur-md flex items-center justify-center p-4" onClick={() => setReviewData(null)}
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 10 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 10 }}
              className="bg-white rounded-3xl w-full max-w-3xl shadow-2xl flex flex-col border border-zinc-200" onClick={(e: any) => e.stopPropagation()}
            >
              <div className="p-6 border-b border-zinc-100 flex items-center justify-between">
                <div className="flex items-center gap-3 text-indigo-600">
                  <div className="w-10 h-10 bg-indigo-50 border border-indigo-100 rounded-xl flex items-center justify-center"><Sparkles size={20} /></div>
                  <div>
                    <h3 className="text-lg font-bold text-zinc-900">Résultat de l'extraction</h3>
                    <p className="text-xs font-semibold text-zinc-500">Vérifiez les informations avant validation</p>
                  </div>
                </div>
                <button onClick={() => setReviewData(null)} className="p-2 text-zinc-400 hover:text-zinc-600 hover:bg-zinc-100 rounded-full transition-colors"><X size={24} /></button>
              </div>
              <div className="p-6 overflow-y-auto space-y-6">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-100">
                    <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-1">Fournisseur</p>
                    <p className="text-sm font-bold text-zinc-900 truncate">{reviewData.fournisseur || '???'}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-100">
                    <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-1">Catégorie</p>
                    <p className="text-sm font-bold text-indigo-600 truncate">{reviewData.categorie || 'DIVERS'}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-100">
                    <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-1">Type Doc.</p>
                    <p className="text-sm font-bold text-zinc-900">{(reviewData.documentType === 'BL' ? 'Livraison' : 'Facture')}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-100">
                    <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-1">Date</p>
                    <p className="text-sm font-bold text-zinc-900">{reviewData.date?.split('-').reverse().join('/') || '???'}</p>
                  </div>
                </div>
                <div className="flex gap-4 items-center bg-zinc-900 text-white p-6 rounded-2xl justify-between">
                  <div><p className="text-[10px] font-semibold text-zinc-400 uppercase tracking-widest">Hors Taxe</p><p className="text-xl font-medium">{formatAmount(reviewData.montantHt)} <span className="text-sm">MAD</span></p></div>
                  <div className="w-px h-10 bg-zinc-700"></div>
                  <div><p className="text-[10px] font-semibold text-emerald-400 uppercase tracking-widest">Net à Payer (TTC)</p><p className="text-3xl font-black text-emerald-400">{formatAmount(reviewData.montantTtc)} <span className="text-sm font-medium">MAD</span></p></div>
                </div>
              </div>
              <div className="p-6 bg-zinc-50/80 border-t border-zinc-100 flex gap-3 justify-end rounded-b-3xl">
                <button onClick={() => setReviewData(null)} className="px-6 py-2.5 bg-white border border-zinc-300 text-zinc-700 rounded-lg font-bold text-xs uppercase hover:bg-zinc-50 transition-all shadow-sm">Refuser</button>
                <button onClick={confirmAiReview} className="px-6 py-2.5 bg-indigo-600 text-white rounded-lg font-bold text-xs uppercase shadow-md hover:bg-indigo-700 flex items-center gap-2 transition-all"><CheckCircle2 size={16} /> Accepter & Remplir</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {loading && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[200] bg-zinc-900/60 backdrop-blur-md flex items-center justify-center p-6">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="bg-white border border-zinc-200 rounded-2xl p-8 flex flex-col items-center max-w-sm w-full shadow-2xl">
              <Loader2 className="w-10 h-10 text-indigo-600 animate-spin mb-6" />
              <p className="text-zinc-900 text-lg font-bold text-center tracking-tight">{scanSteps[scanStep]}</p>
              <p className="text-zinc-500 text-xs font-semibold mt-2 text-center">OpenAI IA actif</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 px-2 mb-4">
        <div>
          <h2 className="text-3xl font-black text-zinc-900 tracking-tight flex items-center gap-3">Nouvelle Saisie <span className="bg-indigo-100 text-indigo-700 text-[10px] px-2 py-1 rounded-md uppercase tracking-widest font-black">Formulaire</span></h2>
          <p className="text-sm font-medium text-zinc-500 mt-2 max-w-xl">Remplissez les informations comptables manuellement ou laissez l'IA extraire les données en un clin d'œil.</p>
        </div>
        <div className="flex items-center gap-3">
          <input ref={fileInputRef} type="file" className="hidden" accept="image/*,application/pdf" onChange={handleFileUpload} />
          <input ref={cameraInputRef} type="file" className="hidden" accept="image/*" capture="environment" onChange={handleFileUpload} />
          <div className="bg-white border border-zinc-200/80 rounded-2xl p-1.5 flex gap-1.5 shadow-sm relative">
            <button type="button" onClick={() => fileInputRef.current?.click()} className="px-5 py-2.5 bg-zinc-50 text-zinc-600 hover:text-zinc-900 rounded-xl font-bold text-xs hover:bg-zinc-100 transition-all flex items-center gap-2">
              <Upload size={16} /> Image manuel
            </button>
            <div 
              className="px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-indigo-500 text-white rounded-xl font-bold text-xs shadow-md flex items-center gap-2 cursor-pointer hover:shadow-lg hover:shadow-indigo-500/20 active:scale-95 transition-all"
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            >
              <Sparkles size={14} className="text-indigo-200"/> Scan Intelligent <ChevronDown size={14} />
            </div>
            
            {isDropdownOpen && (
              <div className="absolute top-full right-0 mt-2 w-48 bg-white border border-zinc-200 shadow-xl rounded-xl p-1.5 z-20 animate-in fade-in zoom-in duration-200">
                <button type="button" onClick={() => { setIsDropdownOpen(false); fileInputRef.current?.click(); }} className="w-full text-left px-3 py-2.5 hover:bg-zinc-50 rounded-lg text-xs font-semibold text-zinc-700 flex items-center gap-2">
                  <Upload size={16} className="text-zinc-400" /> Importer un fichier
                </button>
                <button type="button" onClick={() => { setIsDropdownOpen(false); cameraInputRef.current?.click(); }} className="w-full text-left px-3 py-2.5 hover:bg-zinc-50 rounded-lg text-xs font-semibold text-zinc-700 flex items-center gap-2">
                  <Camera size={16} className="text-zinc-400" /> Prendre une photo
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {syncError && (
        <div className={`p-4 rounded-xl text-[13px] font-semibold flex items-start gap-4 animate-shake shadow-sm border ${syncError.type === 'AUTH_ERROR' ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-rose-50 border-rose-200 text-rose-700'}`}>
          <AlertCircle size={20} className={`shrink-0 mt-0.5 ${syncError.type === 'AUTH_ERROR' ? 'text-amber-500' : 'text-rose-500'}`} /> 
          <div className="leading-tight">
            <h4 className={`text-sm font-black mb-1 ${syncError.type === 'AUTH_ERROR' ? 'text-amber-900' : 'text-rose-900'}`}>{syncError.title}</h4>
            <p className="font-medium opacity-90">{syncError.message}</p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-[1fr_360px] xl:grid-cols-[1fr_380px] gap-8">
        <div className="space-y-6">
          <div className="bg-white rounded-[24px] p-6 md:p-8 border border-zinc-200 shadow-sm space-y-8 relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-indigo-500 via-purple-500 to-amber-500"></div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <FormInput label="Date du Document" icon={<CalendarIcon size={14} />}>
                <div onClick={handleDateClick} className={`${inputClass} flex items-center justify-between cursor-pointer overflow-hidden relative`}>
                  <input ref={dateInputRef} type="date" value={formData.date || ''} onChange={e => setFormData({ ...formData, date: e.target.value })} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" />
                  <span className="text-sm font-semibold">{formData.date ? formData.date.split('-').reverse().join('/') : 'Sélectionner une date'}</span>
                  <div className="flex items-center gap-2">
                    {getDateRelativeLabel(formData.date) && <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-md uppercase tracking-wider">{getDateRelativeLabel(formData.date)}</span>}
                    <ChevronDown size={14} className="text-zinc-400" />
                  </div>
                </div>
              </FormInput>

              <div className="flex flex-col gap-2 w-full">
                <label className="text-xs font-semibold text-zinc-500 uppercase tracking-wider flex items-center gap-1.5 px-1">
                  Société Cible
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {FIXED_COMPANIES.map(c => {
                    const active = formData.company === c;
                    const meta = COMPANY_META[c];
                    return (
                      <button key={c} type="button" onClick={() => setFormData({ ...formData, company: c })} 
                        className={`h-11 rounded-xl border-2 flex items-center justify-center transition-all px-2 ${
                          active ? 'bg-white border-indigo-500 shadow-[0_4px_12px_rgba(99,102,241,0.15)] ring-2 ring-indigo-500/20' : 'bg-white border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50'
                        }`}
                      >
                        <span className={`text-[11px] font-black truncate ${active ? 'text-indigo-600' : 'text-zinc-500'}`}>{meta.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <FormInput label="Fournisseur" icon={<Truck size={14} />} isAi={aiUsed}>
                <input type="text" list="fournisseur-list" placeholder="Nom du fournisseur..." value={formData.fournisseur || ''} onChange={e => setFormData({ ...formData, fournisseur: e.target.value.toUpperCase() })} className={inputClass} />
                <datalist id="fournisseur-list">{fournisseurs.map((f: string) => <option key={f} value={f} />)}</datalist>
              </FormInput>
              <FormInput label="Service Destination" icon={<Briefcase size={14} />} isAi={aiUsed}>
                <input type="text" list="service-list" placeholder="Destination de la facture..." value={formData.service || ''} onChange={e => setFormData({ ...formData, service: e.target.value.toUpperCase() })} className={inputClass} />
                <datalist id="service-list">{services.map((s: string) => <option key={s} value={s} />)}</datalist>
              </FormInput>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <FormInput label="Catégorie Comptable" icon={<Layers size={14} />} isAi={aiUsed}>
                <select value={formData.categorie || 'DIVERS'} onChange={e => setFormData({ ...formData, categorie: e.target.value })} className={`${inputClass} appearance-none cursor-pointer text-sm`}>
                  {Object.keys(categorizedProduits).map(cat => <option key={cat} value={cat}>{cat}</option>)}
                </select>
                <ChevronDown size={14} className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
              </FormInput>
              <FormInput label="Désignation Produit" icon={<Target size={14} />} isAi={aiUsed}>
                <input type="text" list="produit-list" value={formData.produit || ''} onChange={e => setFormData({...formData, produit: e.target.value.toUpperCase()})} className={inputClass} placeholder="Produit principal..." />
                <datalist id="produit-list">{(categorizedProduits[formData.categorie || 'DIVERS'] || []).map((p: any) => <option key={p} value={p} />)}</datalist>
              </FormInput>
            </div>
          </div>

          {(aiUsed || (formData.lineItems && formData.lineItems.length > 0)) && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="bg-white rounded-2xl border border-zinc-200 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/50">
                <div className="flex items-center gap-2 text-zinc-800 font-bold text-sm">
                  <ShoppingCart size={16} className="text-zinc-400" /> Détail Lignes (Optionnel)
                </div>
                <button type="button" onClick={addManualLineItem} className="px-3 py-1.5 bg-white border border-zinc-200 text-zinc-700 rounded-lg text-xs font-bold flex items-center gap-1.5 hover:bg-zinc-50 transition-all shadow-sm"><Plus size={14} /> Ajouter Ligne</button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left bg-white">
                  <thead>
                    <tr className="border-b border-zinc-100 bg-zinc-50/30">
                      <th className="px-5 py-3 text-[10px] font-semibold text-zinc-500 uppercase tracking-widest">Désignation</th>
                      <th className="px-4 py-3 text-[10px] font-semibold text-zinc-500 uppercase tracking-widest text-center w-24">Qté</th>
                      <th className="px-4 py-3 text-[10px] font-semibold text-zinc-500 uppercase tracking-widest text-right w-28">Total</th>
                      <th className="px-2 py-3 w-12"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-50">
                    {(formData.lineItems || []).map((item, idx) => (
                      <tr key={idx} className="group hover:bg-zinc-50 px-2 transition-colors">
                        <td className="px-4 py-2"><input type="text" value={item.description} onChange={e => updateLineItem(idx, 'description', e.target.value)} className="w-full h-9 px-2 bg-transparent border border-transparent rounded-lg font-semibold text-sm outline-none focus:border-indigo-300 focus:bg-white transition-all text-zinc-700 placeholder:text-zinc-300" placeholder="Description de l'article" /></td>
                        <td className="px-4 py-2 text-center"><input type="text" value={item.quantity} onChange={e => updateLineItem(idx, 'quantity', e.target.value)} className="w-full h-9 text-center bg-transparent border border-transparent rounded-lg font-bold text-sm outline-none focus:border-indigo-300 focus:bg-white transition-all text-zinc-800" placeholder="1" /></td>
                        <td className="px-4 py-2 text-right"><input type="text" value={item.total} onChange={e => updateLineItem(idx, 'total', e.target.value)} className="w-full h-9 text-right bg-transparent border border-transparent rounded-lg font-bold text-sm outline-none focus:border-indigo-300 focus:bg-white transition-all text-indigo-600" placeholder="0.00" /></td>
                        <td className="px-2 py-2 text-right"><button type="button" onClick={() => removeLineItem(idx)} className="p-1.5 text-zinc-300 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-all"><Trash2 size={14} /></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}
        </div>

        {/* SIDEBAR TICKET */}
        <div>
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-xl shadow-zinc-200/40 p-6 flex flex-col gap-6 sticky top-8">
            <h3 className="text-sm font-bold text-zinc-800">Montants & Références</h3>
            
            <div className="flex bg-zinc-100/80 p-1 rounded-xl shadow-inner border border-zinc-200/50">
              {(['FA', 'BL'] as const).map(t => (
                <button 
                  key={t} type="button" onClick={() => setFormData({ ...formData, documentType: t })} 
                  className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold tracking-wide transition-all ${
                    formData.documentType === t ? 'bg-white text-zinc-900 shadow-sm border border-zinc-200/50' : 'text-zinc-500 hover:text-zinc-700'
                  }`}
                >
                  {t === 'BL' ? 'Bon de Livraison' : 'Facture'}
                </button>
              ))}
            </div>

            <FormInput label="N° De Pièce">
              <input type="text" placeholder="Référence ou N°..." value={formData.bl_nf || ''} onChange={e => setFormData({ ...formData, bl_nf: e.target.value })} className={inputClass} />
            </FormInput>

            <div className="h-px w-full bg-zinc-100 my-1"></div>

            <FormInput label="Montant Hors Taxe (HT)">
              <div className="relative">
                <input type="text" placeholder="0.00" value={formData.montantHt || ''} onChange={e => handleHtChange(e.target.value)} className={`${inputClass} text-right text-lg pr-12`} />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-400 font-bold text-[10px]">MAD</span>
              </div>
            </FormInput>

            <div className="grid grid-cols-2 gap-4">
              <FormInput label="Taux TVA">
                <div className="relative">
                  <input type="text" list="tva-rates" placeholder="0" value={formData.tvaPercent === -1 ? '' : (formData.tvaPercent ?? 20)} onChange={e => handleTvaPercentChange(e.target.value)} className={`${inputClass} pr-8`} />
                  <datalist id="tva-rates"><option value="20" /><option value="14" /><option value="10" /><option value="7" /><option value="0" /></datalist>
                  <Percent size={12} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
                </div>
              </FormInput>
              <FormInput label="Montant TVA" isAi={formData.tvaPercent === -1}>
                <div className="relative">
                  <input type="text" placeholder="0.00" value={formData.tva || ''} onChange={e => handleTvaChange(e.target.value)} className={`${inputClass} text-right ${formData.tvaPercent === -1 ? 'border-indigo-300 bg-indigo-50/50' : ''}`} />
                  {formData.tvaPercent === -1 && <Edit3 size={10} className="absolute left-3 top-1/2 -translate-y-1/2 text-indigo-400" />}
                </div>
              </FormInput>
            </div>

            <div className="bg-zinc-900 rounded-2xl p-5 text-white flex flex-col items-center justify-center mt-2 border border-zinc-800 shadow-inner group transition-all">
              <span className="text-[10px] font-semibold text-zinc-400 uppercase tracking-widest mb-1 group-hover:text-indigo-300 transition-colors">Total Net à Payer</span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-4xl font-black tracking-tight">{formatAmount(formData.montantTtc)}</span>
                <span className="text-[10px] font-semibold text-zinc-500">MAD</span>
              </div>
            </div>

            <button 
              type="submit" 
              disabled={isSaving || loading || saveSuccess || !formData.company} 
              className={`w-full h-12 rounded-xl font-bold text-sm uppercase tracking-wide transition-all shadow-md flex items-center justify-center gap-2 mt-2 ${
                saveSuccess 
                  ? 'bg-emerald-500 text-white shadow-emerald-500/20' 
                  : 'bg-indigo-600 text-white hover:bg-indigo-700 active:scale-[0.98] disabled:bg-zinc-100 disabled:text-zinc-400 disabled:shadow-none'
              }`}
            >
              {isSaving ? <Loader2 className="animate-spin w-4 h-4" /> : (saveSuccess ? <CheckCircle className="w-4 h-4" /> : <Check className="w-4 h-4" />)}
              {isSaving ? 'Enregistrement...' : (saveSuccess ? 'Enregistré' : 'Enregistrer la Pièce')}
            </button>
          </div>
        </div>
      </form>
    </motion.div>
  );
};

export default InvoiceForm;
