// Background service worker for TabOS extension

// Create context menu on install
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'saveToTabOS',
    title: 'Save to TabOS',
    contexts: ['page', 'link'],
  });
});

// Handle context menu clicks
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== 'saveToTabOS') return;

  const stored = await chrome.storage.local.get(['serverUrl', 'apiToken']);
  if (!stored.serverUrl || !stored.apiToken) {
    // Open popup to configure
    chrome.action.openPopup();
    return;
  }

  const url = info.linkUrl || info.pageUrl;
  const title = info.linkUrl ? info.selectionText || url : tab.title;

  try {
    const response = await fetch(`${stored.serverUrl}/api/bookmarks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${stored.apiToken}`,
      },
      body: JSON.stringify({
        url,
        title: title || 'Untitled',
        favicon: tab.favIconUrl || null,
        is_tab: false,
      }),
    });

    if (!response.ok) {
      throw new Error('Failed to save');
    }

    // Show notification
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icons/icon48.png',
      title: 'TabOS',
      message: 'Bookmark saved successfully!',
    });
  } catch (error) {
    console.error('Failed to save bookmark:', error);
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icons/icon48.png',
      title: 'TabOS',
      message: 'Failed to save bookmark. Check your connection.',
    });
  }
});

// Handle keyboard shortcut (optional - user can configure in chrome://extensions/shortcuts)
chrome.commands?.onCommand?.addListener(async (command) => {
  if (command === 'save-current-tab') {
    const stored = await chrome.storage.local.get(['serverUrl', 'apiToken']);
    if (!stored.serverUrl || !stored.apiToken) {
      chrome.action.openPopup();
      return;
    }

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab.url || tab.url.startsWith('chrome://')) return;

    try {
      await fetch(`${stored.serverUrl}/api/bookmarks`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${stored.apiToken}`,
        },
        body: JSON.stringify({
          url: tab.url,
          title: tab.title || 'Untitled',
          favicon: tab.favIconUrl || null,
          is_tab: true,
        }),
      });

      chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icons/icon48.png',
        title: 'TabOS',
        message: 'Tab saved!',
      });
    } catch (error) {
      console.error('Failed to save tab:', error);
    }
  }
});
