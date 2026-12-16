import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'br.com.checklistdigital.app',
  appName: 'Checklist Digital',
  webDir: 'www',
  server: {
    // A API é acessada por HTTPS (Render); o app carrega em https://localhost
    // e não precisa liberar tráfego sem criptografia.
    androidScheme: 'https'
  }
};

export default config;
