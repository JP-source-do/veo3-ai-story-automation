# Quick Setup Guide - veo3-ai-story-automation

This guide will help you get the veo3-ai-story-automation workflow running from scratch.

## Step-by-Step Setup

### 1. Install Prerequisites

**Node.js:**
- Download from https://nodejs.org (v16 or higher)
- Verify: `node --version`

**FFmpeg:**
- Download from https://ffmpeg.org/download.html
- Extract to `C:\ffmpeg\`
- Verify: `C:\ffmpeg\bin\ffmpeg.exe -version`

**ngrok:**
- Sign up at https://ngrok.com
- Download ngrok for Windows
- Install authtoken: `ngrok config add-authtoken YOUR_TOKEN`

**Chrome Browser:**
- Install Chrome or Chromium

---

### 2. Clone and Install

```bash
# Clone or download this repository
cd "C:\Users\YOUR_USERNAME\VEO3 Video Merge Tool\Alternative-Automation"

# Install Node dependencies
npm install express dotenv
```

---

### 3. Configure Environment

```bash
# Copy example env file
cp .env.example .env

# Edit .env if needed (default settings should work)
```

**Important paths to verify in `.env`:**
- `FFMPEG_PATH=C:/ffmpeg/bin/ffmpeg.exe`
- `FFPROBE_PATH=C:/ffmpeg/bin/ffprobe.exe`

---

### 4. Setup Google VEO 3 Access

1. Go to https://labs.google.com/veo
2. Sign in with your Google account
3. Request access if needed
4. Once you have access, run the automation once manually:
   ```bash
   HEADLESS=false node veo-full.js
   ```
5. This will open Chrome - login and save your session
6. Chrome profile will be saved to `../automation/flow-browser-profile/`

---

### 5. Setup n8n on Render

**Create n8n Instance:**
1. Go to https://render.com
2. Create new Web Service
3. Use n8n Docker image: `n8nio/n8n`
4. Set environment variables:
   - `N8N_HOST`: your-app.onrender.com
   - `WEBHOOK_URL`: https://your-app.onrender.com/
5. Deploy

**Import Workflow:**
1. Access your n8n instance
2. Click **Workflows** → **Import from File**
3. Upload `n8n-workflow.json`
4. Add Groq API credential:
   - Get API key from https://console.groq.com
   - Add as "Groq account" in n8n credentials

---

### 6. Start Local Services

**Terminal 1 - Start ngrok:**
```bash
ngrok http 3001
```
Copy the HTTPS URL (e.g., `https://abc-123-xyz.ngrok-free.dev`)

**Terminal 2 - Start webhook server:**
```bash
cd "C:\Users\YOUR_USERNAME\VEO3 Video Merge Tool\Alternative-Automation"
node webhook-server.js
```

---

### 7. Configure n8n Workflow

1. Open your imported workflow in n8n
2. Update both HTTP Request nodes with your ngrok URL:
   - **Create node**: `https://YOUR-NGROK-URL/generate-video`
   - **Merge node**: `https://YOUR-NGROK-URL/merge-videos`
3. Save the workflow
4. Test with "Execute Workflow" button

---

### 8. Test the System

**Quick test (2 scenes):**
The workflow is already configured to generate 2 scenes for testing.

1. Click "Execute Workflow" in n8n
2. Watch the webhook server terminal
3. Videos will appear in `./videos/` folder
4. Merged video in `./output/` folder

**Expected timeline:**
- Scene 1: ~2 minutes
- Scene 2: ~2 minutes
- Merge: ~1 second
- Total: ~4-5 minutes

---

### 9. Enable Full 8-Scene Production

Once testing works, enable all 8 scenes:

1. Open n8n workflow
2. Edit the "Unbundle" Code node
3. Find line: `return Object.entries(scenes).slice(0, 2).map(...`
4. Change to: `return Object.entries(scenes).map(...`
5. Save

Now the workflow will generate all 8 scenes (~16-20 minutes total).

---

## Troubleshooting

### ngrok tunnel not accessible
- Verify ngrok is running
- Test: `curl https://YOUR-NGROK-URL/health`
- Check firewall settings

### Webhook server won't start
- Port 3001 in use? Change `WEBHOOK_PORT` in .env
- Missing dependencies? Run `npm install`

### VEO 3 login required
- Run with `HEADLESS=false` in .env
- Login manually when browser opens
- Session will be saved

### FFmpeg not found
- Verify installation: `C:\ffmpeg\bin\ffmpeg.exe -version`
- Check path in `.env` file

### Videos not downloading
- Check Chrome profile is saved
- Run veo-full.js in non-headless mode to debug
- Verify VEO 3 UI hasn't changed

---

## Directory Structure After Setup

```
VEO3 Video Merge Tool/
├── Alternative-Automation/
│   ├── node_modules/          # Created after npm install
│   ├── videos/                # Generated scene videos
│   ├── output/                # Final merged videos
│   ├── temp/                  # Temporary files
│   ├── .env                   # Your config (created from .env.example)
│   └── ...
└── automation/
    └── flow-browser-profile/  # Chrome session (created after first run)
```

---

## Next Steps

- **Schedule automation**: Set n8n workflow to run daily at 9 AM
- **Monitor logs**: Check webhook server terminal for errors
- **Optimize**: Adjust character descriptions in workflow prompt
- **Scale**: Upload completed videos to YouTube using n8n YouTube nodes

---

## Support Resources

- **n8n Docs**: https://docs.n8n.io
- **Puppeteer Docs**: https://pptr.dev
- **FFmpeg Docs**: https://ffmpeg.org/documentation.html
- **ngrok Docs**: https://ngrok.com/docs

For issues specific to this workflow, check the main README.md troubleshooting section.
