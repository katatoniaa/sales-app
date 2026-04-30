
import { InvoiceEntry, DocumentType, Company } from "../types";
import { supabase } from "./supabaseClient";

const LOCAL_STORAGE_KEY = 'cached_invoices';

const getLocalEntries = (): InvoiceEntry[] => {
  try {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch (e) {
    console.error("Local storage parse error", e);
    return [];
  }
};

const setLocalEntries = (entries: InvoiceEntry[]) => {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(entries));
  } catch (e) {
    console.error("Storage Set Error:", e);
  }
};

/**
 * Normalisation ultra-stricte pour la contrainte CHECK de Supabase.
 * Valeurs autorisées : 'DANIALAND', 'SOUSS CAMP', 'AYOUR CONCEPT'
 */
const normalizeCompany = (input: any): Company | null => {
  if (!input) return null;
  const s = String(input).toUpperCase().trim();
  
  if (s === 'DANIALAND') return 'DANIALAND';
  if (s === 'SOUSS CAMP') return 'SOUSS CAMP';
  if (s === 'AYOUR CONCEPT') return 'AYOUR CONCEPT';

  // Inférence si la valeur n'est pas exacte
  if (s.includes('DANIALAND')) return 'DANIALAND';
  if (s.includes('SOUSS') || s.includes('CAMP')) return 'SOUSS CAMP';
  if (s.includes('AYOUR') || s.includes('PLEIN AIR') || s.includes('CONCEPT')) return 'AYOUR CONCEPT';
  
  return null;
};

export const storageService = {
  async fetchReferences(table: 'fournisseurs' | 'services' | 'produits'): Promise<string[]> {
    try {
      const { data, error } = await supabase.from(table).select('name').order('name', { ascending: true });
      if (error) return [];
      return (data || []).map(d => d.name).filter(Boolean);
    } catch {
      return [];
    }
  },

  async syncReference(table: 'fournisseurs' | 'services' | 'produits', name: string): Promise<void> {
    const cleanName = name?.trim().toUpperCase();
    if (!cleanName) return;
    try {
      const { data: existing, error: checkError } = await supabase.from(table).select('name').eq('name', cleanName).maybeSingle();
      if (checkError || existing) return;
      await supabase.from(table).insert([{ name: cleanName }]);
    } catch {}
  },

  async fetchEntries(): Promise<InvoiceEntry[]> {
    try {
      const { data, error } = await supabase.from('invoices').select('*').order('date', { ascending: false });
      if (error) throw error;
      const entries = (data || []).map(item => {
        const jsonStr = item.extraction_json || item.extractionJson;
        let lineItems = [];
        let status: 'PENDING' | 'PAID' | 'ON_HOLD' = 'PENDING';
        try { 
          if (jsonStr) {
            const parsed = JSON.parse(jsonStr);
            if (Array.isArray(parsed)) {
              lineItems = parsed;
            } else if (parsed && typeof parsed === 'object') {
              lineItems = parsed.lineItems || [];
              status = parsed.status || 'PENDING';
            }
          } 
        } catch {}
        return {
          id: String(item.id ?? '0'),
          date: item.date || '',
          company: normalizeCompany(item.company),
          produit: item.produit || '',
          service: item.service || '',
          fournisseur: item.fournisseur || '',
          documentType: (item.document_type || 'FA') as DocumentType,
          bl_nf: item.bl_nf || '',
          montantHt: Number(item.montant_ht ?? item.montantHt) || 0,
          tva: Number(item.tva) || 0,
          tvaPercent: Number(item.tva_percent ?? item.tvaPercent) || 0,
          montantTtc: Number(item.montant_ttc ?? item.montant_ttc ?? item.montant) || 0,
          source: (item.source || 'manual') as 'manual' | 'scan',
          extractionJson: jsonStr || '',
          status: status,
          createdAt: item.created_at || new Date().toISOString(),
          updatedAt: item.updated_at || new Date().toISOString(),
          lineItems: Array.isArray(lineItems) ? lineItems : []
        };
      });
      setLocalEntries(entries);
      return entries;
    } catch (err: any) {
      return getLocalEntries();
    }
  },

  async syncEntry(entry: InvoiceEntry): Promise<{ success: boolean; data?: InvoiceEntry; error?: string }> {
    try {
      const finalCompany = normalizeCompany(entry.company);
      if (!finalCompany) {
        throw new Error("Société invalide. Sélectionnez DANIALAND, SOUSS CAMP ou PLEIN AIR.");
      }

      const isNew = isNaN(Number(entry.id)) && entry.id.includes('-');
      
      const payload: any = {
        date: entry.date,
        company: finalCompany, 
        produit: entry.produit || '',
        service: entry.service || '',
        fournisseur: entry.fournisseur || '',
        document_type: entry.documentType || 'FA',
        bl_nf: entry.bl_nf || '',
        montant_ht: entry.montantHt || 0,
        tva: entry.tva || 0,
        tva_percent: entry.tvaPercent || 20,
        montant_ttc: entry.montantTtc || 0,
        montant: entry.montantTtc || 0, 
        source: entry.source || 'manual',
        extraction_json: JSON.stringify({ 
          lineItems: entry.lineItems || [], 
          status: entry.status || 'PENDING' 
        })
      };

      console.info("Supabase Sync Task:", { company: finalCompany, ref: entry.bl_nf });

      let query;
      if (isNew) {
        query = supabase.from('invoices').insert([payload]);
      } else {
        query = supabase.from('invoices').update(payload).eq('id', entry.id);
      }

      const { data, error } = await query.select().single();

      if (error) {
        console.error("Supabase Sync Failed:", error);
        throw error;
      }
      
      return { 
        success: true, 
        data: { 
          ...entry, 
          id: String(data.id),
          company: finalCompany,
          createdAt: data.created_at || entry.createdAt,
          updatedAt: data.updated_at || entry.updatedAt
        } 
      };
    } catch (err: any) {
      console.error("Storage Sync Error:", err);
      return { success: false, error: err.message };
    }
  },

  async deleteEntry(id: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await supabase.from('invoices').delete().eq('id', id);
      if (error) throw error;
      return { success: true };
    } catch (err: any) {
      console.error("Storage Delete Error:", err);
      return { success: false, error: err.message };
    }
  }
};
