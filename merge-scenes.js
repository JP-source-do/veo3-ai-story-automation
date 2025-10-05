#!/usr/bin/env node
/**
 * Merge generated scene videos using the Video Merge Tool
 */

// Load .env from parent directory
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const path = require('path');
const fs = require('fs');
const { mergeVideos } = require('../services/merge');

async function main() {
  const videosDir = path.join(__dirname, 'videos');

  // Get all mp4 files in the videos directory, sorted by creation time (oldest first)
  const files = fs.readdirSync(videosDir)
    .filter(f => f.endsWith('.mp4'))
    .map(f => {
      const fullPath = path.join(videosDir, f);
      const stat = fs.statSync(fullPath);
      return { path: fullPath, birthtime: stat.birthtimeMs };
    })
    .sort((a, b) => a.birthtime - b.birthtime) // Oldest first
    .map(f => f.path);

  if (files.length === 0) {
    console.error('No video files found in videos directory');
    process.exit(1);
  }

  console.log(`Found ${files.length} video file(s) to merge:`);
  files.forEach((f, i) => console.log(`  ${i + 1}. ${path.basename(f)}`));

  try {
    console.log('\nStarting merge...');

    const result = await mergeVideos(
      files,
      'samurai_story', // output name
      true, // can use stream copy
      [] // video metadata (empty for auto-detect)
    );

    console.log('\n✅ Merge completed successfully!');
    console.log(`Output: ${result.outputPath}`);
    console.log(`Duration: ${result.duration}`);
    console.log(`File size: ${result.fileSize}`);
    console.log(`Processing time: ${result.processingTime}`);
    console.log(`Method: ${result.mergeMethod}`);

  } catch (error) {
    console.error('\n❌ Merge failed:', error.message);
    process.exit(1);
  }
}

main();
