import { test, expect, type Page, type APIRequestContext } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/**
 * PRUEBA E2E DE SISTEMA COMPLETO (sin simulaciones).
 *
 * Un navegador real usa el frontend real, que habla con el backend real y su base de datos.
 * Cada paso hace algo en pantalla y después lo comprueba por otra vía (la API o la vista de otro
 * usuario), para demostrar que el dato atravesó todas las capas:
 *
 *   navegador -> frontend -> API -> base de datos -> API -> frontend de otro usuario
 *
 * Cada paso se registra en logs/sla/AAAA-MM-DD.jsonl del backend como módulo E2E_UI, con el mismo
 * formato que la suite SLA, para que aparezca en el reporte por módulo (tests/sla/sla-report.ts).
 */

const API = (process.env.API_URL || 'http://localhost:4000/api').replace(/\/$/, '');
const RUN_ID = randomUUID().slice(0, 8);
const PASSWORD = 'SlaPrueba2026!';
const LOG_DIR = process.env.SLA_LOG_DIR;
const LOG_FILE = LOG_DIR ? path.join(LOG_DIR, `${new Date().toISOString().slice(0, 10)}.jsonl`) : null;

const client = { fullName: 'Cliente Prueba Sistema', email: `e2e-ui-cliente-${RUN_ID}@freelancerhub.test` };
const freelancer = { fullName: 'Freelancer Prueba Sistema', email: `e2e-ui-freelancer-${RUN_ID}@freelancerhub.test` };
const projectTitle = `Prueba SLA ${RUN_ID} portal web desde la interfaz`;

/** Ejecuta un paso, mide su duración y lo registra como PASS o FAIL; si falla, la prueba se detiene. */
async function step(name: string, pagePath: string, fn: () => Promise<void>): Promise<void> {
  const started = Date.now();
  let error: string | undefined;
  try {
    await test.step(name, fn);
  } catch (err) {
    error = (err instanceof Error ? err.message : String(err)).split('\n')[0].slice(0, 300);
    throw err;
  } finally {
    const record = {
      timestamp: new Date().toISOString(),
      runId: RUN_ID,
      suite: 'E2E_UI',
      module: 'E2E_UI',
      step: name,
      method: 'UI',
      path: pagePath,
      status: error ? 0 : 200,
      expected: [200],
      latencyMs: Date.now() - started,
      result: error ? 'FAIL' : 'PASS',
      ...(error ? { error } : {}),
    };
    if (LOG_FILE) {
      fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true });
      fs.appendFileSync(LOG_FILE, `${JSON.stringify(record)}\n`, 'utf8');
    }
  }
}

async function registerThroughUi(page: Page, user: { fullName: string; email: string }, role: 'Cliente' | 'Freelancer') {
  await page.goto('/register');
  await page.getByRole('button', { name: new RegExp(`Soy ${role}`) }).click();
  await page.getByPlaceholder('ej. Sofía Ramírez').fill(user.fullName);
  await page.getByPlaceholder('ej. sofia@estudio.com').fill(user.email);
  await page.getByPlaceholder('Crea una contraseña segura').fill(PASSWORD);
  await page.getByPlaceholder('Repite tu contraseña').fill(PASSWORD);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Crear mi cuenta' }).click();
  await expect(page).toHaveURL(/\/onboarding/);
}

async function apiLogin(request: APIRequestContext, email: string): Promise<number> {
  const res = await request.post(`${API}/v1/auth/login`, { data: { email, password: PASSWORD } });
  return res.status();
}

test.describe.configure({ mode: 'serial' });

test('Sistema completo: registro, publicación y consulta cruzada entre usuarios', async ({ browser, request }) => {
  const clientPage = await (await browser.newContext()).newPage();
  const freelancerPage = await (await browser.newContext()).newPage();

  await step('UI: cliente se registra en el formulario', '/register', async () => {
    await registerThroughUi(clientPage, client, 'Cliente');
  });

  await step('API confirma que la cuenta existe en la BD', '/v1/auth/login', async () => {
    expect(await apiLogin(request, client.email)).toBe(200);
  });

  await step('UI: cliente publica una convocatoria', '/projects/new', async () => {
    await clientPage.goto('/projects/new');
    await clientPage.getByTestId('input-title').fill(projectTitle);
    await clientPage
      .getByTestId('input-description')
      .fill('Convocatoria creada por la prueba E2E de sistema completo: catálogo, carrito y pagos en línea.');
    await clientPage.getByTestId('input-budget').fill('15000');
    const due = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    await clientPage.getByTestId('input-estimated-date').fill(due);
    for (const skill of ['React', 'Node.js', 'PostgreSQL']) {
      await clientPage.getByTestId('input-custom-skill').fill(skill);
      await clientPage.getByTestId('input-custom-skill').press('Enter');
    }
    await clientPage.getByTestId('btn-submit-convocatoria').click();
    await expect(clientPage).toHaveURL(/\/projects(\?|$)/);
  });

  await step('API confirma que la convocatoria se guardó', '/v1/projects', async () => {
    await expect
      .poll(async () => (await (await request.get(`${API}/v1/projects?search=${RUN_ID}`)).text()).includes(projectTitle))
      .toBe(true);
  });

  await step('UI: freelancer se registra en el formulario', '/register', async () => {
    await registerThroughUi(freelancerPage, freelancer, 'Freelancer');
  });

  await step('UI: freelancer cierra sesión e inicia sesión', '/login', async () => {
    await freelancerPage.evaluate(() => localStorage.clear());
    await freelancerPage.goto('/login');
    await freelancerPage.getByPlaceholder('ej. sofia@estudio.com').fill(freelancer.email);
    await freelancerPage.getByPlaceholder('Introduce tu contraseña').fill(PASSWORD);
    await freelancerPage.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
    await expect(freelancerPage).toHaveURL(/\/dashboard/);
  });

  await step('UI: freelancer ve la convocatoria del cliente en el feed', '/projects', async () => {
    await freelancerPage.goto('/projects');
    await expect(freelancerPage.getByText(projectTitle).first()).toBeVisible();
  });
});
