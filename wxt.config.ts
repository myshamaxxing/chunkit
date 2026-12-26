import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

// See https://wxt.dev/api/config.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  manifest: {
    name: 'Task Chunker',
    description: 'Break big tasks into small, timed chunks.',
    permissions: ['storage', 'notifications', 'sidePanel', 'alarms', 'contextMenus'],
    action: { default_title: 'Task Chunker' },
  },
});
