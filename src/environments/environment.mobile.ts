// Ambiente usado no APK Android e no app Windows (ng build --configuration mobile).
// Aponta para a API publicada na internet (Render), com HTTPS, para funcionar
// em qualquer rede: Wi-Fi da empresa, 4G/5G ou em casa.
// Se o endereço da API mudar, altere apiBaseUrl e gere o APK/instalador novamente.
export const environment = {
  production: true,
  apiBaseUrl: 'https://checklist-digital-api.onrender.com/api',
  supabaseUrl: 'https://ihbozufbykltdaswepqm.supabase.co',
  supabasePublishableKey: 'sb_publishable_ENCgl0NHX2ykUEAG4cmPtg_tmjcnJjz'
};
