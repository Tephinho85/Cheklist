import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'br.com.checklistdigital.app',
  appName: 'Checklist Digital',
  webDir: 'www',
  server: {
    // A API da rede interna usa HTTP; o app precisa carregar em http e
    // liberar tráfego sem TLS para conseguir chamá-la.
    androidScheme: 'http',
    cleartext: true
  }
};

export default config;
