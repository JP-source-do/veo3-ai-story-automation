#!/usr/bin/env node
/**
 * Simple video generator for n8n workflow
 * Takes a prompt and scene number, generates video
 *
 * Usage:
 *   node generate-video.js "Your prompt here" 1
 */

const path = require('path');

// Use the existing FlowBot from the automation folder
const { FlowBot } = require('../automation/puppeteer/flow-bot');

async function generateSingleVideo(prompt, sceneNumber) {
  const outputDir = path.join(__dirname, 'videos');
  const fs = require('fs');

  // Create output directory if it doesn't exist
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const bot = new FlowBot();

  try {
    console.log(`[Scene ${sceneNumber}] Starting video generation...`);

    await bot.initialize();
    await bot.navigateToFlow();
    await bot.createNewProject();

    // Generate the video
    const result = await bot.generateVideo(
      prompt,
      sceneNumber,
      1, // total clips (just 1 for this call)
      `n8n_${Date.now()}`, // batch ID
      0 // row number (not used for n8n workflow)
    );

    if (result.success) {
      console.log(JSON.stringify({
        success: true,
        scene: sceneNumber,
        path: result.path
      }));
      process.exit(0);
    } else {
      console.error(JSON.stringify({
        success: false,
        scene: sceneNumber,
        error: result.error
      }));
      process.exit(1);
    }

  } catch (error) {
    console.error(JSON.stringify({
      success: false,
      scene: sceneNumber,
      error: error.message
    }));
    process.exit(1);

  } finally {
    await bot.cleanup();
  }
}

// Get arguments
const prompt = process.argv[2];
const sceneNumber = parseInt(process.argv[3]) || 1;

if (!prompt) {
  console.error('Usage: node generate-video.js "prompt text" sceneNumber');
  process.exit(1);
}

generateSingleVideo(prompt, sceneNumber);
