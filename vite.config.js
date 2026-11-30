
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'

export default defineConfig(({ mode, command, isPreview }) => {

  // Load environment-specific configuration.
  const env = loadEnv(mode, process.cwd(), '')

  // SSL certificates are required only for the local development server.
  const isDevelopment =
    command === 'serve' &&
    mode === 'development' &&
    !isPreview

  const host = env.HOST || 'desktop-s31r7k7'

  let https

  // Development SSL configuration.
  // Production HTTPS is managed by Nginx.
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

    // Application is deployed at the domain root.
    base: '/',

    // Local development server configuration.
    server: {

      // Port 3000 is required for the registered OAuth redirect URI.
      // strictPort prevents Vite from switching to another port.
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

    // Production build configuration.
    build: {

      // Retain existing deployment directory.
      outDir: 'build',

      assetsDir: 'assets',

      // Remove old build files before generating a new build.
      emptyOutDir: true,

      target: [
        'es2020',
        'chrome87',
        'edge88',
        'firefox78',
        'safari14'
      ],

      sourcemap: false,

      // ExcelJS is loaded dynamically during Excel export.
      chunkSizeWarningLimit: 1000,

      rollupOptions: {

        output: {

          // Split large libraries into separate chunks.
          manualChunks(id) {

            if (!id.includes('node_modules')) return

            // Retain CSS import order.
            if (id.endsWith('.css')) return

            // ExcelJS is loaded dynamically.
            if (
              /[\\/]node_modules[\\/]exceljs[\\/]/.test(id)
            ) return

            // Material UI and Emotion.
            if (
              /[\\/]node_modules[\\/](@mui|@emotion)[\\/]/.test(id)
            ) return 'mui'

            // React and React Router.
            if (
              /[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/.test(id)
            ) return 'react'

            // Bootstrap libraries.
            if (
              /[\\/]node_modules[\\/](bootstrap|react-bootstrap|@restart|@popperjs)[\\/]/.test(id)
            ) return 'bootstrap'

            return 'vendor'

          },

        },

      },

    },

    // Test configuration.
    test: {

      globals: true,

      environment: 'jsdom',

      setupFiles: './src/setupTests.js',

      css: true,

    },

  }

})
