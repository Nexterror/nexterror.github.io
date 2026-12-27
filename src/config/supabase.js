import { createClient } from "@supabase/supabase-js";

// As credenciais públicas do Supabase são carregadas pelas variáveis VITE_.
// Nunca coloque a chave service_role neste arquivo ou em qualquer código do navegador.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn("Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no arquivo .env.local.");
}

export const supabase = createClient(
  supabaseUrl || "https://configurar.supabase.co",
  supabaseAnonKey || "chave-publica-nao-configurada"
);
