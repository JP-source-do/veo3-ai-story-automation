#!/usr/bin/env node
/**
 * Local webhook server for n8n to trigger Puppeteer scripts
 * Runs on Windows machine, receives requests from n8n on Render
 */

const express = require('express');
const { spawn } = require('child_process');
const path = require('path');

const app = express();
const PORT = process.env.WEBHOOK_PORT || 3001;

app.use(express.json());

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Webhook server running' });
});

// Merge videos endpoint
app.post('/merge-videos', async (req, res) => {
  console.log(`[${new Date().toISOString()}] Received merge request`);

  // Start the merge script
  const scriptPath = path.join(__dirname, 'merge-scenes.js');
  const nodeProcess = spawn('node', [scriptPath], {
    cwd: __dirname,
    shell: false,
    windowsHide: false
  });

  let stdout = '';
  let stderr = '';

  nodeProcess.stdout.on('data', (data) => {
    const output = data.toString();
    stdout += output;
    console.log(output);
  });

  nodeProcess.stderr.on('data', (data) => {
    const output = data.toString();
    stderr += output;
    console.error(output);
  });

  nodeProcess.on('close', (code) => {
    if (code === 0) {
      try {
        // Try to parse JSON output from merge-scenes.js
        const lines = stdout.trim().split('\n');
        const lastLine = lines[lines.length - 1];

        // Check if last line is JSON
        let result;
        try {
          result = JSON.parse(lastLine);
        } catch {
          // Not JSON, create success response
          result = {
            success: true,
            message: 'Merge completed successfully',
            output: stdout
          };
        }

        console.log(`[${new Date().toISOString()}] Merge completed successfully`);
        res.json(result);
      } catch (err) {
        console.log(`[${new Date().toISOString()}] Merge completed (non-JSON output)`);
        res.json({
          success: true,
          message: 'Merge completed',
          output: stdout
        });
      }
    } else {
      console.error(`[${new Date().toISOString()}] Merge failed with code ${code}`);
      res.status(500).json({
        success: false,
        error: `Process exited with code ${code}`,
        stderr: stderr
      });
    }
  });

  nodeProcess.on('error', (err) => {
    console.error(`[${new Date().toISOString()}] Failed to start merge process: ${err.message}`);
    res.status(500).json({
      success: false,
      error: err.message
    });
  });
});

// Generate video endpoint
app.post('/generate-video', async (req, res) => {
  const { prompt, sceneNumber } = req.body;

  if (!prompt || !sceneNumber) {
    return res.status(400).json({
      success: false,
      error: 'Missing prompt or sceneNumber'
    });
  }

  console.log(`[${new Date().toISOString()}] Received request for scene ${sceneNumber}`);

  // Start the Puppeteer script
  const scriptPath = path.join(__dirname, 'veo-full.js');
  const nodeProcess = spawn('node', [
    scriptPath,
    `--prompt=${prompt}`,
    `--scene=${sceneNumber}`
  ], {
    cwd: __dirname,
    shell: false,
    windowsHide: false
  });

  let stdout = '';
  let stderr = '';

  nodeProcess.stdout.on('data', (data) => {
    const output = data.toString();
    stdout += output;
    console.log(output);
  });

  nodeProcess.stderr.on('data', (data) => {
    const output = data.toString();
    stderr += output;
    console.error(output);
  });

  nodeProcess.on('close', (code) => {
    if (code === 0) {
      try {
        // Try to parse JSON output from veo-full.js
        const lines = stdout.trim().split('\n');
        const lastLine = lines[lines.length - 1];
        const result = JSON.parse(lastLine);

        console.log(`[${new Date().toISOString()}] Scene ${sceneNumber} completed successfully`);
        res.json(result);
      } catch (err) {
        console.log(`[${new Date().toISOString()}] Scene ${sceneNumber} completed (non-JSON output)`);
        res.json({
          success: true,
          scene: sceneNumber,
          output: stdout
        });
      }
    } else {
      console.error(`[${new Date().toISOString()}] Scene ${sceneNumber} failed with code ${code}`);
      res.status(500).json({
        success: false,
        scene: sceneNumber,
        error: `Process exited with code ${code}`,
        stderr: stderr
      });
    }
  });

  nodeProcess.on('error', (err) => {
    console.error(`[${new Date().toISOString()}] Failed to start process: ${err.message}`);
    res.status(500).json({
      success: false,
      error: err.message
    });
  });
});

app.listen(PORT, () => {
  console.log(`=== Webhook Server Started ===`);
  console.log(`Listening on: http://localhost:${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log(`Generate endpoint: POST http://localhost:${PORT}/generate-video`);
  console.log(`Merge endpoint: POST http://localhost:${PORT}/merge-videos`);
  console.log(`\nMake sure to expose this port using ngrok or similar for n8n to access it.`);
});
