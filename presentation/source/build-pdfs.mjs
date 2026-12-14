import { chromium } from '/usr/local/share/bun-global/node_modules/playwright/index.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '..');

const EXECUTABLE_PATH =
  process.env.CHROMIUM_PATH ||
  '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell';

const JOBS = [
  {
    input: path.join(__dirname, 'pitch-deck.html'),
    output: path.join(OUT_DIR, 'InvestIQ_Hackathon_Pitch_Deck.pdf'),
    pdfOptions: {
      width: '13.3333in',
      height: '7.5in',
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: '0in', right: '0in', bottom: '0in', left: '0in' },
    },
    viewport: { width: 1280, height: 720 },
  },
  {
    input: path.join(__dirname, 'presentation-script.html'),
    output: path.join(OUT_DIR, 'InvestIQ_Presentation_Script.pdf'),
    pdfOptions: {
      format: 'Letter',
      printBackground: true,
      preferCSSPageSize: true,
    },
    viewport: { width: 816, height: 1056 },
  },
  {
    input: path.join(__dirname, 'judges-qa.html'),
    output: path.join(OUT_DIR, 'InvestIQ_Judges_QA_Preparation.pdf'),
    pdfOptions: {
      format: 'Letter',
      printBackground: true,
      preferCSSPageSize: true,
    },
    viewport: { width: 816, height: 1056 },
  },
];

const browser = await chromium.launch({
  executablePath: EXECUTABLE_PATH,
  args: ['--no-sandbox', '--disable-setuid-sandbox'],
});

try {
  for (const job of JOBS) {
    const context = await browser.newContext({
      viewport: job.viewport,
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();
    await page.goto(`file://${job.input}`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    await page.pdf({
      path: job.output,
      ...job.pdfOptions,
    });
    await context.close();
    console.log(`Generated: ${job.output}`);
  }
} finally {
  await browser.close();
}
