
import { ExtractionResult, Company } from "../types";

const parseCurrency = (val: any): number => {
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  if (!val || val === 'null' || val === '') return 0;
  
  try {
    let s = String(val).trim();
    s = s.replace(/[A-Z]|[a-z]|[$€£]|MAD|Dh|DH/g, '').replace(/\s/g, '').replace(/\u00A0/g, '');
    const lastDot = s.lastIndexOf('.');
    const lastComma = s.lastIndexOf(',');
    if (lastDot > lastComma) s = s.replace(/,/g, '');
    else if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(',', '.');
    const parsed = parseFloat(s);
    return isNaN(parsed) ? 0 : Number(parsed.toFixed(2));
  } catch { return 0; }
};

const normalizeDate = (dateStr: string | null): string | null => {
  if (!dateStr) return null;
  const s = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const day = dmy[1].padStart(2, '0');
    const month = dmy[2].padStart(2, '0');
    const year = dmy[3];
    return `${year}-${month}-${day}`;
  }
  return null;
};

export interface FileData {
  base64Data: string;
  mimeType: string;
}

export const extractInvoiceData = async (
  files: FileData[],
  existingServices: string[],
  existingFournisseurs: string[],
  signal?: AbortSignal
): Promise<ExtractionResult & { produitsClasses?: Record<string, string[]> }> => {
  try {
    const response = await fetch('/api/extract-invoice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ files, existingServices, existingFournisseurs }),
      signal
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      const err = new Error(errorData?.error || "Erreur lors de l'extraction.");
      (err as any).type = errorData?.type || "PROCESS_ERROR";
      throw err;
    }

    const result = await response.json();

    if (!result.isBillingDocument) return { date: null, company: null, produit: null, fournisseur: null, service: null, documentType: 'FA', bl_nf: null, montantHt: null, tva: null, tvaPercent: null, montantTtc: null, currency: 'MAD', notes: "Non valide.", isBillingDocument: false };

    let matchedCompany: Company | null = null;
    const extractedComp = String(result.company || '').toUpperCase();
    if (extractedComp.includes('DANIALAND')) matchedCompany = 'DANIALAND';
    else if (extractedComp.includes('SOUSS')) matchedCompany = 'SOUSS CAMP';
    else if (extractedComp.includes('AYOUR') || extractedComp.includes('PLEIN AIR') || extractedComp.includes('CONCEPT')) matchedCompany = 'AYOUR CONCEPT';

    return {
      date: normalizeDate(result.date),
      company: matchedCompany,
      produit: (result.produit || '').toUpperCase(),
      categorie: (result.categorie || 'DIVERS').toUpperCase(),
      lineItems: result.lineItems || [],
      fournisseur: (result.fournisseur || '').trim().toUpperCase(),
      service: (result.service || '').trim().toUpperCase(), 
      documentType: (result.documentType === 'BL') ? 'BL' : 'FA',
      bl_nf: result.bl_nf || null,
      montantHt: parseCurrency(result.montantHt),
      tva: parseCurrency(result.tva),
      tvaPercent: result.tvaPercent || 20,
      montantTtc: parseCurrency(result.montantTtc),
      currency: 'MAD',
      isBillingDocument: true,
      notes: null,
      produitsClasses: (() => {
        const classes: Record<string, string[]> = result.produitsClasses || {};
        const cat = (result.categorie || 'DIVERS').toUpperCase();
        if (!classes[cat]) classes[cat] = [];
        if (result.produit) classes[cat].push(result.produit.toUpperCase());
        if (result.lineItems) {
          for (const li of result.lineItems) {
            if (li.description) classes[cat].push(li.description.toUpperCase());
          }
        }
        return classes;
      })()
    };
  } catch (error: any) {
    console.error("Extraction Error:", error);
    let errorMessage = "Erreur de traitement interne ou de connexion à l'IA.";
    let errorType = error?.type || "PROCESS_ERROR";

    if (error?.name === 'AbortError') {
      errorMessage = "L'opération a été annulée.";
      errorType = "ABORT";
    } else if (error?.message === 'Failed to fetch' || error?.message?.includes('NetworkError')) {
      errorMessage = "Erreur de connexion aux serveurs. Le serveur est-il en cours d'exécution ?";
      errorType = "NETWORK_ERROR";
    } else if (error?.message) {
      errorMessage = error.message;
    }

    const e = new Error(errorMessage);
    (e as any).type = errorType;
    throw e;
  }
};
