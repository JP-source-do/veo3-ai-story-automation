#!/usr/bin/env node
/**
 * DEBUG SCRIPT - Check what elements exist after video completes
 */

require('dotenv').config({ path: require('path').join(__dirname, '..', 'automation', '.env') });

const puppeteer = require(require('path').join(__dirname, '..', 'automation', 'node_modules', 'puppeteer'));
const path = require('path');

const CONFIG = {
  FLOW_URL: 'https://labs.google/fx/tools/flow',
  USER_DATA_DIR: path.join(__dirname, '..', 'automation', 'flow-browser-profile'),
  HEADLESS: false,
};

function log(message) {
  console.log(`[${new Date().toISOString()}] ${message}`);
}

async function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function main() {
  const prompt = "A samurai walking";

  log('=== DEBUG MODE ===');

  const browser = await puppeteer.launch({
    headless: CONFIG.HEADLESS,
    userDataDir: CONFIG.USER_DATA_DIR,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
    defaultViewport: { width: 1366, height: 768 }
  });

  const page = await browser.newPage();

  try {
    log('Navigating to Flow...');
    await page.goto(CONFIG.FLOW_URL, { waitUntil: 'networkidle2' });
    await page.waitForSelector('aria/add_2 New project', { timeout: 10000 });
    log('✓ Logged in');

    log('Clicking "New project"...');
    await page.click('aria/add_2 New project');
    await wait(3000);

    log('Entering prompt...');
    await page.waitForSelector('#PINHOLE_TEXT_AREA_ELEMENT_ID', { timeout: 30000 });
    await page.click('#PINHOLE_TEXT_AREA_ELEMENT_ID');
    await wait(500);
    await page.keyboard.down('Control');
    await page.keyboard.press('A');
    await page.keyboard.up('Control');
    await page.keyboard.press('Backspace');
    await wait(500);
    await page.type('#PINHOLE_TEXT_AREA_ELEMENT_ID', prompt, { delay: 10 });

    log('Clicking Generate...');
    await wait(2000);
    const generateSelectors = ['button.eEpoHF > i', 'text/arrow_forward'];
    for (const selector of generateSelectors) {
      try {
        await page.waitForSelector(selector, { timeout: 5000 });
        await page.click(selector);
        log('✓ Generation started');
        break;
      } catch { continue; }
    }

    log('');
    log('Waiting for video to complete (you tell me when it\'s done)...');
    log('Press Ctrl+C after video is complete and I\'ll show you what elements exist');
    log('');

    // Wait forever
    await new Promise(() => {});

  } catch (error) {
    log(`ERROR: ${error.message}`);
  }
}

main();
