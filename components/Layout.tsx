
import React, { useState } from 'react';
import { PlusCircle, Settings, BarChart3, History, Menu, X } from 'lucide-react';
import { UserRole, AppTab } from '../types';
import { motion, AnimatePresence } from 'motion/react';

interface LayoutProps {
  children: React.ReactNode;
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  userRole?: UserRole;
}

const DANIALAND_LOGO = 'https://lh3.googleusercontent.com/d/1d77m-neYBVMbpDwMZUP82yRMIJhN_WcL';

const Layout: React.FC<LayoutProps> = ({ children, activeTab, setActiveTab }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuItems = [
    { id: 'new', icon: <PlusCircle size={20} strokeWidth={2.5} />, label: 'Saisie' },
    { id: 'history', icon: <History size={20} strokeWidth={2.5} />, label: 'Historique' },
    { id: 'dashboard', icon: <BarChart3 size={20} strokeWidth={2.5} />, label: 'Statistiques' },
    { id: 'settings', icon: <Settings size={20} strokeWidth={2.5} />, label: 'Paramètres' }
  ];

  return (
    <div className="h-screen overflow-hidden flex flex-col md:flex-row bg-zinc-50 text-zinc-950 font-sans selection:bg-indigo-200">
      {/* Sidebar Desktop */}
      <aside className="hidden md:flex flex-col w-72 bg-white border-r border-zinc-200 p-6 fixed h-full z-40">
        <div className="flex items-center gap-3 mb-10 px-2 group cursor-pointer" onClick={() => setActiveTab('new')}>
          <div className="w-10 h-10 bg-white border border-zinc-100 rounded-[14px] flex items-center justify-center p-1.5 shadow-sm transition-transform group-hover:scale-105">
            <img src={DANIALAND_LOGO} alt="Danialand" className="w-full h-full object-contain" />
          </div>
          <div>
            <h1 className="font-bold text-lg tracking-tight text-zinc-900 leading-none">Danialand</h1>
            <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-widest mt-0.5 block">Contrôle Achats</span>
          </div>
        </div>
        
        <nav className="flex-1 space-y-1">
          {menuItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id as AppTab)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-[16px] transition-all duration-200 relative group outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                activeTab === item.id 
                ? 'bg-zinc-950 text-white shadow-xl shadow-zinc-200' 
                : 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900'
              }`}
            >
              <motion.span 
                initial={false}
                animate={{ scale: activeTab === item.id ? 1 : 0.95 }}
                className="transition-transform duration-300"
              >
                {item.icon}
              </motion.span>
              <span className="font-semibold text-[13px] tracking-wide">{item.label}</span>
              {activeTab === item.id && (
                <motion.div layoutId="active-indicator" className="absolute right-3 w-1.5 h-1.5 bg-white rounded-full opacity-100"></motion.div>
              )}
            </button>
          ))}
        </nav>

        <div className="mt-auto pt-6 text-center">
          <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-[0.1em]">Version SaaS 2.0</p>
        </div>
      </aside>

      {/* Header Mobile */}
      <header className="md:hidden flex items-center justify-between px-6 py-4 bg-white/80 backdrop-blur-xl border-b border-zinc-200 sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-white border border-zinc-100 rounded-xl flex items-center justify-center p-1.5 shadow-sm">
            <img src={DANIALAND_LOGO} alt="Danialand" className="w-full h-full object-contain" />
          </div>
          <span className="font-bold text-zinc-900 text-[15px] tracking-tight">Danialand Pro</span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 md:ml-72 p-6 md:p-12 pb-32 md:pb-12 max-w-[1600px] w-full h-full overflow-y-auto custom-scrollbar">
        <AnimatePresence mode="wait">
          <motion.div 
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            className="w-full max-w-6xl mx-auto"
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile Tab Bar */}
      <nav className="md:hidden fixed bottom-6 left-4 right-4 bg-zinc-950/90 backdrop-blur-xl border border-white/10 flex justify-around p-2.5 z-50 shadow-2xl rounded-[28px]">
        {menuItems.map(item => (
          <button 
            key={item.id}
            onClick={() => setActiveTab(item.id as AppTab)}
            className={`flex flex-col items-center p-2.5 rounded-[20px] transition-all duration-300 relative outline-none ${
              activeTab === item.id 
              ? 'text-white bg-zinc-800 scale-100' 
              : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {item.icon}
            {activeTab === item.id && (
                <motion.div layoutId="mobile-indicator" className="absolute bottom-1 w-1 h-1 bg-white rounded-full"></motion.div>
            )}
          </button>
        ))}
      </nav>
    </div>
  );
};

export default Layout;
