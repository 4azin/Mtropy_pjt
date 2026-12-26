import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'zustand'],
          'vendor-three': ['three', '@react-three/fiber', '@react-three/drei'],
          'vendor-ui': [
            'framer-motion',
            '@dnd-kit/core',
            '@dnd-kit/utilities',
            'lucide-react',
            'html-to-image',
          ],
          'vendor-supabase': ['@supabase/supabase-js'],
        },
      },
    },
  },
});
