#!/usr/bin/env node
/**
 * Full Veo 3 Video Generator - Complete workflow
 * Generates video, waits for completion, and downloads it
 *
 * Usage:
 *   node veo-full.js --prompt="your prompt" --scene=1 --output="./video.mp4"
 */

require('dotenv').config({ path: require('path').join(__dirname, '..', 'automation', '.env') });

const puppeteer = require(require('path').join(__dirname, '..', 'automation', 'node_modules', 'puppeteer'));
const fs = require('fs');
const path = require('path');

const CONFIG = {
  FLOW_URL: 'https://labs.google/fx/tools/flow',
  USER_DATA_DIR: path.join(__dirname, '..', 'automation', 'flow-browser-profile'),
  HEADLESS: process.env.HEADLESS === 'true',
  TIMEOUT: 600000, // 10 minutes for generation
  POLL_INTERVAL: 10000, // 10 seconds
};

function log(message) {
  console.log(`[${new Date().toISOString()}] ${message}`);
}

async function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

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
    console.error('Usage: node veo-full.js --prompt="your prompt" --output="./video.mp4" --scene=1');
    process.exit(1);
  }

  if (!outputPath) {
    outputPath = path.join(__dirname, 'videos', `scene_${sceneNumber}.mp4`);
  }

  log('=== FULL WORKFLOW MODE ===');
  log(`Prompt: ${prompt.substring(0, 100)}...`);
  log(`Output: ${outputPath}`);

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
    // Clear existing text first
    await page.keyboard.down('Control');
    await page.keyboard.press('A');
    await page.keyboard.up('Control');
    await page.keyboard.press('Backspace');
    await wait(500);
    // Use clipboard paste for long text
    await page.evaluate(async (text) => {
      await navigator.clipboard.writeText(text);
    }, prompt);
    await wait(300);
    // Paste using Ctrl+V
    await page.keyboard.down('Control');
    await page.keyboard.press('V');
    await page.keyboard.up('Control');
    await wait(1000);
    log('✓ Prompt entered');

    // Click Generate button (arrow icon)
    log('Clicking Generate button...');
    await wait(2000);

    const generateSelectors = [
      'button.eEpoHF > i',
      'text/arrow_forward'
    ];

    let clicked = false;
    for (const selector of generateSelectors) {
      try {
        await page.waitForSelector(selector, { timeout: 5000 });
        await page.click(selector);
        log('✓ Generation started');
        clicked = true;
        break;
      } catch {
        continue;
      }
    }

    if (!clicked) {
      throw new Error('Generate button not found');
    }

    // Wait for video completion - look for video element to appear
    log('Waiting for video generation (this may take several minutes)...');
    const startTime = Date.now();
    let videoComplete = false;

    while (Date.now() - startTime < CONFIG.TIMEOUT) {
      try {
        const videoExists = await page.evaluate(() => {
          const video = document.querySelector('video');
          return !!video;
        });

        if (videoExists) {
          log('✓ Video generation complete! Video element detected.');
          videoComplete = true;
          break;
        }
      } catch {}

      await wait(CONFIG.POLL_INTERVAL);
    }

    if (!videoComplete) {
      throw new Error('Video generation timed out');
    }

    // Wait a bit more to ensure UI is stable
    await wait(5000);

    // Download video (720p, no upscaling)
    log('Starting download process...');

    // Ensure output directory exists
    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    // Set up download behavior
    const client = await page.target().createCDPSession();
    await client.send('Page.setDownloadBehavior', {
      behavior: 'allow',
      downloadPath: path.resolve(outputDir)
    });

    // Hover over video to reveal download button (down arrow icon)
    log('Hovering over video to reveal download button...');
    const video = await page.$('video');
    if (!video) {
      throw new Error('Video element not found');
    }

    await video.hover();
    log('✓ Hovered over video');
    await wait(2000);

    // Click the down arrow icon (next to heart icon)
    log('Looking for down arrow download icon (next to heart)...');

    // Try to find the down arrow icon specifically
    let downloadClicked = false;

    // First try: look for all buttons/icons that are visible after hover
    downloadClicked = await page.evaluate(() => {
      // Look for all material icons or buttons
      const elements = Array.from(document.querySelectorAll('button, i, span, [role="button"]'));

      // Filter for elements that might be the download icon
      for (const el of elements) {
        const text = el.textContent?.trim() || '';
        const ariaLabel = el.getAttribute('aria-label') || '';

        // Look for download-related text
        if (text === 'download' ||
            text === 'arrow_downward' ||
            text === 'file_download' ||
            ariaLabel.toLowerCase().includes('download')) {

          // Make sure it's visible
          const rect = el.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            el.click();
            return true;
          }
        }
      }
      return false;
    });

    if (downloadClicked) {
      log('✓ Clicked down arrow icon');
      await wait(2000);
    }

    // If not found, try clicking all visible icons near the video
    if (!downloadClicked) {
      log('Trying to find icon buttons near video...');
      downloadClicked = await page.evaluate(() => {
        const buttons = Array.from(document.querySelectorAll('button'));
        // Get buttons that are likely action buttons on the video
        const visibleButtons = buttons.filter(b => {
          const rect = b.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0 && rect.width < 100 && rect.height < 100;
        });

        // Try clicking the 2nd or 3rd button (after heart icon)
        if (visibleButtons.length > 1) {
          visibleButtons[1].click(); // Try second button
          return true;
        }
        return false;
      });

      if (downloadClicked) {
        log('✓ Clicked icon button (position-based)');
        await wait(2000);
      }
    }

    if (!downloadClicked) {
      throw new Error('Download icon not found after hovering');
    }

    // Click 720p option
    log('Looking for 720p option...');
    const option720pSelectors = [
      'aria/capture Original size (720p)',
      'text/Original',
      'text/720',
    ];

    let clicked720p = false;
    for (const selector of option720pSelectors) {
      try {
        await page.waitForSelector(selector, { timeout: 3000 });
        await page.click(selector);
        log(`✓ Clicked 720p option`);
        clicked720p = true;
        break;
      } catch {}
    }

    if (!clicked720p) {
      log('WARNING: Could not find 720p option, download may have started anyway');
    }

    log('Download initiated...');

    // Get existing files before download
    const existingFiles = fs.existsSync(outputDir)
      ? fs.readdirSync(outputDir).filter(f => f.endsWith('.mp4'))
      : [];

    await wait(5000);

    // Wait for file to download
    let downloadComplete = false;
    const downloadStartTime = Date.now();

    while (Date.now() - downloadStartTime < 120000) { // 2 minutes max
      if (fs.existsSync(outputDir)) {
        const currentFiles = fs.readdirSync(outputDir);
        const mp4Files = currentFiles.filter(f => f.endsWith('.mp4') && !f.endsWith('.crdownload'));

        // Find new files that weren't there before
        const newFiles = mp4Files.filter(f => !existingFiles.includes(f));

        if (newFiles.length > 0) {
          const downloadedFile = path.join(outputDir, newFiles[0]);
          if (downloadedFile !== outputPath) {
            fs.renameSync(downloadedFile, outputPath);
            log(`✓ Renamed ${newFiles[0]} to ${path.basename(outputPath)}`);
          }
          log(`✓ Video saved to: ${outputPath}`);
          downloadComplete = true;
          break;
        }
      }

      await wait(2000);
    }

    if (!downloadComplete) {
      throw new Error('Download timed out');
    }

    // Return to dashboard
    log('Returning to Flow dashboard...');
    const flowBtnSelectors = [
      'aria/Flow',
      'ol a'
    ];

    for (const selector of flowBtnSelectors) {
      try {
        await page.waitForSelector(selector, { timeout: 5000 });
        await page.click(selector);
        log('✓ Returned to dashboard');
        break;
      } catch {
        continue;
      }
    }

    await wait(2000);

    await browser.close();

    console.log(JSON.stringify({
      success: true,
      scene: sceneNumber,
      path: outputPath
    }));
    process.exit(0);

  } catch (error) {
    log(`ERROR: ${error.message}`);
    await page.screenshot({ path: path.join(__dirname, `error_scene${sceneNumber}.png`), fullPage: true });
    await browser.close();

    console.error(JSON.stringify({
      success: false,
      scene: sceneNumber,
      error: error.message
    }));
    process.exit(1);
  }
}

main();
