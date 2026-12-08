import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const root = dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(root, 'index.html'),
        "admin-home": resolve(root, 'pages/admin-home/index.html'),
        "administration": resolve(root, 'pages/administration/index.html'),
        "app-merchants": resolve(root, 'pages/app-merchants/index.html'),
        "bahl-mms": resolve(root, 'pages/bahl-mms/index.html'),
        "bulk-operations": resolve(root, 'pages/bulk-operations/index.html'),
        "checker-bulk-review": resolve(root, 'pages/checker-bulk-review/index.html'),
        "checker-device-review": resolve(root, 'pages/checker-device-review/index.html'),
        "checker-home": resolve(root, 'pages/checker-home/index.html'),
        "checker-merchant-review": resolve(root, 'pages/checker-merchant-review/index.html'),
        "checker-operations-review": resolve(root, 'pages/checker-operations-review/index.html'),
        "checker-pricing-review": resolve(root, 'pages/checker-pricing-review/index.html'),
        "checker-transaction-review": resolve(root, 'pages/checker-transaction-review/index.html'),
        "discount-management": resolve(root, 'pages/discount-management/index.html'),
        "home": resolve(root, 'pages/home/index.html'),
        "login": resolve(root, 'pages/login/index.html'),
        "manual-clearing": resolve(root, 'pages/manual-clearing/index.html'),
        "mdr-management": resolve(root, 'pages/mdr-management/index.html'),
        "merchant-management": resolve(root, 'pages/merchant-management/index.html'),
        "pos-dispute-management": resolve(root, 'pages/pos-dispute-management/index.html'),
        "qr-operations": resolve(root, 'pages/qr-operations/index.html'),
        "recovery": resolve(root, 'pages/recovery/index.html'),
        "refund-shortcharge": resolve(root, 'pages/refund-shortcharge/index.html'),
        "sales-representative": resolve(root, 'pages/sales-representative/index.html'),
        "soundbox-management": resolve(root, 'pages/soundbox-management/index.html'),
        "terminal-management": resolve(root, 'pages/terminal-management/index.html'),
        "transaction-monitoring": resolve(root, 'pages/transaction-monitoring/index.html'),
        "void-transaction": resolve(root, 'pages/void-transaction/index.html'),
      },
    },
  },
})
