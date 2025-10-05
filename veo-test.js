#!/usr/bin/env node
/**
 * TEST SCRIPT - Stops after entering prompt (doesn't generate video)
 * For verification purposes only
 */

require('dotenv').config({ path: require('path').join(__dirname, '..', 'automation', '.env') });

const puppeteer = require(require('path').join(__dirname, '..', 'automation', 'node_modules', 'puppeteer'));
const path = require('path');

const CONFIG = {
  FLOW_URL: 'https://labs.google/fx/tools/flow',
  USER_DATA_DIR: path.join(__dirname, '..', 'automation', 'flow-browser-profile'),
  HEADLESS: false, // Always visible for testing
};

function log(message) {
  console.log(`[${new Date().toISOString()}] ${message}`);
}

async function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function main() {
  const prompt = process.argv[2] || "Test prompt for verification";

  log('=== TEST MODE: Will stop after entering prompt ===');
  log(`Prompt: ${prompt}`);

  const browser = await puppeteer.launch({
    headless: CONFIG.HEADLESS,
    userDataDir: CONFIG.USER_DATA_DIR,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
    defaultViewport: { width: 1366, height: 768 }
  });

  const page = await browser.newPage();

  try {
    // Navigate
    log('Navigating to Flow...');
    await page.goto(CONFIG.FLOW_URL, { waitUntil: 'networkidle2' });

    // Check login
    try {
      await page.waitForSelector('aria/add_2 New project', { timeout: 10000 });
      log('✓ Logged in');
    } catch {
      log('Not logged in - waiting for manual login...');
      await page.waitForSelector('aria/add_2 New project', { timeout: 300000 });
      log('✓ Login detected');
    }

    // Click New project
    log('Clicking "New project"...');
    await page.click('aria/add_2 New project');
    await wait(3000);
    log('✓ Clicked New project');

    // Wait for textarea
    log('Waiting for prompt textarea...');
    await page.waitForSelector('#PINHOLE_TEXT_AREA_ELEMENT_ID', { timeout: 30000 });
    log('✓ Textarea appeared');

    // Enter prompt
    log('Entering prompt...');
    await page.click('#PINHOLE_TEXT_AREA_ELEMENT_ID');
    await wait(500);
    await page.keyboard.down('Control');
    await page.keyboard.press('A');
    await page.keyboard.up('Control');
    await page.keyboard.press('Backspace');
    await wait(500);
    await page.type('#PINHOLE_TEXT_AREA_ELEMENT_ID', prompt, { delay: 10 });
    log('✓ Prompt entered');

    log('');
    log('========================================');
    log('✓ TEST COMPLETE!');
    log('========================================');
    log('');
    log('Please verify in the browser:');
    log('1. Did it click "New project"? ✓');
    log('2. Did the prompt textarea appear? ✓');
    log('3. Did it type the prompt correctly? ✓');
    log('4. Is "Outputs per prompt" set to 1 or 2?');
    log('');
    log('Press Ctrl+C to close when done verifying.');
    log('');

    // Keep browser open for verification
    await new Promise(() => {}); // Wait forever

  } catch (error) {
    log(`ERROR: ${error.message}`);
    await page.screenshot({ path: path.join(__dirname, 'test-error.png'), fullPage: true });
    log('Screenshot saved to test-error.png');
    process.exit(1);
  }
}

main();
