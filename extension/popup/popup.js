// DOM Elements
const setupView = document.getElementById('setupView');
const mainView = document.getElementById('mainView');
const serverUrlInput = document.getElementById('serverUrl');
const apiTokenInput = document.getElementById('apiToken');
const connectBtn = document.getElementById('connectBtn');
const serverDisplay = document.getElementById('serverDisplay');
const statusDot = document.getElementById('statusDot');
const groupSelect = document.getElementById('groupSelect');
const saveCurrentBtn = document.getElementById('saveCurrentBtn');
const saveAllBtn = document.getElementById('saveAllBtn');
const messageDiv = document.getElementById('message');
const openWebAppLink = document.getElementById('openWebApp');
const disconnectBtn = document.getElementById('disconnectBtn');

// State
let config = {
  serverUrl: '',
  apiToken: '',
};

// Initialize
async function init() {
  const stored = await chrome.storage.local.get(['serverUrl', 'apiToken']);
  if (stored.serverUrl && stored.apiToken) {
    config.serverUrl = stored.serverUrl;
    config.apiToken = stored.apiToken;
    showMainView();
    loadGroups();
  } else {
    showSetupView();
  }
}

function showSetupView() {
  setupView.classList.add('active');
  mainView.classList.remove('active');
  document.querySelector('.footer').style.display = 'none';
}

function showMainView() {
  setupView.classList.remove('active');
  mainView.classList.add('active');
  document.querySelector('.footer').style.display = 'flex';
  serverDisplay.textContent = new URL(config.serverUrl).hostname;
  openWebAppLink.href = config.serverUrl;
}

function showMessage(text, type = 'success') {
  messageDiv.textContent = text;
  messageDiv.className = `message ${type}`;
  messageDiv.style.display = 'block';
  setTimeout(() => {
    messageDiv.style.display = 'none';
  }, 3000);
}

async function apiRequest(endpoint, options = {}) {
  const response = await fetch(`${config.serverUrl}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${config.apiToken}`,
      ...options.headers,
    },
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(error || `HTTP ${response.status}`);
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}

async function loadGroups() {
  try {
    const groups = await apiRequest('/api/groups/flat');
    groupSelect.innerHTML = '<option value="">Ungrouped</option>';
    groups.forEach(group => {
      const option = document.createElement('option');
      option.value = group.id;
      option.textContent = group.name;
      groupSelect.appendChild(option);
    });
    statusDot.classList.remove('disconnected');
  } catch (error) {
    console.error('Failed to load groups:', error);
    statusDot.classList.add('disconnected');
    showMessage('Failed to connect to server', 'error');
  }
}

// Event Handlers
connectBtn.addEventListener('click', async () => {
  const serverUrl = serverUrlInput.value.trim().replace(/\/$/, '');
  const apiToken = apiTokenInput.value.trim();

  if (!serverUrl || !apiToken) {
    showMessage('Please fill in all fields', 'error');
    return;
  }

  connectBtn.disabled = true;
  connectBtn.innerHTML = '<span class="loading"></span> Connecting...';

  try {
    // Test the connection
    const response = await fetch(`${serverUrl}/auth/me`, {
      headers: {
        'Authorization': `Bearer ${apiToken}`,
      },
    });

    if (!response.ok) {
      throw new Error('Invalid token or server URL');
    }

    // Save config
    config.serverUrl = serverUrl;
    config.apiToken = apiToken;
    await chrome.storage.local.set({ serverUrl, apiToken });

    showMainView();
    loadGroups();
  } catch (error) {
    showMessage(error.message, 'error');
  } finally {
    connectBtn.disabled = false;
    connectBtn.textContent = 'Connect';
  }
});

saveCurrentBtn.addEventListener('click', async () => {
  saveCurrentBtn.disabled = true;
  saveCurrentBtn.innerHTML = '<span class="loading"></span> Saving...';

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab.url || tab.url.startsWith('chrome://') || tab.url.startsWith('about:')) {
      throw new Error('Cannot save this type of tab');
    }

    await apiRequest('/api/bookmarks', {
      method: 'POST',
      body: JSON.stringify({
        url: tab.url,
        title: tab.title || 'Untitled',
        favicon: tab.favIconUrl || null,
        group_id: groupSelect.value || null,
        is_tab: true,
      }),
    });

    showMessage('Tab saved successfully!');
  } catch (error) {
    showMessage(error.message, 'error');
  } finally {
    saveCurrentBtn.disabled = false;
    saveCurrentBtn.innerHTML = `
      <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"/>
      </svg>
      Save Current Tab
    `;
  }
});

saveAllBtn.addEventListener('click', async () => {
  saveAllBtn.disabled = true;
  saveAllBtn.innerHTML = '<span class="loading"></span> Saving...';

  try {
    const tabs = await chrome.tabs.query({ currentWindow: true });
    const validTabs = tabs.filter(tab =>
      tab.url &&
      !tab.url.startsWith('chrome://') &&
      !tab.url.startsWith('about:') &&
      !tab.url.startsWith('chrome-extension://')
    );

    if (validTabs.length === 0) {
      throw new Error('No valid tabs to save');
    }

    await apiRequest('/api/sync', {
      method: 'POST',
      body: JSON.stringify({
        tabs: validTabs.map(tab => ({
          url: tab.url,
          title: tab.title || 'Untitled',
          favicon: tab.favIconUrl || null,
        })),
        group_id: groupSelect.value || null,
      }),
    });

    showMessage(`${validTabs.length} tabs saved!`);
  } catch (error) {
    showMessage(error.message, 'error');
  } finally {
    saveAllBtn.disabled = false;
    saveAllBtn.innerHTML = `
      <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"/>
      </svg>
      Save All Tabs in Window
    `;
  }
});

openWebAppLink.addEventListener('click', (e) => {
  e.preventDefault();
  chrome.tabs.create({ url: config.serverUrl });
});

disconnectBtn.addEventListener('click', async () => {
  await chrome.storage.local.remove(['serverUrl', 'apiToken']);
  config = { serverUrl: '', apiToken: '' };
  serverUrlInput.value = 'http://localhost:3000';
  apiTokenInput.value = '';
  showSetupView();
});

// Initialize on load
init();
