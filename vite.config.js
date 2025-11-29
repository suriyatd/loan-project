// vite.config.js
import { defineConfig } from 'vite'

export default defineConfig({
    server: {
        proxy: {
            // Loan Management routes
            '/take-loan': {
                target: 'http://localhost:8990',
                changeOrigin: true,
            },
            '/avail-loan': {
                target: 'http://localhost:8990',
                changeOrigin: true,
            },
            '/history-loan': {
                target: 'http://localhost:8990',
                changeOrigin: true,
            },
            // Playgrounds API routes
            '/api': {
                target: 'http://localhost:8990',
                changeOrigin: true,
            },
            '/artifact': {
                target: 'http://localhost:8990',
                changeOrigin: true,
            }
        }
    }
})