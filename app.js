(() => {
  const tabBtns = document.querySelectorAll('.tab-btn');
  const panels = document.querySelectorAll('.tab-panel');
  const tabLinks = document.querySelectorAll('[data-tab-link]');

  function activateTab(name, pushHash = true) {
    const targetPanel = document.getElementById(`tab-${name}`);
    if (!targetPanel) return;

    tabBtns.forEach((btn) => {
      const isMatch = btn.dataset.tab === name;
      btn.classList.toggle('active', isMatch);
      btn.setAttribute('aria-selected', String(isMatch));
    });

    panels.forEach((panel) => {
      const isMatch = panel.id === `tab-${name}`;
      panel.classList.toggle('active', isMatch);
      panel.hidden = !isMatch;
    });

    if (pushHash) {
      history.replaceState(null, '', `#${name}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => activateTab(btn.dataset.tab));
  });

  tabLinks.forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      activateTab(el.dataset.tabLink);
    });
  });

  const initialHash = window.location.hash.replace('#', '');
  if (initialHash) {
    activateTab(initialHash, false);
  }

  // Device search filter
  const searchInput = document.getElementById('device-search');
  const deviceCards = document.querySelectorAll('#device-list .device-card');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase();
      deviceCards.forEach((card) => {
        const hay = (card.dataset.search || '').toLowerCase();
        card.style.display = !q || hay.includes(q) ? '' : 'none';
      });
    });
  }

  // Copy command buttons
  document.querySelectorAll('.copy-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const target = document.getElementById(btn.dataset.copy);
      if (!target) return;
      try {
        await navigator.clipboard.writeText(target.textContent.trim());
        const old = btn.textContent;
        btn.textContent = 'Copied!';
        setTimeout(() => (btn.textContent = old), 1400);
      } catch {
        // Clipboard unavailable
      }
    });
  });

  // Live GitHub Releases lookup
  async function loadLatestRelease() {
    const tagEl = document.getElementById('dl-tag');
    const summaryEl = document.getElementById('dl-summary');
    const assetsEl = document.getElementById('dl-assets');
    const primaryBtn = document.getElementById('dl-primary');

    try {
      const res = await fetch('https://api.github.com/repos/hecker3432/dumpster-begonia/releases/latest');
      if (!res.ok) throw new Error('No release published yet');
      const data = await res.json();

      tagEl.textContent = data.tag_name || 'Latest';
      tagEl.classList.add('active');

      const published = data.published_at ? new Date(data.published_at).toLocaleDateString() : '';
      summaryEl.textContent = published
        ? `Latest release ${data.tag_name} published on ${published}.`
        : `Latest release ${data.tag_name} is ready to download.`;

      const assets = data.assets || [];
      const zipAsset = assets.find((a) => a.name.endsWith('.zip'));
      if (zipAsset) {
        primaryBtn.href = zipAsset.browser_download_url;
        primaryBtn.textContent = `Download ${zipAsset.name}`;
      }

      assetsEl.innerHTML = '';
      assets.forEach((asset) => {
        const row = document.createElement('div');
        row.className = 'asset-item';
        const mb = (asset.size / (1024 * 1024)).toFixed(1);
        row.innerHTML = `
          <span class="asset-name">${asset.name}</span>
          <div>
            <span class="asset-meta">${mb} MB</span>
            <a class="btn secondary small" href="${asset.browser_download_url}" target="_blank" rel="noopener">Download</a>
          </div>
        `;
        assetsEl.appendChild(row);
      });
    } catch {
      tagEl.textContent = 'Pending';
      summaryEl.textContent = 'No release is published yet. Check back soon or open GitHub Releases.';
    }
  }

  loadLatestRelease();
})();
