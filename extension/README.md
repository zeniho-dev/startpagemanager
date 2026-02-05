# TabOS Browser Extension

Browser extension for TabOS - quickly save tabs and bookmarks to your self-hosted TabOS server.

Compatible with Chrome, Firefox, Edge, and other Chromium-based browsers.

## Features

- Save current tab with one click
- Save all tabs in current window
- Choose target group/folder
- Right-click context menu integration
- API token authentication

## Installation

### Chrome / Edge / Chromium

1. **Generate extension icons** (required)
   ```bash
   cd extension/icons
   # Using ImageMagick
   for size in 16 32 48 128; do
     convert -background none -resize ${size}x${size} icon.svg icon${size}.png
   done

   # Or using Inkscape
   for size in 16 32 48 128; do
     inkscape -w $size -h $size icon.svg -o icon${size}.png
   done
   ```

2. **Load the extension**
   - Open `chrome://extensions` (or `edge://extensions`)
   - Enable **Developer mode** (toggle in top right)
   - Click **Load unpacked**
   - Select the `extension` folder

3. **Pin the extension** (optional)
   - Click the puzzle piece icon in toolbar
   - Click the pin icon next to TabOS

### Firefox

1. **Generate icons** (same as above)

2. **Load temporary extension**
   - Open `about:debugging#/runtime/this-firefox`
   - Click **Load Temporary Add-on**
   - Select `extension/manifest.json`

   Note: Temporary extensions are removed when Firefox closes. For permanent installation, the extension needs to be signed by Mozilla.

### Firefox (Permanent Installation)

For permanent Firefox installation, you need to:

1. Create a Firefox Add-ons developer account
2. Submit the extension for signing
3. Or use Firefox Developer Edition with `xpinstall.signatures.required` set to `false`

## Configuration

### First-Time Setup

1. Click the TabOS extension icon
2. Enter your **Server URL** (e.g., `http://localhost:3000` or `https://tabos.example.com`)
3. Enter your **API Token**
4. Click **Connect**

### Getting an API Token

1. Open your TabOS web app
2. Go to **Settings** (gear icon in sidebar)
3. Under **API Tokens**, enter a name (e.g., "Chrome Extension")
4. Click **Generate**
5. Copy the token immediately (it won't be shown again)
6. Paste it into the extension setup

## Usage

### Save Current Tab

1. Click the TabOS extension icon
2. Select a group from the dropdown (optional)
3. Click **Save Current Tab**

### Save All Tabs

1. Click the TabOS extension icon
2. Select a group from the dropdown (optional)
3. Click **Save All Tabs in Window**

This saves all tabs except:
- `chrome://` pages
- `about:` pages
- Extension pages

### Context Menu

Right-click on any page or link to access:

- **Save to TabOS** - Saves the current page or link

### Keyboard Shortcut (Optional)

You can set up a keyboard shortcut:

1. Go to `chrome://extensions/shortcuts`
2. Find TabOS
3. Set your preferred shortcut for "Save current tab"

## File Structure

```
extension/
├── manifest.json       # Extension manifest (MV3)
├── background.js       # Service worker for context menu
├── popup/
│   ├── popup.html      # Popup UI
│   └── popup.js        # Popup logic
└── icons/
    ├── icon.svg        # Source icon
    ├── icon16.png      # Toolbar icon
    ├── icon32.png      # 2x toolbar icon
    ├── icon48.png      # Extension management
    └── icon128.png     # Chrome Web Store
```

## Manifest V3

This extension uses Manifest V3 (MV3), the latest extension platform:

```json
{
  "manifest_version": 3,
  "permissions": ["tabs", "storage", "contextMenus"],
  "host_permissions": ["http://localhost:3000/*", "https://*/*"],
  "background": {
    "service_worker": "background.js"
  }
}
```

### Permissions Explained

| Permission | Purpose |
|------------|---------|
| `tabs` | Access tab URLs and titles |
| `storage` | Store server URL and API token |
| `contextMenus` | Add right-click menu items |
| `host_permissions` | Connect to your TabOS server |

## Development

### Modifying the Extension

1. Make changes to the source files
2. Go to `chrome://extensions`
3. Click the refresh icon on the TabOS extension
4. Test your changes

### Debugging

- **Popup**: Right-click the extension icon → Inspect popup
- **Background**: Click "Service worker" link on extension card
- **Console**: Check for errors in DevTools

### Testing API Connection

```javascript
// In popup DevTools console
const stored = await chrome.storage.local.get(['serverUrl', 'apiToken']);
console.log('Config:', stored);

// Test API call
fetch(`${stored.serverUrl}/auth/me`, {
  headers: { 'Authorization': `Bearer ${stored.apiToken}` }
}).then(r => r.json()).then(console.log);
```

## Customization

### Changing Server URL After Setup

1. Click extension icon
2. Click **Disconnect** at the bottom
3. Enter new server URL and token
4. Click **Connect**

### Adding Custom Host Permissions

If your server uses a custom domain, add it to `manifest.json`:

```json
"host_permissions": [
  "http://localhost:3000/*",
  "https://tabos.yourdomain.com/*"
]
```

Then reload the extension.

## Building for Distribution

### Chrome Web Store

1. Generate all icon sizes
2. Create a ZIP file:
   ```bash
   cd extension
   zip -r ../tabos-extension.zip . -x "*.git*" -x "*.md"
   ```
3. Upload to [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole)

### Firefox Add-ons

1. Modify `manifest.json` for Firefox compatibility (if needed)
2. Create ZIP file
3. Submit to [Firefox Add-on Developer Hub](https://addons.mozilla.org/developers/)

## Troubleshooting

### "Failed to connect to server"

- Verify the server URL is correct (include `http://` or `https://`)
- Check that the TabOS backend is running
- Ensure no trailing slash in server URL

### "Invalid token"

- Generate a new API token from TabOS settings
- Make sure you copied the entire token
- Tokens are one-time display - generate new if lost

### Extension not working after browser update

- Go to `chrome://extensions`
- Disable and re-enable the extension
- Or click the refresh icon

### Context menu not appearing

- Reload the extension
- Check `chrome://extensions` for errors
- Verify `contextMenus` permission is granted

### Tabs not saving

- Check browser console for errors (right-click icon → Inspect)
- Verify you're not on a restricted page (`chrome://`, `about:`)
- Ensure API token hasn't expired

## Security Notes

- API tokens are stored locally in browser storage
- Tokens are sent over HTTPS in production (recommended)
- Each token can be revoked individually from TabOS settings
- Tokens don't expire but can be deleted anytime

## License

MIT
