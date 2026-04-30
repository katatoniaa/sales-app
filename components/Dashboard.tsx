
import React, { useMemo, useState, useEffect } from 'react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  Cell, PieChart, Pie
} from 'recharts';
import { 
  Wallet, Users, Briefcase, PieChart as PieIcon, Activity, Inbox,
  Percent
} from 'lucide-react';
import { InvoiceEntry, Company } from '../types';
import { FIXED_COMPANIES } from '../constants';
import { motion, AnimatePresence } from 'motion/react';

interface DashboardProps {
  entries: InvoiceEntry[];
  onViewEntry?: (entry: InvoiceEntry) => void;
}

const COMPANY_COLORS: Record<string, string> = { 
  'DANIALAND': '#6366f1', // Indigo 600
  'SOUSS CAMP': '#f59e0b', // Amber 500
  'AYOUR CONCEPT': '#10b981' // Emerald 500
};

const CustomTooltip = ({ active, payload, label, formatCurrency }: any) => {
  if (active && payload && payload.length) {
    return (
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white/95 backdrop-blur-xl p-4 rounded-2xl shadow-xl border border-zinc-100"
      >
        <p className="text-[10px] font-black text-zinc-400 uppercase tracking-widest mb-2 border-b border-zinc-50 pb-2">{label}</p>
        {payload.map((entry: any, index: number) => (
          <div key={index} className="flex items-center justify-between gap-4 py-1">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color || entry.fill }}></div>
              <span className="text-[11px] font-bold text-zinc-600 uppercase">{entry.name}:</span>
            </div>
            <span className="text-xs font-black text-indigo-600">{formatCurrency(entry.value)}</span>
          </div>
        ))}
      </motion.div>
    );
  }
  return null;
};

const Dashboard: React.FC<DashboardProps> = ({ entries, onViewEntry }) => {
  const [companyFilter, setCompanyFilter] = useState<Company | 'TOUS'>('TOUS');
  const [supplierFilter, setSupplierFilter] = useState<string | 'TOUS'>('TOUS');
  const [dateRange, setDateRange] = useState<'7j' | '30j' | 'tout'>('tout');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const availableSuppliers = useMemo(() => {
    const suppliers = entries.map(e => e.fournisseur).filter(Boolean);
    return [...new Set(suppliers)].sort();
  }, [entries]);

  // Détection des doublons
  const duplicates = useMemo(() => {
    const refAmountCounts: Record<string, number> = {};
    const dateAmountCounts: Record<string, number> = {};
    
    entries.forEach(e => {
      const rawRef = (e.bl_nf || '').trim();
      const cleanRef = rawRef.replace(/[^a-z0-9]/gi, '').toLowerCase();
      const date = (e.date || '').trim();
      const montant = Math.round(Number(e.montantTtc || 0) * 100);

      if (cleanRef !== '') {
        const keyRA = `RA-${cleanRef}-${montant}`;
        refAmountCounts[keyRA] = (refAmountCounts[keyRA] || 0) + 1;
      }
      const keyDA = `DA-${date}-${montant}`;
      dateAmountCounts[keyDA] = (dateAmountCounts[keyDA] || 0) + 1;
    });

    return entries.filter(e => {
      const rawRef = (e.bl_nf || '').trim();
      const cleanRef = rawRef.replace(/[^a-z0-9]/gi, '').toLowerCase();
      const date = (e.date || '').trim();
      const montant = Math.round(Number(e.montantTtc || 0) * 100);
      
      const hasDuplicateRef = cleanRef !== '' && refAmountCounts[`RA-${cleanRef}-${montant}`] > 1;
      const hasDuplicateDate = dateAmountCounts[`DA-${date}-${montant}`] > 1;
      
      return hasDuplicateRef || hasDuplicateDate;
    });
  }, [entries]);

  const filteredEntries = useMemo(() => {
    let list = [...entries];
    if (companyFilter !== 'TOUS') list = list.filter(e => e.company === companyFilter);
    if (supplierFilter !== 'TOUS') list = list.filter(e => e.fournisseur === supplierFilter);
    
    if (dateRange !== 'tout') {
      const now = new Date();
      const cutoff = new Date();
      if (dateRange === '7j') cutoff.setDate(now.getDate() - 7);
      if (dateRange === '30j') cutoff.setDate(now.getDate() - 30);
      list = list.filter(e => new Date(e.date) >= cutoff);
    }
    
    return list.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [entries, companyFilter, supplierFilter, dateRange]);

  const stats = useMemo(() => {
    const totalTtc = filteredEntries.reduce((acc, curr) => acc + (Number(curr.montantTtc) || 0), 0);
    const totalTva = filteredEntries.reduce((acc, curr) => acc + (Number(curr.tva) || 0), 0);
    const average = filteredEntries.length > 0 ? totalTtc / filteredEntries.length : 0;
    
    const bySupplier: Record<string, number> = {};
    const byService: Record<string, number> = {};
    const byCompany: Record<string, number> = {};
    const byTvaRate: Record<string, number> = {};
    const timelineData: Record<string, { DANIALAND: number, 'SOUSS CAMP': number, 'AYOUR CONCEPT': number, tvaTotal: number, ttcTotal: number }> = {};
    
    filteredEntries.forEach(e => {
      const fournisseur = e.fournisseur || 'DIVERS';
      const service = e.service || 'AUTRE';
      const company = e.company || 'NON DÉFINI';
      const ttc = Number(e.montantTtc) || 0;
      const tva = Number(e.tva) || 0;
      const rate = e.tvaPercent !== undefined ? `${e.tvaPercent}%` : 'Inconnu';

      const timeKey = dateRange === 'tout' ? e.date.substring(0, 7) : e.date;

      bySupplier[fournisseur] = (bySupplier[fournisseur] || 0) + ttc;
      byService[service] = (byService[service] || 0) + ttc;
      byCompany[company] = (byCompany[company] || 0) + ttc;
      byTvaRate[rate] = (byTvaRate[rate] || 0) + tva;
      
      if (!timelineData[timeKey]) {
        timelineData[timeKey] = { DANIALAND: 0, 'SOUSS CAMP': 0, 'AYOUR CONCEPT': 0, tvaTotal: 0, ttcTotal: 0 };
      }
      if (e.company && (e.company === 'DANIALAND' || e.company === 'SOUSS CAMP' || e.company === 'AYOUR CONCEPT')) {
        timelineData[timeKey][e.company] += ttc;
      }
      timelineData[timeKey].tvaTotal += tva;
      timelineData[timeKey].ttcTotal += ttc;
    });

    const sortedTimeline = Object.entries(timelineData)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([name, data]) => ({ name, ...data }));

    const supplierSorted = Object.entries(bySupplier).sort((a, b) => b[1] - a[1]);
    const serviceSorted = Object.entries(byService).sort((a, b) => b[1] - a[1]);

    return {
      totalTtc,
      totalTva,
      average,
      highestSupplier: supplierSorted[0] || ['-', 0],
      highestService: serviceSorted[0] || ['-', 0],
      companyData: Object.entries(byCompany).map(([name, value]) => ({ name, value })),
      tvaRateData: Object.entries(byTvaRate)
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value),
      timelineChartData: sortedTimeline,
      topSuppliersData: supplierSorted.slice(0, 10).map(([name, value]) => ({ name, value }))
    };
  }, [filteredEntries, dateRange]);

  const formatCurrency = (val: number) => 
    new Intl.NumberFormat('fr-MA', { 
      style: 'currency', 
      currency: 'MAD', 
      maximumFractionDigits: 0 
    }).format(val);

  if (!entries.length) {
    return (
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center justify-center min-h-[60vh] text-center"
      >
        <div className="w-24 h-24 bg-zinc-100 rounded-full flex items-center justify-center text-zinc-400 mb-6 border-4 border-dashed border-zinc-200">
          <Inbox size={48} />
        </div>
        <h2 className="text-2xl font-black text-zinc-800">Aucune donnée disponible</h2>
        <p className="text-zinc-500 mt-2 max-w-xs font-medium">Saisissez vos premières factures pour activer les analyses graphiques.</p>
      </motion.div>
    );
  }

  const kpis = [
    { label: 'Volume TTC', val: formatCurrency(stats.totalTtc), Icon: Wallet, bgClass: 'bg-indigo-50', textClass: 'text-indigo-600', glowClass: 'from-indigo-100/0 to-indigo-100/50' },
    { label: 'Total TVA', val: formatCurrency(stats.totalTva), Icon: Percent, bgClass: 'bg-fuchsia-50', textClass: 'text-fuchsia-600', glowClass: 'from-fuchsia-100/0 to-fuchsia-100/50' },
    { label: 'Panier Moyen', val: formatCurrency(stats.average), Icon: Activity, bgClass: 'bg-emerald-50', textClass: 'text-emerald-600', glowClass: 'from-emerald-100/0 to-emerald-100/50' },
    { label: 'Top Fournisseur', val: stats.highestSupplier[0], sub: formatCurrency(stats.highestSupplier[1] as number), Icon: Users, bgClass: 'bg-amber-50', textClass: 'text-amber-600', glowClass: 'from-amber-100/0 to-amber-100/50' },
    { label: 'Service Débité', val: stats.highestService[0], sub: formatCurrency(stats.highestService[1] as number), Icon: Briefcase, bgClass: 'bg-purple-50', textClass: 'text-purple-600', glowClass: 'from-purple-100/0 to-purple-100/50' }
  ];

  return (
    <div className={`space-y-8 pb-32 transition-all duration-700 ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
      
      {/* Contrôles et Filtres */}
      <div className="bg-white p-6 rounded-[24px] shadow-sm border border-zinc-200 flex flex-col lg:flex-row items-center justify-between gap-6 transition-all duration-500 hover:shadow-xl">
        <div className="flex items-center gap-4">
          <div className="px-4 py-2 bg-zinc-50 rounded-2xl border border-zinc-100 shadow-sm">
            <span className="font-black text-zinc-400 text-[10px] uppercase tracking-[0.2em]">filters</span>
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 w-full lg:w-auto">
          <select 
            value={companyFilter} 
            onChange={(e) => setCompanyFilter(e.target.value as any)} 
            className="px-5 py-3 bg-zinc-50 border-2 border-transparent rounded-2xl text-[10px] font-black uppercase text-zinc-700 outline-none focus:bg-white focus:border-indigo-500 focus:ring-8 focus:ring-indigo-50 transition-all cursor-pointer"
          >
            <option value="TOUS">Toutes Sociétés</option>
            {FIXED_COMPANIES.map(c => <option key={c} value={c}>{c === 'AYOUR CONCEPT' ? 'PLEIN AIR' : c}</option>)}
          </select>

          <select 
            value={supplierFilter} 
            onChange={(e) => setSupplierFilter(e.target.value as any)} 
            className="px-5 py-3 bg-zinc-50 border-2 border-transparent rounded-2xl text-[10px] font-black uppercase text-zinc-700 outline-none focus:bg-white focus:border-indigo-500 focus:ring-8 focus:ring-indigo-50 transition-all cursor-pointer"
          >
            <option value="TOUS">Tous Fournisseurs</option>
            {availableSuppliers.map(s => <option key={s} value={s}>{s}</option>)}
          </select>

          <div className="flex bg-zinc-100 p-1 rounded-2xl border border-zinc-200">
            {(['tout', '30j', '7j'] as const).map(range => (
              <button
                key={range}
                onClick={() => setDateRange(range)}
                className={`flex-1 px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${
                  dateRange === range ? 'bg-white text-indigo-600 shadow-md' : 'text-zinc-400 hover:text-zinc-600'
                }`}
              >
                {range === 'tout' ? 'Tout' : range}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
        {kpis.map((kpi, i) => (
          <motion.div 
            key={i} 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="bg-white p-6 rounded-[24px] shadow-sm border border-zinc-200 transition-all duration-300 hover:shadow-xl relative overflow-hidden group"
          >
            <div className={`absolute top-0 right-0 w-24 h-24 bg-gradient-to-br ${kpi.glowClass} rounded-bl-[100px] z-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500`}></div>
            <div className={`w-12 h-12 mb-4 rounded-xl flex items-center justify-center ${kpi.bgClass} ${kpi.textClass} relative z-10`}>
              <kpi.Icon size={24} strokeWidth={2.5} />
            </div>
            <p className="text-zinc-500 text-[9px] font-black uppercase tracking-[0.2em] mb-1 relative z-10">{kpi.label}</p>
            <h3 className="text-xl font-black text-zinc-900 truncate tracking-tight mb-0.5 relative z-10">{kpi.val}</h3>
            {kpi.sub && <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wide truncate relative z-10">{kpi.sub}</p>}
          </motion.div>
        ))}
      </div>

      {/* Section Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="bg-white p-8 rounded-[24px] shadow-sm border border-zinc-200 flex flex-col h-[450px] lg:col-span-2 transition-all duration-500 hover:shadow-xl group overflow-hidden">
          <div className="flex items-center justify-between mb-8">
            <h4 className="font-black text-zinc-800 flex items-center gap-3">
              <Activity className="text-indigo-600" /> Évolution des Flux (TTC)
            </h4>
          </div>
          <div className="flex-1 min-h-0 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.timelineChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorD" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={COMPANY_COLORS['DANIALAND']} stopOpacity={0.2}/>
                    <stop offset="95%" stopColor={COMPANY_COLORS['DANIALAND']} stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorS" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={COMPANY_COLORS['SOUSS CAMP']} stopOpacity={0.2}/>
                    <stop offset="95%" stopColor={COMPANY_COLORS['SOUSS CAMP']} stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorP" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={COMPANY_COLORS['AYOUR CONCEPT']} stopOpacity={0.2}/>
                    <stop offset="95%" stopColor={COMPANY_COLORS['AYOUR CONCEPT']} stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 9, fontWeight: 900, fill: '#94a3b8' }} 
                  dy={10}
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 9, fontWeight: 900, fill: '#94a3b8' }}
                  tickFormatter={(val) => val >= 1000 ? `${(val/1000).toFixed(1)}k` : val}
                />
                <Tooltip content={<CustomTooltip formatCurrency={formatCurrency} />} />
                <Area type="monotone" dataKey="DANIALAND" stroke={COMPANY_COLORS['DANIALAND']} fillOpacity={1} fill="url(#colorD)" strokeWidth={4} stackId="1" />
                <Area type="monotone" dataKey="SOUSS CAMP" stroke={COMPANY_COLORS['SOUSS CAMP']} fillOpacity={1} fill="url(#colorS)" strokeWidth={4} stackId="1" />
                <Area type="monotone" dataKey="AYOUR CONCEPT" stroke={COMPANY_COLORS['AYOUR CONCEPT']} fillOpacity={1} fill="url(#colorP)" strokeWidth={4} stackId="1" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-8 rounded-[24px] shadow-sm border border-zinc-200 flex flex-col h-[450px] transition-all duration-500 hover:shadow-xl group">
          <div className="flex items-center justify-between mb-8">
            <h4 className="font-black text-zinc-800 flex items-center gap-3">
              <PieIcon className="text-indigo-600" /> Répartition Société
            </h4>
          </div>
          <div className="flex-1 min-h-0 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={stats.companyData} cx="50%" cy="50%" innerRadius={70} outerRadius={100} paddingAngle={8} dataKey="value" stroke="none">
                  {stats.companyData.map((e, i) => (
                    <Cell key={i} fill={COMPANY_COLORS[e.name] || '#cbd5e1'} className="cursor-pointer" />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip formatCurrency={formatCurrency} />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
