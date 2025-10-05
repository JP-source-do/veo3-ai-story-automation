#!/usr/bin/env node
/**
 * LEARNING SCRIPT - Just opens browser and waits
 * You do the full end-to-end process manually, then Claude will mirror it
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

async function main() {
  log('=== LEARNING MODE ===');
  log('Opening browser for you to demonstrate the full workflow...');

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

    log('');
    log('========================================');
    log('Browser is ready!');
    log('========================================');
    log('');
    log('Please do the FULL END-TO-END process:');
    log('1. Click "New project"');
    log('2. Enter a prompt');
    log('3. Click Generate (arrow button)');
    log('4. Wait for video to complete');
    log('5. Click Download button');
    log('6. Select "Original size (720p)"');
    log('7. Click "Flow" to return to dashboard');
    log('');
    log('When done, press Ctrl+C to close.');
    log('');

    // Wait forever
    await new Promise(() => {});

  } catch (error) {
    log(`ERROR: ${error.message}`);
  }
}

main();
