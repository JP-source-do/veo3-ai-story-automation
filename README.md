# veo3-ai-story-automation

Complete automation for generating AI-powered story-driven vlog videos using Google VEO 3, n8n, and Puppeteer.

## Overview

This workflow automatically:
1. Generates 8-scene story prompts using AI (Groq LLaMA 3.3)
2. Creates videos for each scene using Google VEO 3 via Puppeteer
3. Merges all scenes into a final YouTube-ready video
4. Runs entirely automated via n8n scheduler

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    n8n Workflow (Render)                     │
├─────────────────────────────────────────────────────────────┤
│  1. Schedule Trigger (9 AM daily)                           │
│  2. AI Agent (Groq) → Generates 8 scene prompts             │
│  3. Unbundle → Extracts scenes                              │
│  4. Loop Over Items → Processes each scene                  │
│     ├─ HTTP Request (generate-video) ──┐                    │
│     └─ Loops back ─────────────────────┘                    │
│  5. Merge Videos (when loop completes)                      │
└─────────────────────────────────────────────────────────────┘
                         │ (via ngrok)
                         ↓
┌─────────────────────────────────────────────────────────────┐
│            Webhook Server (Local Windows)                    │
├─────────────────────────────────────────────────────────────┤
│  • POST /health                                             │
│  • POST /generate-video → veo-full.js                       │
│  • POST /merge-videos → merge-scenes.js                     │
└─────────────────────────────────────────────────────────────┘
                         │
                         ↓
┌─────────────────────────────────────────────────────────────┐
│              Local Automation Scripts                        │
├─────────────────────────────────────────────────────────────┤
│  • veo-full.js → Puppeteer automation for VEO 3            │
│  • merge-scenes.js → FFmpeg video merge                     │
└─────────────────────────────────────────────────────────────┘
```

## File Structure

```
VEO3 Video Merge Tool/
├── Alternative-Automation/
│   ├── n8n-workflow.json      # Complete n8n workflow (import this)
│   ├── webhook-server.js       # Express server for n8n webhooks
│   ├── veo-full.js             # Puppeteer script for VEO 3
│   ├── merge-scenes.js         # FFmpeg merge script
│   ├── videos/                 # Generated scene videos
│   ├── output/                 # Final merged videos
│   └── README.md               # This file
├── automation/
│   ├── flow-browser-profile/   # Chrome user data for VEO 3
│   └── .env                    # Puppeteer environment config
├── services/
│   └── merge.js                # Video merge service (FFmpeg)
└── .env                        # FFmpeg and server config
```

## Prerequisites

### Software Requirements
- Node.js 16+
- FFmpeg (installed at `C:/ffmpeg/bin/ffmpeg.exe`)
- Chrome/Chromium browser
- ngrok account with authtoken

### Environment Setup

**1. Main .env file** (`VEO3 Video Merge Tool/.env`)
```env
# FFmpeg Configuration
FFMPEG_PATH=C:/ffmpeg/bin/ffmpeg.exe
FFPROBE_PATH=C:/ffmpeg/bin/ffprobe.exe

# Paths
OUTPUT_DIR=./output
TEMP_DIR=./temp

# FFmpeg Settings
FFMPEG_THREADS=8
FFMPEG_PRESET=fast
FFMPEG_USE_STREAM_COPY=true
FFMPEG_TIMEOUT_SECONDS=300

# File Management
AUTO_CLEANUP_TEMP=true
```

**2. Puppeteer .env file** (`VEO3 Video Merge Tool/automation/.env`)
```env
HEADLESS=false
BROWSER_EXECUTABLE_PATH=
```

### n8n Setup (Render)

**Importing the Workflow:**
1. Log into your n8n instance on Render
2. Click **Workflows** → **Import from File**
3. Upload `n8n-workflow.json`
4. Configure credentials:
   - Add Groq API credentials (get from https://console.groq.com)
   - Set credential name as "Groq account" (or update in workflow)
5. Update HTTP Request node URLs with your ngrok URL
6. Activate the workflow

### Local Setup
1. Install dependencies:
```bash
cd "C:\Users\Paul\VEO3 Video Merge Tool\Alternative-Automation"
npm install express dotenv
```

2. Configure ngrok:
```bash
ngrok config add-authtoken YOUR_AUTHTOKEN
```

3. Ensure Chrome profile exists:
```
VEO3 Video Merge Tool/automation/flow-browser-profile/
```

## Running the System

### 1. Start ngrok tunnel
```bash
ngrok http 3001 --log stdout
```
**Note the HTTPS URL** (e.g., `https://xxx-xxx-xxx.ngrok-free.dev`)

### 2. Start webhook server
```bash
cd "C:\Users\Paul\VEO3 Video Merge Tool\Alternative-Automation"
node webhook-server.js
```

Expected output:
```
=== Webhook Server Started ===
Listening on: http://localhost:3001
Health check: http://localhost:3001/health
Generate endpoint: POST http://localhost:3001/generate-video
Merge endpoint: POST http://localhost:3001/merge-videos
```

### 3. Update n8n workflow
In your n8n HTTP Request nodes, use the ngrok URL:
- Generate: `https://YOUR-NGROK-URL.ngrok-free.dev/generate-video`
- Merge: `https://YOUR-NGROK-URL.ngrok-free.dev/merge-videos`

### 4. Run workflow
- Manual: Click "Execute Workflow" in n8n
- Automatic: Scheduled daily at 9 AM

## Workflow Nodes Configuration

### 1. Schedule Trigger
- **Type**: Schedule Trigger
- **Interval**: Daily at 9 AM

### 2. AI Agent
- **Model**: Groq LLaMA 3.3 70B Versatile
- **Output Parser**: Structured JSON
- **System Message**: Custom samurai story writer prompt
- **Output**: 8 scene prompts in JSON format

### 3. Structured Output Parser
- **Schema Type**: Manual
- **Input Schema**: JSON schema for title, description, and 8 scenes

### 4. Unbundle (Code Node)
```javascript
const item = items[0];
const scenes = item.json.output?.scenes;

if (!scenes) {
  throw new Error("Scenes not found in input data.");
}

// For testing: Use .slice(0, 2) for 2 scenes
// For production: Remove .slice() for all 8 scenes
return Object.entries(scenes).slice(0, 2).map(([key, value], index) => {
  return {
    json: {
      prompt: value,
      sceneNumber: index + 1
    }
  };
});
```

### 5. Loop Over Items
- **Type**: Split In Batches
- **Batch Size**: 1
- **Options**: Default

### 6. HTTP Request (Generate Video)
- **Method**: POST
- **URL**: `https://YOUR-NGROK-URL.ngrok-free.dev/generate-video`
- **Authentication**: None
- **Body**: JSON
```json
{
  "prompt": "{{ $json.prompt }}",
  "sceneNumber": {{ $json.sceneNumber }}
}
```
- **Connection**: Connects back to Loop Over Items input

### 7. HTTP Request (Merge Videos)
- **Method**: POST
- **URL**: `https://YOUR-NGROK-URL.ngrok-free.dev/merge-videos`
- **Authentication**: None
- **Body**: JSON (empty `{}`)
- **Connection**: Connected to Loop Over Items "done" output

## How It Works

### Scene Generation Process

1. **n8n triggers** → AI generates 8 scene prompts
2. **Unbundle extracts** → Creates individual scene objects
3. **Loop processes each scene:**
   - Sends HTTP POST to `/generate-video` with prompt and scene number
   - Webhook server spawns `veo-full.js` process
   - Puppeteer automation:
     - Opens Google VEO 3 in Chrome
     - Creates new project
     - Enters scene prompt
     - Clicks generate
     - Waits for video completion (~2 minutes)
     - Hovers over video to reveal download button
     - Clicks download icon
     - Selects 720p quality
     - Downloads video to `./videos/scene_X.mp4`
     - Returns to dashboard
   - Loop continues to next scene
4. **When all scenes complete** → Triggers merge endpoint
5. **Merge process:**
   - Webhook server spawns `merge-scenes.js`
   - FFmpeg combines all videos in `./videos/` folder
   - Uses stream copy (fast, no re-encoding)
   - Outputs to `./output/samurai_story.mp4`

### Video Generation Details

**veo-full.js** handles:
- Chrome automation with persistent user profile
- Login detection and handling
- Prompt entry with proper keyboard simulation
- Generation button click (arrow icon)
- Video completion detection via `<video>` element
- Download UI interaction (hover + click download icon)
- Quality selection (720p)
- File management and renaming

**Typical timing:**
- Generation: ~2 minutes per scene
- Download: ~5-10 seconds
- **Total for 8 scenes: ~16-20 minutes**

### Video Merge Details

**merge-scenes.js** uses:
- FFmpeg stream copy (no re-encoding)
- Automatic file discovery in `./videos/` folder
- Alphabetical sorting for correct scene order
- Silent audio track addition (if needed)
- Fast processing (~1-2 seconds for 8 scenes)

**Output specs:**
- Format: MP4 (H.264 + AAC)
- Resolution: 1280x720 (720p)
- Naming: `samurai_story.mp4`

## API Endpoints

### POST /health
Health check endpoint.

**Response:**
```json
{
  "status": "ok",
  "message": "Webhook server running"
}
```

### POST /generate-video
Generates a single scene video using VEO 3.

**Request:**
```json
{
  "prompt": "A ultrawide selfie video of a powerful samurai...",
  "sceneNumber": 1
}
```

**Response (Success):**
```json
{
  "success": true,
  "scene": 1,
  "path": "C:\\Users\\Paul\\VEO3 Video Merge Tool\\Alternative-Automation\\videos\\scene_1.mp4"
}
```

**Response (Error):**
```json
{
  "success": false,
  "scene": 1,
  "error": "Error message",
  "stderr": "Error details"
}
```

### POST /merge-videos
Merges all videos in the `./videos/` folder.

**Request:** Empty body `{}` or no body

**Response (Success):**
```json
{
  "success": true,
  "message": "Merge completed successfully",
  "output": "FFmpeg output logs..."
}
```

**Response (Error):**
```json
{
  "success": false,
  "error": "Error message",
  "stderr": "FFmpeg error details"
}
```

## Troubleshooting

### Webhook Server Issues

**Error: "spawn ffmpeg ENOENT"**
- **Cause**: FFmpeg not found
- **Fix**: Verify `FFMPEG_PATH` in `.env` file
- **Verify**: Run `C:\ffmpeg\bin\ffmpeg.exe -version`

**Error: "Cannot find module"**
- **Cause**: Missing dependencies
- **Fix**: Run `npm install` in Alternative-Automation folder

**Error: Port 3001 already in use**
- **Cause**: Webhook server already running
- **Fix**: Kill existing process or change `WEBHOOK_PORT` in `.env`

### Puppeteer Issues

**Error: "Not logged in"**
- **Cause**: VEO 3 session expired
- **Fix**: Run script in non-headless mode, login manually
- **Set**: `HEADLESS=false` in `automation/.env`

**Error: "Generate button not found"**
- **Cause**: VEO 3 UI changed
- **Fix**: Check selector in `veo-full.js` lines 113-116
- **Update**: Button selector if needed

**Error: "Download icon not found"**
- **Cause**: UI elements changed or hover failed
- **Fix**: Check hover interaction in `veo-full.js` lines 180-256
- **Debug**: Run with `HEADLESS=false` to see UI

**Error: "Video generation timed out"**
- **Cause**: Generation took > 10 minutes
- **Fix**: Increase `TIMEOUT` in `veo-full.js` line 20
- **Note**: VEO 3 usually takes 1.5-2.5 minutes

### n8n Workflow Issues

**Error: "Cannot POST /generate-video"**
- **Cause**: Wrong ngrok URL or server not running
- **Fix**: Verify ngrok URL matches n8n configuration
- **Test**: `curl https://YOUR-NGROK-URL.ngrok-free.dev/health`

**Loop only processes 1 scene**
- **Cause**: Wait node breaking loop (webhook-based wait)
- **Fix**: Use direct connection from HTTP Request → Loop Over Items
- **Note**: Loop handles sequential execution automatically

**Merge not triggered**
- **Cause**: Merge node not connected to "done" output
- **Fix**: Connect Merge HTTP Request to Loop Over Items output 0 (done)

### FFmpeg Issues

**Error: "Stream copy failed"**
- **Cause**: Video codec incompatibility
- **Fix**: FFmpeg will auto-fallback to re-encode
- **Note**: Re-encoding takes longer but ensures compatibility

**Error: "No video files found"**
- **Cause**: `./videos/` folder empty
- **Fix**: Verify scene generation completed successfully
- **Check**: `ls "C:\Users\Paul\VEO3 Video Merge Tool\Alternative-Automation\videos"`

## Scaling to All 8 Scenes

Currently configured for 2 scenes (testing). To enable all 8:

**Edit Unbundle node in n8n:**
```javascript
// Change this line:
return Object.entries(scenes).slice(0, 2).map(...

// To this:
return Object.entries(scenes).map(...
```

**Expected total time: ~16-20 minutes**
- 8 scenes × 2 min each = ~16 minutes generation
- Merge: ~1-2 seconds
- Total: ~16-20 minutes end-to-end

## File Naming Convention

Generated videos are auto-named by Google VEO 3:
```
A_ultrawide_selfie_YYYYMMDDHHMMSS_xxxxx.mp4
```

Merge script sorts alphabetically, ensuring correct scene order.

## Monitoring and Logs

### Webhook Server Logs
Watch real-time in terminal:
```
[2025-10-03T19:57:36.608Z] Received request for scene 1
[2025-10-03T19:57:36.958Z] === FULL WORKFLOW MODE ===
[2025-10-03T19:59:20.759Z] ✓ Video generation complete!
[2025-10-03T19:59:34.971Z] ✓ Video saved to: ./videos/scene_1.mp4
[2025-10-03T19:59:37.584Z] Scene 1 completed successfully
```

### Puppeteer Logs
Logged in webhook server output:
- Navigation steps
- Generation progress
- Download status
- Errors and screenshots (on failure)

### n8n Execution Logs
View in n8n UI:
- Each node execution time
- Input/output data
- Error messages

## Future Enhancements

### Planned Features
1. **Social Media Upload**
   - YouTube API integration
   - TikTok upload endpoint
   - Instagram Reels support

2. **Error Recovery**
   - Automatic retry on failure
   - Scene-specific error handling
   - Email notifications

3. **Video Quality Options**
   - 1080p support (when available)
   - Custom resolution settings
   - Bitrate configuration

4. **Advanced Merge**
   - Transition effects
   - Background music
   - Intro/outro cards

## Support

For issues or questions:
1. Check webhook server logs
2. Check n8n execution logs
3. Run Puppeteer in non-headless mode for debugging
4. Verify all prerequisites are installed

## Credits

- **VEO 3**: Google Labs AI Video Generator
- **n8n**: Workflow automation platform
- **Puppeteer**: Chrome automation library
- **FFmpeg**: Video processing engine
- **Groq**: LLaMA model inference

---

**Last Updated**: October 2025
**Version**: 1.0.0
