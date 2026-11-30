import { defineConfig, devices } from '@playwright/test';
import os from 'node:os';
import path from 'node:path';

/**
 * Configuración de la prueba E2E de sistema completo (e2e-fullstack/).
 * A diferencia de playwright.config.ts, aquí no se simula la API: el navegador usa el
 * frontend y el backend reales, que deben estar corriendo (scripts/run-tests.sh del backend los levanta).
 *
 * Variables:
 *   WEB_URL            URL del frontend (por defecto http://localhost:5173)
 *   API_URL            URL de la API (por defecto http://localhost:4000/api)
 *   SLA_LOG_DIR        carpeta logs/sla del backend; cada paso se registra ahí como módulo E2E_UI
 *   CHROMIUM_PATH      navegador del sistema, si no se instaló el de Playwright
 *   E2E_CHANNEL        msedge o chrome instalados (en Windows se usa Edge, que viene con el sistema)
 *   E2E_HEADED=1       muestra el navegador (útil en una demostración)
 *   E2E_OUTPUT_DIR     capturas y trazas de fallas; van fuera del proyecto porque Vite recarga la
 *                      página cada vez que cambia un archivo dentro de él
 */
export default defineConfig({
  testDir: './e2e-fullstack',
  timeout: 120 * 1000,
  expect: { timeout: 15000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: process.env.WEB_URL || 'http://localhost:5173',
    headless: process.env.E2E_HEADED !== '1',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    channel: process.env.E2E_CHANNEL || undefined,
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH || undefined,
      slowMo: process.env.E2E_HEADED === '1' ? 250 : 0,
    },
  },
  outputDir: process.env.E2E_OUTPUT_DIR || path.join(os.tmpdir(), 'freelancerhub-e2e'),
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
