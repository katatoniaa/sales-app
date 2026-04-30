
import { createClient } from '@supabase/supabase-js';

const envUrl = import.meta.env.VITE_SUPABASE_URL;
const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const SUPABASE_URL = (envUrl && envUrl.startsWith('http')) ? envUrl : 'https://bfoldcvjrzohhucoibbj.supabase.co';
const SUPABASE_ANON_KEY = (envKey && envKey !== 'YOUR_SUPABASE_ANON_KEY') ? envKey : 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJmb2xkY3ZqcnpvaGh1Y29pYmJqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk2ODk3ODQsImV4cCI6MjA4NTI2NTc4NH0.wSVWtQmVfxyc-hLp5wycu-QDHk_9MRMkzVMpc0qkRaQ';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  },
  global: {
    headers: { 'x-application-name': 'controle-achat' }
  }
});
