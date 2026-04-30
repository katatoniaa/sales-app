
export type Company = 'DANIALAND' | 'SOUSS CAMP' | 'AYOUR CONCEPT';
export type UserRole = 'ADMIN' | 'EDITOR' | 'VIEWER';
export type DocumentType = 'BL' | 'FA';

export interface LineItem {
  description: string;
  quantity: number | string;
  unitPrice: number | string;
  total: number | string;
}

export interface InvoiceEntry {
  id: string;
  date: string;
  company: Company | null;
  produit: string;
  categorie?: string;
  produitsList?: string[]; 
  lineItems?: LineItem[]; 
  service: string;
  fournisseur: string;
  documentType: DocumentType;
  bl_nf: string;
  montantHt: number;
  tva: number;
  tvaPercent: number;
  montantTtc: number;
  source: 'manual' | 'scan';
  status?: 'PENDING' | 'PAID' | 'ON_HOLD';
  createdAt: string;
  updatedAt: string;
  originalFileName?: string;
  extractionJson?: string;
}

export interface ExtractionResult {
  date: string | null;
  company: Company | null;
  produit: string | null; 
  categorie?: string;
  produitsList?: string[]; 
  lineItems?: LineItem[];
  fournisseur: string | null;
  service: string | null;
  documentType: DocumentType | null;
  bl_nf: string | null;
  montantHt: number | null;
  tva: number | null;
  tvaPercent: number | null;
  montantTtc: number | null;
  currency: string | null;
  notes: string | null;
  isBillingDocument?: boolean;
  confidence?: {
    [key: string]: 'high' | 'medium' | 'low';
  };
}

export type StorageType = 'GOOGLE_SHEETS' | 'EXCEL_GRAPH' | 'LOCAL_EXPORT';

export interface AppSettings {
  storageType: StorageType;
  sheetId?: string;
  targetTable?: string;
  isLoggedIn: boolean;
  accessToken?: string;
  refreshToken?: string;
  userRole?: UserRole;
}

export type AppTab = 'new' | 'history' | 'dashboard' | 'settings';
