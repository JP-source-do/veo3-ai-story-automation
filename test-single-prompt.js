#!/usr/bin/env node
/**
 * Simple test script to generate one video from one prompt
 * This helps you manually set the "Outputs per prompt" to 1
 */

require('dotenv').config({ path: require('path').join(__dirname, '..', 'automation', '.env') });

const puppeteer = require('puppeteer');
const path = require('path');

const CONFIG = {
  FLOW_URL: 'https://labs.google/fx/tools/flow',
  USER_DATA_DIR: path.join(__dirname, '..', 'automation', 'flow-browser-profile'),
  HEADLESS: false, // Always false for manual setup
};

async function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function main() {
  console.log('Starting browser...');

  const browser = await puppeteer.launch({
    headless: CONFIG.HEADLESS,
    userDataDir: CONFIG.USER_DATA_DIR,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
    defaultViewport: { width: 1366, height: 768 }
  });

  const page = await browser.newPage();

  console.log('Navigating to Flow...');
  await page.goto(CONFIG.FLOW_URL, { waitUntil: 'networkidle2' });

  console.log('');
  console.log('========================================');
  console.log('MANUAL SETUP INSTRUCTIONS');
  console.log('========================================');
  console.log('');
  console.log('1. If not logged in, please login now');
  console.log('2. Click "New project"');
  console.log('3. Find the settings button (Veo 3 - Fast)');
  console.log('4. Click it to open settings');
  console.log('5. Change "Outputs per prompt" from 2 to 1');
  console.log('6. Press ESC to close settings');
  console.log('');
  console.log('Press Enter when done...');
  console.log('');

  // Wait for user input
  const readline = require('readline');
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  await new Promise((resolve) => {
    rl.question('Press Enter to continue...', () => {
      rl.close();
      resolve();
    });
  });

  console.log('Great! The browser will remember this setting.');
  console.log('Closing browser...');

  await browser.close();
  console.log('Done! You can now run your automation scripts.');
}

main().catch(console.error);
