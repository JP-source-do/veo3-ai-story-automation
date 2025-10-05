#!/usr/bin/env node
/**
 * Standalone Veo 3 Video Generator (No Google Sheets)
 * For n8n Alternative-Automation workflow
 *
 * Usage:
 *   node veo-generator.js --prompt="your prompt" --scene=1 --output="./videos/scene_1.mp4"
 */

require('dotenv').config({ path: require('path').join(__dirname, '..', 'automation', '.env') });

const puppeteer = require(require('path').join(__dirname, '..', 'automation', 'node_modules', 'puppeteer'));
const fs = require('fs');
const path = require('path');

// Configuration
const CONFIG = {
  FLOW_URL: 'https://labs.google/fx/tools/flow',
  USER_DATA_DIR: path.join(__dirname, '..', 'automation', 'flow-browser-profile'),
  HEADLESS: process.env.HEADLESS === 'true',
  TIMEOUT: 300000, // 5 minutes
  POLL_INTERVAL: 10000, // 10 seconds
};

function log(message) {
  console.log(`[${new Date().toISOString()}] ${message}`);
}

function error(message) {
  console.error(`[${new Date().toISOString()}] ERROR: ${message}`);
}

async function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

class VeoGenerator {
  constructor() {
    this.browser = null;
    this.page = null;
  }

  async initialize() {
    log('Launching browser...');

    this.browser = await puppeteer.launch({
      headless: CONFIG.HEADLESS,
      userDataDir: CONFIG.USER_DATA_DIR,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-blink-features=AutomationControlled'
      ],
      defaultViewport: { width: 1366, height: 768 }
    });

    this.page = await this.browser.newPage();
    await this.page.setUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    );

    log('Browser initialized');
  }

  async navigateToFlow() {
    log('Navigating to Flow...');
    await this.page.goto(CONFIG.FLOW_URL, { waitUntil: 'networkidle2', timeout: 60000 });

    // Check if logged in
    try {
      await this.page.waitForXPath('//button[contains(., "New project")]', { timeout: 10000 });
      log('✓ Logged in');
      return true;
    } catch {
      log('Not logged in. Waiting for manual login...');
      log('Please login in the browser window, then the script will continue.');

      // Wait up to 5 minutes for manual login
      try {
        await this.page.waitForXPath('//button[contains(., "New project")]', { timeout: 300000 });
        log('✓ Login detected! Continuing...');
        return true;
      } catch {
        error('Login timeout - no login detected after 5 minutes');
        return false;
      }
    }
  }

  async createNewProject() {
    log('Creating new project...');

    // Use the recorded selector for "New project" button
    const selectors = [
      'aria/add_2 New project',
      'text/add_2New project',
      'div.sc-314021ff-1 > div > div > button'
    ];

    let clicked = false;
    for (const selector of selectors) {
      try {
        await this.page.waitForSelector(selector, { timeout: 5000 });
        await this.page.click(selector);
        log('Clicked New project button');
        clicked = true;
        break;
      } catch {
        continue;
      }
    }

    if (!clicked) {
      throw new Error('New project button not found');
    }

    // Wait for the prompt textarea using recorded ID
    await wait(2000);
    await this.page.waitForSelector('#PINHOLE_TEXT_AREA_ELEMENT_ID', { timeout: 30000 });
    log('✓ New project created');
  }

  async enterPrompt(prompt) {
    log('Entering prompt...');

    // Use the recorded textarea ID
    const textareaSelector = '#PINHOLE_TEXT_AREA_ELEMENT_ID';

    await this.page.click(textareaSelector);
    await wait(500);

    // Clear existing text
    await this.page.keyboard.down('Control');
    await this.page.keyboard.press('A');
    await this.page.keyboard.up('Control');
    await this.page.keyboard.press('Backspace');
    await wait(500);

    // Type the prompt
    await this.page.type(textareaSelector, prompt, { delay: 10 });

    log('✓ Prompt entered');
  }

  async startGeneration() {
    log('Starting generation...');

    await wait(1000);
    const [expandBtn] = await this.page.$x('//button[contains(., "Expand")]');
    if (expandBtn) {
      await expandBtn.click();
      log('✓ Generation started');
    } else {
      throw new Error('Expand button not found');
    }
  }

  async waitForVideoComplete() {
    const startTime = Date.now();
    log('Waiting for video generation...');

    while (Date.now() - startTime < CONFIG.TIMEOUT) {
      // Check for "Add to scene" button
      const addButtons = await this.page.$x('//button[contains(., "Add to scene")]');
      if (addButtons && addButtons.length > 0) {
        log('✓ Video generation complete!');
        await wait(2000);
        return true;
      }

      // Log progress if available
      try {
        const progressText = await this.page.$eval('body', (el) => {
          const text = el.textContent || '';
          const match = text.match(/(\d+)%/);
          return match ? match[1] : null;
        });

        if (progressText) {
          log(`Progress: ${progressText}%`);
        }
      } catch {
        // No progress
      }

      await wait(CONFIG.POLL_INTERVAL);
    }

    throw new Error('Video generation timed out');
  }

  async downloadVideo(outputPath) {
    log('Starting download...');

    // Ensure output directory exists
    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    // Hover over video
    await wait(2000);
    const video = await this.page.$('video');
    if (video) {
      await video.hover();
      await wait(1500);
    }

    // Find download button
    const downloadXPaths = [
      '//button[contains(@aria-label, "Download")]',
      '//button[contains(@aria-label, "download")]',
    ];

    let downloadBtn = null;
    for (const xpath of downloadXPaths) {
      const [btn] = await this.page.$x(xpath);
      if (btn) {
        downloadBtn = btn;
        log(`Found download button with: ${xpath}`);
        break;
      }
    }

    if (!downloadBtn) {
      throw new Error('Download button not found');
    }

    // Click download
    await downloadBtn.click();
    log('Clicked download button, waiting for menu...');
    await wait(1500);

    // Try to find upscaled option, otherwise just download
    const downloadOptions = [
      '//*[contains(text(), "Upscaled") and contains(text(), "1080p")]',
      '//*[contains(text(), "1080p")]',
      '//button[contains(., "Download")]'
    ];

    let finalDownloadBtn = null;
    for (const xpath of downloadOptions) {
      try {
        await this.page.waitForXPath(xpath, { timeout: 3000 });
        const [btn] = await this.page.$x(xpath);
        if (btn) {
          finalDownloadBtn = btn;
          log(`Found download option: ${xpath}`);
          break;
        }
      } catch {
        continue;
      }
    }

    if (!finalDownloadBtn) {
      throw new Error('No download option found');
    }

    // Set up download handling
    const client = await this.page.target().createCDPSession();
    await client.send('Page.setDownloadBehavior', {
      behavior: 'allow',
      downloadPath: path.resolve(outputDir)
    });

    // Click final download
    await finalDownloadBtn.click();
    log('Download initiated...');

    // Wait for upscaling if needed
    const upscalingNeeded = await this.checkForUpscaling();
    if (upscalingNeeded) {
      await this.waitForUpscaling();
    }

    // Wait for file to download
    const filename = await this.waitForDownload(outputDir);
    if (filename) {
      const downloadedPath = path.join(outputDir, filename);
      if (fs.existsSync(downloadedPath) && downloadedPath !== outputPath) {
        fs.renameSync(downloadedPath, outputPath);
      }
      log(`✓ Video saved to: ${outputPath}`);
      return outputPath;
    } else {
      throw new Error('Download failed - file not found');
    }
  }

  async checkForUpscaling() {
    try {
      const upscalingText = await this.page.$x('//*[contains(text(), "Upscaling")]');
      return upscalingText.length > 0;
    } catch {
      return false;
    }
  }

  async waitForUpscaling() {
    const startTime = Date.now();
    log('Waiting for upscaling...');

    while (Date.now() - startTime < 180000) { // 3 minutes max
      try {
        const finishedText = await this.page.$x('//*[contains(text(), "Finished upscaling")]');
        if (finishedText.length > 0) {
          log('✓ Upscaling complete');
          await wait(1000);

          // Click final Download button after upscaling
          const [downloadBtn] = await this.page.$x('//button[contains(., "Download")]');
          if (downloadBtn) {
            await downloadBtn.click();
            log('Clicked final Download button');
          }

          return true;
        }
      } catch {
        // Continue
      }

      await wait(5000);
    }

    throw new Error('Upscaling timed out');
  }

  async waitForDownload(downloadDir, timeout = 120000) {
    const startTime = Date.now();

    while (Date.now() - startTime < timeout) {
      if (fs.existsSync(downloadDir)) {
        const files = fs.readdirSync(downloadDir);
        const mp4Files = files.filter(f => f.endsWith('.mp4') && !f.endsWith('.crdownload'));

        if (mp4Files.length > 0) {
          return mp4Files[mp4Files.length - 1];
        }
      }

      await wait(2000);
    }

    return null;
  }

  async cleanup() {
    if (this.browser) {
      await this.browser.close();
      log('Browser closed');
    }
  }
}

// Main function
async function main() {
  const args = process.argv.slice(2);

  let prompt = null;
  let outputPath = null;
  let sceneNumber = 1;

  for (const arg of args) {
    if (arg.startsWith('--prompt=')) {
      prompt = arg.substring(9);
    } else if (arg.startsWith('--output=')) {
      outputPath = arg.substring(9);
    } else if (arg.startsWith('--scene=')) {
      sceneNumber = parseInt(arg.substring(8));
    }
  }

  if (!prompt) {
    console.error('Usage: node veo-generator.js --prompt="your prompt" --output="./video.mp4" --scene=1');
    process.exit(1);
  }

  if (!outputPath) {
    outputPath = path.join(__dirname, 'videos', `scene_${sceneNumber}.mp4`);
  }

  const generator = new VeoGenerator();

  try {
    await generator.initialize();

    const isLoggedIn = await generator.navigateToFlow();
    if (!isLoggedIn) {
      process.exit(1);
    }

    await generator.createNewProject();
    await generator.enterPrompt(prompt);
    await generator.startGeneration();
    await generator.waitForVideoComplete();
    await generator.downloadVideo(outputPath);

    console.log(JSON.stringify({
      success: true,
      scene: sceneNumber,
      path: outputPath
    }));
    process.exit(0);

  } catch (err) {
    error(`Fatal error: ${err.message}`);
    console.error(JSON.stringify({
      success: false,
      scene: sceneNumber,
      error: err.message
    }));
    process.exit(1);

  } finally {
    await generator.cleanup();
  }
}

if (require.main === module) {
  main();
}

module.exports = { VeoGenerator };
