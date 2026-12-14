import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.h3trends.admin",
  appName: "H3 Trends Admin",
  webDir: "dist",
  server: {
    // The native shell loads the already-deployed, authenticated Admin web app.
    url: "https://h3-trends-collection-admin.vercel.app",
    cleartext: false
  }
};

export default config;
