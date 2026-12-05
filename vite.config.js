import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Локально — корень; в GitHub Actions — /StudyFlow/.
  base: process.env.DEPLOY_BASE_PATH || '/',
  plugins: [react()],
})
