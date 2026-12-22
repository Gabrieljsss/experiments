/**
 * Endereço e chave pública do Supabase. A chave "publishable" (ou "anon") é feita
 * para ficar no site: o acesso aos dados é protegido pelo login e pelas regras de
 * acesso do banco (supabase/schema.sql). NUNCA coloque aqui a chave secreta
 * (secret / service_role).
 *
 * Com a chave vazia, o app funciona só no navegador (modo local).
 */
export const SUPABASE_URL = 'https://fwbzoqesfpdqihfhhhhn.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_FUX0EovLqAim5sa4KFy22w_h4Qngd9J';

export const nuvemConfigurada = !!(SUPABASE_URL && SUPABASE_KEY);
