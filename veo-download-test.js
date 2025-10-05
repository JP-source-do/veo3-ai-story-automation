#!/usr/bin/env node
/**
 * Test downloading an existing video from Flow dashboard
 * No generation - just tests the hover and download functionality
 */

require('dotenv').config({ path: require('path').join(__dirname, '..', 'automation', '.env') });

const puppeteer = require(require('path').join(__dirname, '..', 'automation', 'node_modules', 'puppeteer'));
const fs = require('fs');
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
  const outputPath = path.join(__dirname, 'videos', 'test_download.mp4');

  log('=== DOWNLOAD TEST MODE ===');
  log('Testing download of existing video from dashboard');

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
    log('✓ On Flow dashboard');

    // Click on first video project to open it
    log('Looking for video project to open...');
    await wait(3000);

    // Try to find and click a project
    const projectClicked = await page.evaluate(() => {
      // Look for project cards or thumbnails
      const projects = document.querySelectorAll('a[href*="/project/"], button[aria-label*="project"]');
      if (projects.length > 0) {
        projects[0].click();
        return true;
      }
      return false;
    });

    if (!projectClicked) {
      throw new Error('No video projects found on dashboard');
    }

    log('✓ Clicked on video project, waiting for it to load...');
    await wait(5000);

    // Now look for video element in the opened project
    const video = await page.$('video');
    if (!video) {
      throw new Error('No video found in project');
    }

    log('✓ Video loaded in project');

    // Set up download
    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const client = await page.target().createCDPSession();
    await client.send('Page.setDownloadBehavior', {
      behavior: 'allow',
      downloadPath: path.resolve(outputDir)
    });

    // Hover over video to reveal download button
    log('Hovering over video...');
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

    log('Waiting for download to complete...');
    await wait(5000);

    // Check for downloaded file
    let downloadComplete = false;
    const downloadStartTime = Date.now();

    while (Date.now() - downloadStartTime < 120000) {
      if (fs.existsSync(outputDir)) {
        const files = fs.readdirSync(outputDir);
        const mp4Files = files.filter(f => f.endsWith('.mp4') && !f.endsWith('.crdownload'));

        if (mp4Files.length > 0) {
          const downloadedFile = path.join(outputDir, mp4Files[mp4Files.length - 1]);
          if (downloadedFile !== outputPath) {
            fs.renameSync(downloadedFile, outputPath);
          }
          log(`✓ Video downloaded to: ${outputPath}`);
          downloadComplete = true;
          break;
        }
      }

      await wait(2000);
    }

    if (!downloadComplete) {
      log('WARNING: Download timeout - check if file is still downloading');
    }

    await browser.close();
    log('✓ Test complete!');

  } catch (error) {
    log(`ERROR: ${error.message}`);
    await page.screenshot({ path: path.join(__dirname, 'download-test-error.png'), fullPage: true });
    await browser.close();
    process.exit(1);
  }
}

main();
