import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'

export default defineConfig(({ mode, command, isPreview }) => {

  // Load all environment variables
  const env = loadEnv(mode, process.cwd(), '')

  const isDevelopment =
    command === 'serve' &&
    mode === 'development' &&
    !isPreview

    const host = env.HOST || 'desktop-s31r7k7'

    let https = undefined


   if (isDevelopment) {

    const certFile =
      env.SSL_CRT_FILE ||
      'D:/dev/cinematography-config/cert.pem'

    const keyFile =
      env.SSL_KEY_FILE ||
      'D:/dev/cinematography-config/key.pem'

    try {

      https = {
        cert: fs.readFileSync(certFile),
        key: fs.readFileSync(keyFile),
      }

      console.info(
        '[vite.config] Development HTTPS enabled'
      )

    } catch (err) {

      console.warn(
        `[vite.config] ${err.message}; falling back to HTTP`
      )

    }

  }

  return {

    plugins: [react()],

    server: {

      port: 3000,

      strictPort: true,

      host: host,

      allowedHosts: [
        host,
        'localhost',
        '127.0.0.1'
      ],

      https: https,

    },

    build: {

      outDir: 'build',

      assetsDir: 'assets',

      target: [
        'es2020',
        'chrome87',
        'edge88',
        'firefox78',
        'safari14'
      ],

      sourcemap: false,

      chunkSizeWarningLimit: 1000,

      rollupOptions: {

        output: {

          manualChunks(id) {

            // Application source code
            if (!id.includes('node_modules')) {
              return
            }

            // Preserve CSS import order
            if (id.endsWith('.css')) {
              return
            }

            // ExcelJS - retain dynamic import
            if (/[\\/]node_modules[\\/]exceljs[\\/]/.test(id)) {
              return
            }

            // AG Grid
            if (/[\\/]node_modules[\\/](ag-grid-community|ag-grid-react)[\\/]/.test(id)) {
              return 'ag-grid'
            }

            // Material UI and Emotion
            if (/[\\/]node_modules[\\/](@mui|@emotion)[\\/]/.test(id)) {
              return 'mui'
            }

            // React and React Router
            if (/[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/.test(id)) {
              return 'react'
            }

            // Bootstrap
            if (/[\\/]node_modules[\\/](bootstrap|react-bootstrap|@restart|@popperjs)[\\/]/.test(id)) {
              return 'bootstrap'
            }

            // Other third-party libraries
            return 'vendor'

          },

        },

      },

    },

    test: {

      globals: true,

      environment: 'jsdom',

      setupFiles: './src/setupTests.js',

      css: true,

    },

  }

})