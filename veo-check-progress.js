#!/usr/bin/env node
/**
 * Check what progress indicators are visible during generation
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

    log('Clicking New project...');
    await page.click('aria/add_2 New project');
    await wait(3000);

    log('Entering prompt...');
    await page.waitForSelector('#PINHOLE_TEXT_AREA_ELEMENT_ID');
    await page.click('#PINHOLE_TEXT_AREA_ELEMENT_ID');
    await wait(500);
    await page.type('#PINHOLE_TEXT_AREA_ELEMENT_ID', 'A samurai walking', { delay: 10 });

    log('Clicking Generate...');
    await wait(2000);
    await page.click('button.eEpoHF > i');
    log('✓ Generation started');

    log('\nChecking for progress indicators every 10 seconds...\n');

    // Check every 10 seconds for 3 minutes
    for (let i = 0; i < 18; i++) {
      await wait(10000);

      const info = await page.evaluate(() => {
        // Check for video element
        const video = document.querySelector('video');

        // Check for any text with %
        const bodyText = document.body.textContent || '';
        const percentMatch = bodyText.match(/(\d+)%/);

        return {
          hasVideo: !!video,
          videoReady: video ? video.readyState : 0,
          percentText: percentMatch ? percentMatch[0] : 'none',
        };
      });

      log(`[${i * 10}s] Video: ${info.hasVideo}, Ready: ${info.videoReady}, Progress: ${info.percentText}`);
    }

    log('\nDone checking. Press Ctrl+C to close.');
    await new Promise(() => {});

  } catch (error) {
    log(`ERROR: ${error.message}`);
  }
}

main();
