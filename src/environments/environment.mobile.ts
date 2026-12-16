// Ambiente usado no APK Android (ng build --configuration mobile).
// O celular não acessa "localhost" do computador: a API precisa ser chamada
// pelo endereço do computador/servidor onde ela está rodando, na mesma rede.
// Se o endereço do servidor mudar, altere apiBaseUrl e gere o APK novamente.
export const environment = {
  production: true,
  apiBaseUrl: 'http://10.100.100.11:3000/api',
  supabaseUrl: 'https://ihbozufbykltdaswepqm.supabase.co',
  supabasePublishableKey: 'sb_publishable_ENCgl0NHX2ykUEAG4cmPtg_tmjcnJjz'
};
