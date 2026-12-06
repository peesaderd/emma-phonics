// kidobits-spa-feel.js
// Instant navigation feedback, prefetching & V2 Theme Return Bridge

(function() {
  if (window.__KIDOBITS_SPA_INITED__) return;
  window.__KIDOBITS_SPA_INITED__ = true;

  // 1. Inject subtle top loader bar
  const style = document.createElement('style');
  style.id = 'spa-feel-styles';
  style.innerHTML = `
    #spa-top-loader {
      position: fixed;
      top: 0;
      left: 0;
      height: 3px;
      width: 0%;
      background: linear-gradient(90deg, #FF7AB8, #8B7CFF, #FFB800);
      z-index: 99999;
      transition: width 0.3s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.2s ease;
      pointer-events: none;
      box-shadow: 0 0 10px rgba(139, 124, 255, 0.5);
    }
    .spa-fade-out {
      opacity: 0.82;
      filter: blur(0.5px);
      transition: opacity 0.15s ease, filter 0.15s ease;
    }
    #kidobits-v2-return-pill {
      position: fixed;
      top: 10px;
      left: 10px;
      z-index: 999999;
      background: rgba(21, 27, 41, 0.9);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      color: #ffffff;
      padding: 6px 14px;
      border-radius: 9999px;
      font-family: 'Space Grotesk', -apple-system, sans-serif;
      font-size: 11px;
      font-weight: 700;
      display: flex;
      align-items: center;
      gap: 6px;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
      border: 1px solid rgba(255, 255, 255, 0.2);
      text-decoration: none;
      transition: transform 0.15s ease, background 0.15s ease;
      cursor: pointer;
    }
    #kidobits-v2-return-pill:active {
      transform: scale(0.95);
    }
  `;
  document.head.appendChild(style);

  const loader = document.createElement('div');
  loader.id = 'spa-top-loader';
  function attachLoader() {
    if (document.body && !document.getElementById('spa-top-loader')) {
      document.body.appendChild(loader);
    }
  }
  if (document.body) attachLoader();
  else document.addEventListener('DOMContentLoaded', attachLoader);

  function startLoader() {
    loader.style.opacity = '1';
    loader.style.width = '35%';
    setTimeout(() => {
      if (loader.style.opacity === '1') loader.style.width = '75%';
    }, 150);
  }

  // 2. Prefetch links on hover/touch
  const prefetchedUrls = new Set();
  function prefetch(url) {
    if (!url || prefetchedUrls.has(url) || url.startsWith('#') || url.startsWith('javascript:')) return;
    try {
      const link = document.createElement('link');
      link.rel = 'prefetch';
      link.href = url;
      document.head.appendChild(link);
      prefetchedUrls.add(url);
    } catch (e) {}
  }

  // 3. Listen to all internal links and navigation clicks
  document.addEventListener('pointerover', function(e) {
    const el = e.target.closest('a[href], button[onclick*="location.href"]');
    if (!el) return;
    let href = el.getAttribute('href');
    if (!href && el.getAttribute('onclick')) {
      const match = el.getAttribute('onclick').match(/location\.href\s*=\s*['"]([^'"]+)['"]/);
      if (match) href = match[1];
    }
    if (href && !href.startsWith('http') && !href.startsWith('#')) {
      prefetch(href);
    }
  }, { passive: true });

  document.addEventListener('click', function(e) {
    const el = e.target.closest('a[href], button[onclick*="location.href"], [data-spa-link]');
    if (!el) return;
    let href = el.getAttribute('href');
    if (!href && el.getAttribute('onclick')) {
      const match = el.getAttribute('onclick').match(/location\.href\s*=\s*['"]([^'"]+)['"]/);
      if (match) href = match[1];
    }
    if (href && !href.startsWith('#') && !href.startsWith('javascript:') && !el.hasAttribute('target')) {
      startLoader();
      document.body.classList.add('spa-fade-out');
    }
  });

  // Finish loader if browser page completes
  window.addEventListener('pageshow', function() {
    loader.style.width = '100%';
    setTimeout(() => {
      loader.style.opacity = '0';
      loader.style.width = '0%';
      document.body.classList.remove('spa-fade-out');
    }, 200);
  });

  // 4. V2 Return Bridge: check if user came from V2 theme into an engine page
  try {
    const isV2 = window.location.pathname.includes('/v2/') || window.location.pathname.includes('/theme_v2/');
    if (isV2) {
      sessionStorage.setItem('kidobits_v2_active', 'true');
      sessionStorage.setItem('kidobits_v2_last_page', window.location.href);
    } else {
      const urlParams = new URLSearchParams(window.location.search);
      const fromV2 = sessionStorage.getItem('kidobits_v2_active') === 'true' || urlParams.get('v2') === '1' || urlParams.has('return_to');
      if (fromV2) {
        const returnUrl = urlParams.get('return_to') || sessionStorage.getItem('kidobits_v2_last_page') || '/theme/v2/home.html';
        const pill = document.createElement('a');
        pill.id = 'kidobits-v2-return-pill';
        pill.href = returnUrl;
        pill.innerHTML = '<span>🦁</span><span>Exit to V2 Hub</span><span style="opacity:0.6;font-size:12px;">✕</span>';
        document.body.appendChild(pill);
      }
    }
  } catch(e) {}

})();
