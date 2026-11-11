/**
 * Sci-Fi Designer Studio - Shared Shell Controller
 * Manages active app navigation, documentation modal, offline ZIP package export, and global shortcuts.
 */

(function () {
  'use strict';

  // Determine current active page
  function initHeaderNavigation() {
    var path = window.location.pathname;
    var filename = path.substring(path.lastIndexOf('/') + 1) || 'index.html';
    var baseName = filename.replace(/\.html$/i, '') || 'index';

    // Highlight active link
    var navLinks = document.querySelectorAll('.studio-nav .nav-link');
    navLinks.forEach(function (link) {
      var appAttr = link.getAttribute('data-app');
      if (appAttr === baseName || (baseName === '' && appAttr === 'index')) {
        link.classList.add('active');
      } else {
        link.classList.remove('active');
      }
    });

    // Update kicker badge
    var badgeEl = document.getElementById('current-app-badge');
    if (badgeEl) {
      var titles = {
        'index': 'Hub & Launcher',
        'pcb-editor': 'PCB 2D & MPCB',
        'line-generator': 'Seamless Lines',
        'texture-generator': 'Fake PCB Textures',
        'texture-mode': 'Image PBR & 3D UV'
      };
      badgeEl.textContent = titles[baseName] || 'Tool';
    }

    var footerToolEl = document.getElementById('footer-active-tool');
    if (footerToolEl) {
      footerToolEl.textContent = 'Active: ' + (baseName.toUpperCase());
    }
  }

  // Create & mount the shared Documentation Modal if not already present
  function ensureDocsModal() {
    if (document.getElementById('studio-docs-modal')) return;

    var modalHtml = [
      '<div class="modal-overlay" id="studio-docs-modal">',
      '  <div class="modal-card">',
      '    <div class="modal-header">',
      '      <h3 style="font-size: 14px; font-weight: 600; color: var(--text-primary); display: flex; align-items: center; gap: 8px;">',
      '        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z"></path></svg>',
      '        Sci-Fi Designer Studio — System Documentation & Tutorials',
      '      </h3>',
      '      <button class="btn btn-sm" id="btn-close-docs" style="padding: 2px 6px;">✕</button>',
      '    </div>',
      '    <div style="padding: 8px 18px; background: var(--bg-deep); border-bottom: 1px solid var(--border-subtle); display: flex; gap: 8px; overflow-x: auto;">',
      '      <button class="segmented-btn active" data-doc-tab="tutorial">Tutorial</button>',
      '      <button class="segmented-btn" data-doc-tab="handover">Agentic Handover</button>',
      '      <button class="segmented-btn" data-doc-tab="architecture">Architecture</button>',
      '      <button class="segmented-btn" data-doc-tab="formats">MPCB & PBR Formats</button>',
      '      <button class="segmented-btn" data-doc-tab="roadmap">Phase 2 Roadmap</button>',
      '    </div>',
      '    <div class="modal-body" id="docs-content" style="font-size: 12px; line-height: 1.6; max-height: 55vh; overflow-y: auto;">',
      '      <div id="doc-pane-tutorial">',
      '        <h4 style="color: var(--accent-gold); margin-bottom: 6px;">docs/TUTORIAL.md — Step-by-Step Operator Guide</h4>',
      '        <p><strong>1. PCB Editor:</strong> Draw board outlines with the Photoshop Bezier Pen (supports Corner Fillet & Chamfer). Add mounting screws with the <em>Geometrical Hole Cutter</em> (M2/M2.5/M3/M4/Slot presets with 4-corner array). Route parallel conductor buses with 45° chamfers or Z-steps. Drag & drop components from the high-res thumbnail gallery. Export to Blender via <code>.mpcb.zip</code> with separate OBJ groups (<code>g Connector_Traces</code> and <code>g Board_Polygon</code>).</p>',
      '        <p><strong>2. Circuit Line Generator:</strong> Generate procedural angled lines with randomized trace pairing arrays ($1\\text{–}4$ parallel lines), adjust angle snapping, and verify seamless tiling in the 2×2 tile viewport.</p>',
      '        <p><strong>3. Texture Generator:</strong> Drag components into infinite space, generate BGA solder ball grids, and auto-route 45° interconnecting circuit traces.</p>',
      '        <p><strong>4. Texture Mode (PBR 3D):</strong> Blend any image seamlessly with quad-mirror or toroidal overlap. Use the <em>Seamless Offset Tool</em> with Edge Blur to shift seams. Adjust the 6 PBR sliders (Displacement, Normal Depth & Smoothness, Roughness Base/Contrast, Metallic, AO). Inspect on 3D models with touch orbit/pan/zoom, and bake triplanar textures directly to UV layouts.</p>',
      '      </div>',
      '      <div id="doc-pane-handover" style="display: none;">',
      '        <h4 style="color: var(--accent-gold); margin-bottom: 6px;">AGENTIC_HANDOVER.md (Primary System Record)</h4>',
      '        <p><strong>Status:</strong> Phase 1 Four-Application Offline Suite is fully implemented and operational.</p>',
      '        <p><strong>Architecture:</strong> Flat single-directory structure with four coordinated applications running under file:// and HTTP with zero external CDNs.</p>',
      '        <ul style="padding-left: 18px; margin: 8px 0;">',
      '          <li><strong>PCB Editor:</strong> 5-layer interactive canvas, vector bezier outlines, engineer bus repetition arrays, MPCB archive export.</li>',
      '          <li><strong>Line Generator:</strong> Seamless circuit trace generator with toroidal edge wrapping.</li>',
      '          <li><strong>Texture Generator:</strong> Asset-driven fake PCB material synthesizer.</li>',
      '          <li><strong>Texture Mode:</strong> Image-only infinite canvas with PBR map generation, triplanar 3D viewport, and UV texture baking.</li>',
      '        </ul>',
      '        <p style="color: var(--accent-copper);"><strong>Next Steps:</strong> Phase 2 Remaining JS Placement Editors roadmap is preserved in docs/FUTURE_ROADMAP.md.</p>',
      '      </div>',
      '      <div id="doc-pane-architecture" style="display: none;">',
      '        <h4 style="color: var(--accent-gold); margin-bottom: 6px;">PROJECT_ARCHITECTURE.md</h4>',
      '        <p><strong>Design System:</strong> Master <code>shared.css</code>, canonical header/footer fragments, <code>app-common.js</code>, and <code>build.js</code> injection.</p>',
      '        <p><strong>Libraries (Local Vendor):</strong> JSZip (MPCB packaging), Three.js (WebGL triplanar shading), RBush (spatial collision).</p>',
      '        <p><strong>WebWorkers:</strong> <code>app-scanner.worker.js</code> (excludes index.html) and <code>asset-scanner.worker.js</code> with automatic synchronous fallback for file:// execution.</p>',
      '      </div>',
      '      <div id="doc-pane-formats" style="display: none;">',
      '        <h4 style="color: var(--accent-gold); margin-bottom: 6px;">DATA_FORMATS.md</h4>',
      '        <p><strong>MPCB Project Format:</strong> ZIP package containing <code>manifest.json</code>, <code>board.obj</code> (2D mesh), <code>board.mtl</code>, <code>texture_board.png</code>, and component references matching Blender coordinates in millimeters.</p>',
      '        <p><strong>PBR Map Suffixes:</strong> <code>_diffuse.png</code>, <code>_normal.png</code>, <code>_bump.png</code>, <code>_displacement.png</code>, <code>_metallic.png</code>, <code>_roughness.png</code>, <code>_ao.png</code>, <code>_baked_uv.png</code>.</p>',
      '      </div>',
      '      <div id="doc-pane-roadmap" style="display: none;">',
      '        <h4 style="color: var(--accent-gold); margin-bottom: 6px;">FUTURE_ROADMAP.md</h4>',
      '        <p><strong>Phase 2 — Remaining JS Placement Editors:</strong> Reserved for subsequent integration of legacy JS placement tools without overwriting current applications.</p>',
      '      </div>',
      '    </div>',
      '    <div class="modal-footer">',
      '      <button class="btn btn-sm btn-primary" id="btn-close-docs-footer">Close</button>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join('\n');

    document.body.insertAdjacentHTML('beforeend', modalHtml);

    // Setup tab switching
    var tabBtns = document.querySelectorAll('[data-doc-tab]');
    tabBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        tabBtns.forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        var tabKey = btn.getAttribute('data-doc-tab');
        ['tutorial', 'handover', 'architecture', 'formats', 'roadmap'].forEach(function (key) {
          var el = document.getElementById('doc-pane-' + key);
          if (el) el.style.display = key === tabKey ? 'block' : 'none';
        });
      });
    });

    var closeBtn = document.getElementById('btn-close-docs');
    var closeFooterBtn = document.getElementById('btn-close-docs-footer');
    var overlay = document.getElementById('studio-docs-modal');
    function closeModal() { overlay.classList.remove('open'); }
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (closeFooterBtn) closeFooterBtn.addEventListener('click', closeModal);
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closeModal();
    });
  }

  // Setup Documentation open button
  function setupDocsButton() {
    var docsBtn = document.getElementById('btn-open-docs');
    if (docsBtn) {
      docsBtn.addEventListener('click', function () {
        ensureDocsModal();
        var modal = document.getElementById('studio-docs-modal');
        if (modal) modal.classList.add('open');
      });
    }
  }

  // Download entire standalone studio suite as a ZIP package
  function setupDownloadZipButton() {
    var zipBtn = document.getElementById('btn-download-studio-zip');
    if (!zipBtn) return;

    zipBtn.addEventListener('click', function () {
      if (typeof JSZip === 'undefined') {
        alert('JSZip library is initializing, please try again in a moment.');
        return;
      }

      zipBtn.disabled = true;
      var originalText = zipBtn.innerHTML;
      zipBtn.innerHTML = '<span>Packaging...</span>';

      var zip = new JSZip();

      // List of core files to package into the offline bundle
      var filesToFetch = [
        'index.html',
        'pcb-editor.html',
        'line-generator.html',
        'texture-generator.html',
        'texture-mode.html',
        'shared-header.html',
        'shared-footer.html',
        'shared.css',
        'shared-shell.js',
        'app-common.js',
        'pcb-editor.js',
        'line-generator.js',
        'texture-generator.js',
        'texture-mode.js',
        'build.js',
        'pcb-editor.png',
        'line-generator.png',
        'texture-generator.png',
        'texture-mode.png',
        'data/component-library.json',
        'workers/app-scanner.worker.js',
        'workers/asset-scanner.worker.js',
        'vendor/jszip.min.js',
        'vendor/rbush.min.js',
        'vendor/three.min.js',
        'assets/icons/background.bg',
        'docs/README.md',
        'docs/AGENTIC_HANDOVER.md',
        'docs/PROJECT_ARCHITECTURE.md',
        'docs/API_REFERENCE.md',
        'docs/FEATURE_STATUS.md',
        'docs/CHANGELOG.md',
        'docs/TESTING.md',
        'docs/LIBRARIES_AND_LICENSES.md',
        'docs/DATA_FORMATS.md',
        'docs/DECISIONS.md',
        'docs/FUTURE_ROADMAP.md'
      ];

      var fetchPromises = filesToFetch.map(function (path) {
        return fetch(path)
          .then(function (res) {
            if (!res.ok) throw new Error('File not found: ' + path);
            var isBinary = path.endsWith('.png') || path.endsWith('.bg') || path.endsWith('.min.js');
            return isBinary ? res.blob() : res.text();
          })
          .then(function (content) {
            zip.file(path, content);
          })
          .catch(function (err) {
            console.warn('Skipping unreadable file for ZIP package:', path, err);
          });
      });

      Promise.all(fetchPromises).then(function () {
        zip.generateAsync({ type: 'blob' }).then(function (blob) {
          var url = URL.createObjectURL(blob);
          var a = document.createElement('a');
          a.href = url;
          a.download = 'Sci-Fi-Designer-Studio-v1.0.0.zip';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          zipBtn.disabled = false;
          zipBtn.innerHTML = originalText;
        }).catch(function (err) {
          alert('Error generating ZIP: ' + err.message);
          zipBtn.disabled = false;
          zipBtn.innerHTML = originalText;
        });
      });
    });
  }

  // Toast notification helper
  window.showStudioToast = function (msg, duration) {
    var toast = document.createElement('div');
    toast.style.position = 'fixed';
    toast.style.bottom = '44px';
    toast.style.right = '20px';
    toast.style.backgroundColor = 'var(--bg-panel)';
    toast.style.border = '1px solid var(--accent-gold)';
    toast.style.color = 'var(--text-primary)';
    toast.style.padding = '8px 14px';
    toast.style.borderRadius = '4px';
    toast.style.fontSize = '12px';
    toast.style.boxShadow = '0 4px 12px rgba(0,0,0,0.5)';
    toast.style.zIndex = '9999';
    toast.style.transition = 'opacity 0.2s';
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(function () {
      toast.style.opacity = '0';
      setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 200);
    }, duration || 2500);
  };

  // Run on DOM loaded
  document.addEventListener('DOMContentLoaded', function () {
    initHeaderNavigation();
    setupDocsButton();
    setupDownloadZipButton();
  });
})();
