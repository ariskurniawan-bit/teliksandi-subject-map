/* Teliksandi Subject Map - Interactive VOSviewer-Style Knowledge Graph Engine */
(function () {
  "use strict";

  var CLUSTER_COLORS = [
    "#ef4444", // Cluster 1 - Red
    "#22c55e", // Cluster 2 - Green
    "#3b82f6", // Cluster 3 - Blue
    "#eab308", // Cluster 4 - Yellow/Amber
    "#a855f7", // Cluster 5 - Purple
    "#06b6d4", // Cluster 6 - Cyan
    "#f97316", // Cluster 7 - Orange
    "#ec4899", // Cluster 8 - Pink
    "#84cc16", // Cluster 9 - Lime
    "#64748b"  // Cluster 10 - Slate
  ];

  // VOSviewer-inspired thermal/viridis ramp for Overlay & Density
  function vosGradientRGB(t) {
    t = Math.max(0, Math.min(1, t));
    var stops = [
      [37, 99, 235],   // 0.00 Blue
      [6, 182, 212],   // 0.25 Cyan
      [34, 197, 94],   // 0.50 Green
      [234, 179, 8],   // 0.75 Yellow
      [239, 68, 68]    // 1.00 Red
    ];
    var pos = t * (stops.length - 1);
    var idx = Math.min(stops.length - 2, Math.floor(pos));
    var f = pos - idx;
    var a = stops[idx], b = stops[idx + 1];
    return [
      Math.round(a[0] + (b[0] - a[0]) * f),
      Math.round(a[1] + (b[1] - a[1]) * f),
      Math.round(a[2] + (b[2] - a[2]) * f)
    ];
  }

  function rgbStr(rgb, alpha) {
    if (alpha === undefined) return "rgb(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ")";
    return "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + "," + alpha + ")";
  }

  function hexToRgb(hex) {
    var h = hex.replace("#", "");
    return [
      parseInt(h.substring(0, 2), 16),
      parseInt(h.substring(2, 4), 16),
      parseInt(h.substring(4, 6), 16)
    ];
  }

  function escHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function init() {
    var root = document.getElementById("tsm-app");
    if (!root) return;

    var dataUrl = root.getAttribute("data-data-url") || "/cgi/teliksandi_subject_map_data";
    var treeUrl = root.getAttribute("data-tree-url") || "/view/subjects/";

    renderShell(root, treeUrl);

    fetch(dataUrl, { credentials: "same-origin" })
      .then(function (resp) {
        if (!resp.ok) throw new Error("HTTP " + resp.status);
        return resp.json();
      })
      .then(function (payload) {
        bootMap(root, payload, treeUrl);
      })
      .catch(function (err) {
        var statusEl = document.getElementById("tsm-status-text");
        if (statusEl) {
          statusEl.textContent = "Gagal memuat data peta subjek (" + err.message + ").";
          statusEl.classList.add("tsm-error-text");
        }
      });
  }

  function renderShell(root, treeUrl) {
    root.innerHTML =
      '<div class="tsm-shell">' +
        '<div class="tsm-header">' +
          '<div class="tsm-header-left">' +
            '<div class="tsm-title-row">' +
              '<span class="tsm-badge">Teliksandi Subject Map</span>' +
              '<span class="tsm-scheme-pill" id="tsm-scheme-pill">Loading scheme...</span>' +
            '</div>' +
            '<p class="tsm-subtitle" id="tsm-subtitle">Memuat jaringan co-occurrence subjek repositori...</p>' +
          '</div>' +
          '<div class="tsm-header-right">' +
            '<a class="tsm-btn tsm-btn-secondary" href="' + escHtml(treeUrl) + '">Pohon Subjek (A–Z / Hierarki)</a>' +
          '</div>' +
        '</div>' +

        '<div class="tsm-toolbar">' +
          '<div class="tsm-segmented" role="tablist" aria-label="Visualization Mode">' +
            '<button type="button" class="tsm-seg-btn is-active" data-mode="network">Network</button>' +
            '<button type="button" class="tsm-seg-btn" data-mode="overlay">Overlay (Tahun)</button>' +
            '<button type="button" class="tsm-seg-btn" data-mode="density">Density</button>' +
          '</div>' +

          '<div class="tsm-control-group">' +
            '<label for="tsm-color-by">Warna:</label>' +
            '<select id="tsm-color-by" class="tsm-select">' +
              '<option value="cluster">Klaster Co-occurrence</option>' +
              '<option value="branch">Cabang Hierarki</option>' +
              '<option value="division" id="tsm-opt-division">Fakultas / Unit</option>' +
            '</select>' +
          '</div>' +

          '<div class="tsm-control-group" id="tsm-filter-wrap">' +
            '<label for="tsm-filter-scope">Filter:</label>' +
            '<select id="tsm-filter-scope" class="tsm-select">' +
              '<option value="all">Semua Koleksi</option>' +
            '</select>' +
          '</div>' +

          '<div class="tsm-control-group">' +
            '<label for="tsm-top-n">Top: <strong id="tsm-top-n-val">120</strong></label>' +
            '<input type="range" id="tsm-top-n" min="25" max="250" step="5" value="120" class="tsm-range" />' +
          '</div>' +

          '<div class="tsm-control-group">' +
            '<label for="tsm-min-link">Min Link: <strong id="tsm-min-link-val">2</strong></label>' +
            '<input type="range" id="tsm-min-link" min="1" max="25" step="1" value="2" class="tsm-range" />' +
          '</div>' +

          '<div class="tsm-control-group tsm-search-box">' +
            '<input type="search" id="tsm-node-search" list="tsm-node-datalist" class="tsm-input" placeholder="Cari subjek di peta..." />' +
            '<datalist id="tsm-node-datalist"></datalist>' +
          '</div>' +

          '<div class="tsm-toolbar-actions">' +
            '<button type="button" class="tsm-btn tsm-btn-icon" id="tsm-btn-physics" title="Pause / Resume Physics">Pause</button>' +
            '<button type="button" class="tsm-btn tsm-btn-icon" id="tsm-btn-reset" title="Reset Zoom & Pan">Reset</button>' +
            '<button type="button" class="tsm-btn tsm-btn-icon" id="tsm-btn-theme" title="Light / Dark Canvas">Dark</button>' +
            '<button type="button" class="tsm-btn tsm-btn-icon" id="tsm-btn-fullscreen" title="Fullscreen">Full</button>' +
            '<button type="button" class="tsm-btn tsm-btn-primary" id="tsm-btn-export" title="Download PNG">PNG</button>' +
          '</div>' +
        '</div>' +

        '<div class="tsm-workspace" id="tsm-workspace">' +
          '<div class="tsm-canvas-wrap" id="tsm-canvas-wrap">' +
            '<canvas id="tsm-canvas"></canvas>' +
            '<div class="tsm-status-bar" id="tsm-status-text">Menyiapkan peta...</div>' +
            '<div class="tsm-legend" id="tsm-legend"></div>' +
            '<div class="tsm-tooltip" id="tsm-tooltip" hidden></div>' +
          '</div>' +

          '<aside class="tsm-inspector" id="tsm-inspector">' +
            '<div class="tsm-inspector-empty" id="tsm-inspector-empty">' +
              '<h3>Petunjuk Interaksi</h3>' +
              '<ul>' +
                '<li><strong>Hover</strong> lingkaran untuk menyorot jaringan topik terkait.</li>' +
                '<li><strong>Klik</strong> lingkaran untuk melihat rincian &amp; membuka daftar koleksi.</li>' +
                '<li><strong>Drag</strong> node untuk merapikan posisi secara interaktif.</li>' +
                '<li><strong>Scroll</strong> untuk zoom &amp; <strong>seret kanvas</strong> untuk menggeser peta.</li>' +
              '</ul>' +
            '</div>' +
            '<div class="tsm-inspector-detail" id="tsm-inspector-detail" hidden></div>' +
          '</aside>' +
        '</div>' +
      '</div>';
  }

  function bootMap(root, payload, treeUrl) {
    var meta = payload.meta || {};
    var rawNodes = payload.nodes || [];
    var rawLinks = payload.links || [];
    var branches = payload.branches || [];
    var divisions = payload.divisions || [];

    var schemeEl = document.getElementById("tsm-scheme-pill");
    var subEl = document.getElementById("tsm-subtitle");
    if (schemeEl) schemeEl.textContent = meta.scheme_name || "Subject Classification";
    if (subEl) {
      subEl.textContent =
        (meta.total_items || 0).toLocaleString() + " koleksi arsip · " +
        (meta.total_active_subjects || rawNodes.length).toLocaleString() + " subjek aktif · " +
        "Peta Top " + rawNodes.length + " subjek (" + rawLinks.length + " tautan co-occurrence)";
    }

    // Configure Color-By Division availability automatically
    var optDiv = document.getElementById("tsm-opt-division");
    if (optDiv && (!meta.has_divisions || divisions.length === 0)) {
      optDiv.disabled = true;
      optDiv.hidden = true;
    }

    // Populate Filter Scope dropdown (Branches + Divisions)
    var scopeSel = document.getElementById("tsm-filter-scope");
    if (scopeSel) {
      if (branches.length > 1) {
        var ogB = document.createElement("optgroup");
        ogB.label = "Cabang Klasifikasi (" + (meta.scheme_name || "Subject") + ")";
        branches.slice(0, 30).forEach(function (b) {
          var o = document.createElement("option");
          o.value = "branch:" + b.id;
          o.textContent = b.name + " (" + b.count + ")";
          ogB.appendChild(o);
        });
        scopeSel.appendChild(ogB);
      }
      if (meta.has_divisions && divisions.length > 0) {
        var ogD = document.createElement("optgroup");
        ogD.label = "Fakultas / Program Studi";
        divisions.slice(0, 65).forEach(function (d) {
          var o = document.createElement("option");
          o.value = "div:" + d.id;
          o.textContent = d.name + " (" + d.count + ")";
          ogD.appendChild(o);
        });
        scopeSel.appendChild(ogD);
      }
    }

    var topSlider = document.getElementById("tsm-top-n");
    var topValEl = document.getElementById("tsm-top-n-val");
    if (topSlider) {
      var maxN = Math.max(25, rawNodes.length);
      var defN = Math.min(120, maxN);
      topSlider.max = String(maxN);
      topSlider.min = String(Math.min(15, maxN));
      topSlider.value = String(defN);
      if (topValEl) topValEl.textContent = String(defN);
    }

    var state = {
      mode: "network",       // network | overlay | density
      colorBy: "cluster",    // cluster | branch | division
      scope: "all",
      topN: Number(topSlider ? topSlider.value : 120),
      minLink: 2,
      dark: false,
      physicsRunning: true,
      alpha: 1.0,
      camX: 0,
      camY: 0,
      camScale: 1.0,
      hoveredNode: null,
      selectedNode: null,
      draggingNode: null,
      panning: false,
      panStartX: 0,
      panStartY: 0,
      camStartX: 0,
      camStartY: 0,
      nodes: [],
      links: [],
      adjMap: {},
      branchColorMap: {},
      divColorMap: {},
      densityDirty: true,
      densityCanvas: null
    };

    // Assign stable branch & division palette indices
    branches.forEach(function (b, idx) {
      state.branchColorMap[b.id] = CLUSTER_COLORS[idx % CLUSTER_COLORS.length];
    });
    divisions.forEach(function (d, idx) {
      state.divColorMap[d.id] = CLUSTER_COLORS[idx % CLUSTER_COLORS.length];
    });

    var canvas = document.getElementById("tsm-canvas");
    var wrap = document.getElementById("tsm-canvas-wrap");
    var ctx = canvas.getContext("2d");
    var tooltip = document.getElementById("tsm-tooltip");

    function resizeCanvas() {
      var rect = wrap.getBoundingClientRect();
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(300, Math.floor(rect.width * dpr));
      canvas.height = Math.max(360, Math.floor(rect.height * dpr));
      canvas.style.width = rect.width + "px";
      canvas.style.height = rect.height + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      state.viewW = rect.width;
      state.viewH = rect.height;
      state.densityDirty = true;
    }

    function rebuildSubgraph() {
      var filtered = [];
      var scope = state.scope || "all";

      rawNodes.forEach(function (rn) {
        var displayCount = rn.count;
        if (scope.indexOf("branch:") === 0) {
          var bid = scope.slice(7);
          if (rn.branch_id !== bid) return;
        } else if (scope.indexOf("div:") === 0) {
          var did = scope.slice(4);
          var dc = rn.divisions && rn.divisions[did] ? rn.divisions[did] : 0;
          if (!dc) return;
          displayCount = dc;
        }
        filtered.push({
          raw: rn,
          id: rn.id,
          label: rn.label,
          count: displayCount,
          globalCount: rn.count,
          cluster: rn.cluster,
          branch_id: rn.branch_id,
          branch_name: rn.branch_name,
          avg_year: rn.avg_year,
          min_year: rn.min_year,
          max_year: rn.max_year,
          top_division: rn.top_division,
          top_division_name: rn.top_division_name,
          url: rn.url
        });
      });

      filtered.sort(function (a, b) { return b.count - a.count; });
      if (filtered.length > state.topN) {
        filtered = filtered.slice(0, state.topN);
      }

      var maxCount = 1;
      var minCount = Infinity;
      filtered.forEach(function (n) {
        if (n.count > maxCount) maxCount = n.count;
        if (n.count < minCount) minCount = n.count;
      });
      if (!isFinite(minCount)) minCount = 1;

      var prevPos = {};
      state.nodes.forEach(function (n) { prevPos[n.id] = { x: n.x, y: n.y }; });

      var spread = Math.max(240, Math.sqrt(filtered.length) * 42);
      var nodeById = {};
      state.nodes = filtered.map(function (n, idx) {
        var ratio = Math.sqrt(n.count / maxCount);
        var radius = 7 + ratio * 23;
        var angle = (n.cluster * 2.39996) + (idx * 0.6180339);
        var dist = (0.28 + ((idx % 7) / 10)) * spread * (1.15 - ratio * 0.55);
        var prev = prevPos[n.id];
        var obj = {
          id: n.id,
          label: n.label,
          count: n.count,
          globalCount: n.globalCount,
          cluster: n.cluster,
          branch_id: n.branch_id,
          branch_name: n.branch_name,
          avg_year: n.avg_year,
          min_year: n.min_year,
          max_year: n.max_year,
          top_division: n.top_division,
          top_division_name: n.top_division_name,
          url: n.url,
          radius: radius,
          x: prev ? prev.x : Math.cos(angle) * dist,
          y: prev ? prev.y : Math.sin(angle) * dist,
          vx: 0,
          vy: 0
        };
        nodeById[obj.id] = obj;
        return obj;
      });

      state.links = [];
      state.adjMap = {};
      var maxEdgeW = 1;
      rawLinks.forEach(function (rl) {
        if (rl.weight < state.minLink) return;
        var s = nodeById[rl.source];
        var t = nodeById[rl.target];
        if (!s || !t) return;
        if (rl.weight > maxEdgeW) maxEdgeW = rl.weight;
        state.links.push({
          source: s,
          target: t,
          weight: rl.weight,
          strength: rl.strength
        });
        state.adjMap[s.id] = state.adjMap[s.id] || [];
        state.adjMap[t.id] = state.adjMap[t.id] || [];
        state.adjMap[s.id].push({ node: t, weight: rl.weight, strength: rl.strength });
        state.adjMap[t.id].push({ node: s, weight: rl.weight, strength: rl.strength });
      });

      state.maxEdgeW = maxEdgeW;
      Object.keys(state.adjMap).forEach(function (k) {
        state.adjMap[k].sort(function (a, b) { return b.weight - a.weight; });
      });

      // Populate datalist for Search Subject
      var dl = document.getElementById("tsm-node-datalist");
      if (dl) {
        dl.innerHTML = "";
        state.nodes.forEach(function (n) {
          var opt = document.createElement("option");
          opt.value = n.label;
          dl.appendChild(opt);
        });
      }

      if (state.selectedNode && !nodeById[state.selectedNode.id]) {
        state.selectedNode = null;
        renderInspector(null);
      } else if (state.selectedNode) {
        state.selectedNode = nodeById[state.selectedNode.id];
        renderInspector(state.selectedNode);
      }

      state.alpha = 1.0;
      state.densityDirty = true;
      updateStatus();
      updateLegend();
      if (!state.physicsRunning) draw();
    }

    function getNodeColor(node) {
      if (state.mode === "overlay") {
        var minY = meta.year_min || 2010;
        var maxY = meta.year_max || 2026;
        if (maxY <= minY) maxY = minY + 1;
        var y = node.avg_year || meta.year_avg || minY;
        var t = (y - minY) / (maxY - minY);
        return rgbStr(vosGradientRGB(t));
      }
      if (state.colorBy === "branch") {
        return state.branchColorMap[node.branch_id] || CLUSTER_COLORS[0];
      }
      if (state.colorBy === "division") {
        return state.divColorMap[node.top_division] || "#64748b";
      }
      return CLUSTER_COLORS[node.cluster % CLUSTER_COLORS.length];
    }

    function updateStatus() {
      var el = document.getElementById("tsm-status-text");
      if (!el) return;
      el.textContent =
        state.nodes.length + " subjek ditampilkan · " +
        state.links.length + " tautan aktif" +
        (state.alpha > 0.03 && state.physicsRunning ? " · menyusun jaringan..." : "");
    }

    function updateLegend() {
      var leg = document.getElementById("tsm-legend");
      if (!leg) return;

      if (state.mode === "overlay") {
        var y0 = Math.round(meta.year_min || 2012);
        var yMid = Math.round(meta.year_avg || 2019);
        var y1 = Math.round(meta.year_max || 2025);
        leg.innerHTML =
          '<div class="tsm-legend-title">Rata-rata Tahun Publikasi</div>' +
          '<div class="tsm-colorbar"></div>' +
          '<div class="tsm-colorbar-labels"><span>' + y0 + '</span><span>' + yMid + '</span><span>' + y1 + '</span></div>';
        return;
      }

      if (state.mode === "density") {
        leg.innerHTML =
          '<div class="tsm-legend-title">Kepadatan Topik Riset</div>' +
          '<div class="tsm-colorbar tsm-colorbar-density"></div>' +
          '<div class="tsm-colorbar-labels"><span>Rendah</span><span>Sedang</span><span>Tinggi</span></div>';
        return;
      }

      // Network mode legend
      var groups = {};
      state.nodes.forEach(function (n) {
        var key, label, color;
        if (state.colorBy === "branch") {
          key = n.branch_id;
          label = n.branch_name;
          color = getNodeColor(n);
        } else if (state.colorBy === "division") {
          key = n.top_division || "other";
          label = n.top_division_name || "Lainnya";
          color = getNodeColor(n);
        } else {
          key = "c" + n.cluster;
          label = "Klaster " + (n.cluster + 1);
          color = getNodeColor(n);
        }
        groups[key] = groups[key] || { label: label, color: color, count: 0 };
        groups[key].count++;
      });

      var topG = Object.keys(groups)
        .map(function (k) { return groups[k]; })
        .sort(function (a, b) { return b.count - a.count; })
        .slice(0, 8);

      var html = '<div class="tsm-legend-title">' +
        (state.colorBy === "branch" ? "Cabang Klasifikasi" : state.colorBy === "division" ? "Fakultas / Unit Dominan" : "Klaster Co-occurrence") +
        '</div><div class="tsm-legend-items">';
      topG.forEach(function (g) {
        html += '<span class="tsm-legend-item"><i style="background:' + escHtml(g.color) + '"></i>' + escHtml(g.label) + '</span>';
      });
      html += '</div>';
      leg.innerHTML = html;
    }

    function stepPhysics() {
      var nodes = state.nodes;
      var links = state.links;
      var N = nodes.length;
      if (N === 0) return;

      var alpha = state.alpha;
      var repulseK = 2600 + N * 12;

      // Pairwise repulsion + collision avoidance
      for (var i = 0; i < N; i++) {
        var a = nodes[i];
        // Centering gravity
        a.vx -= a.x * 0.012 * alpha;
        a.vy -= a.y * 0.012 * alpha;

        for (var j = i + 1; j < N; j++) {
          var b = nodes[j];
          var dx = b.x - a.x;
          var dy = b.y - a.y;
          var dist2 = dx * dx + dy * dy + 1;
          var dist = Math.sqrt(dist2);

          // Soft Coulomb repulsion
          var force = (repulseK / dist2) * alpha;
          // Mild attraction for same cluster
          if (a.cluster === b.cluster) {
            force *= 0.68;
          }

          var minDist = a.radius + b.radius + 8;
          if (dist < minDist) {
            force += (minDist - dist) * 0.45;
          }

          var fx = (dx / dist) * force;
          var fy = (dy / dist) * force;
          a.vx -= fx;
          a.vy -= fy;
          b.vx += fx;
          b.vy += fy;
        }
      }

      // Edge spring attraction
      for (var k = 0; k < links.length; k++) {
        var e = links[k];
        var dx = e.target.x - e.source.x;
        var dy = e.target.y - e.source.y;
        var dist = Math.sqrt(dx * dx + dy * dy) || 1;
        var targetLen = Math.max(40, 155 - Math.log(1 + e.weight) * 26);
        var pull = (dist - targetLen) * (0.025 + Math.min(e.strength, 0.4) * 0.12) * alpha;
        var fx = (dx / dist) * pull;
        var fy = (dy / dist) * pull;
        e.source.vx += fx;
        e.source.vy += fy;
        e.target.vx -= fx;
        e.target.vy -= fy;
      }

      // Integrate positions with damping
      for (var i = 0; i < N; i++) {
        var n = nodes[i];
        if (n === state.draggingNode) {
          n.vx = 0;
          n.vy = 0;
          continue;
        }
        n.vx *= 0.80;
        n.vy *= 0.80;
        var speed = Math.sqrt(n.vx * n.vx + n.vy * n.vy);
        if (speed > 18) {
          n.vx = (n.vx / speed) * 18;
          n.vy = (n.vy / speed) * 18;
        }
        n.x += n.vx;
        n.y += n.vy;
      }

      state.alpha = Math.max(0, state.alpha * 0.985 - 0.0008);
      state.densityDirty = true;
      if (state.alpha < 0.02) {
        updateStatus();
      }
    }

    function worldToScreen(wx, wy) {
      return {
        x: state.viewW * 0.5 + (wx - state.camX) * state.camScale,
        y: state.viewH * 0.5 + (wy - state.camY) * state.camScale
      };
    }

    function screenToWorld(sx, sy) {
      return {
        x: (sx - state.viewW * 0.5) / state.camScale + state.camX,
        y: (sy - state.viewH * 0.5) / state.camScale + state.camY
      };
    }

    function fitView() {
      if (!state.nodes.length) return;
      var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      state.nodes.forEach(function (n) {
        if (n.x - n.radius < minX) minX = n.x - n.radius;
        if (n.x + n.radius > maxX) maxX = n.x + n.radius;
        if (n.y - n.radius < minY) minY = n.y - n.radius;
        if (n.y + n.radius > maxY) maxY = n.y + n.radius;
      });
      var spanX = Math.max(100, maxX - minX);
      var spanY = Math.max(100, maxY - minY);
      state.camX = (minX + maxX) * 0.5;
      state.camY = (minY + maxY) * 0.5;
      state.camScale = Math.max(0.25, Math.min(2.2, 0.82 * Math.min(state.viewW / spanX, state.viewH / spanY)));
      state.densityDirty = true;
      draw();
    }

    function drawDensityLayer(targetCtx) {
      var w = Math.max(120, Math.floor(state.viewW / 3));
      var h = Math.max(90, Math.floor(state.viewH / 3));

      if (!state.densityCanvas || state.densityCanvas.width !== w || state.densityCanvas.height !== h || state.densityDirty) {
        var off = state.densityCanvas || document.createElement("canvas");
        off.width = w;
        off.height = h;
        var octx = off.getContext("2d");
        octx.clearRect(0, 0, w, h);

        var maxC = 1;
        state.nodes.forEach(function (n) { if (n.count > maxC) maxC = n.count; });

        var sxRatio = w / state.viewW;
        var syRatio = h / state.viewH;

        state.nodes.forEach(function (n) {
          var sp = worldToScreen(n.x, n.y);
          var cx = sp.x * sxRatio;
          var cy = sp.y * syRatio;
          var rad = Math.max(18, (n.radius * 3.1 * state.camScale) * sxRatio);
          if (cx + rad < 0 || cy + rad < 0 || cx - rad > w || cy - rad > h) return;

          var intensity = Math.min(0.65, 0.16 + 0.45 * Math.sqrt(n.count / maxC));
          var grad = octx.createRadialGradient(cx, cy, 0, cx, cy, rad);
          grad.addColorStop(0, "rgba(0,0,0," + intensity + ")");
          grad.addColorStop(0.55, "rgba(0,0,0," + (intensity * 0.42) + ")");
          grad.addColorStop(1, "rgba(0,0,0,0)");
          octx.fillStyle = grad;
          octx.beginPath();
          octx.arc(cx, cy, rad, 0, Math.PI * 2);
          octx.fill();
        });

        var img = octx.getImageData(0, 0, w, h);
        var px = img.data;
        for (var i = 0; i < px.length; i += 4) {
          var val = px[i + 3] / 255;
          if (val < 0.03) {
            px[i + 3] = 0;
            continue;
          }
          var norm = Math.min(1, val * 1.15);
          var rgb = vosGradientRGB(norm);
          px[i]     = rgb[0];
          px[i + 1] = rgb[1];
          px[i + 2] = rgb[2];
          px[i + 3] = Math.round(Math.min(235, norm * 235));
        }
        octx.putImageData(img, 0, 0);
        state.densityCanvas = off;
        state.densityDirty = false;
      }

      targetCtx.save();
      targetCtx.imageSmoothingEnabled = true;
      targetCtx.drawImage(state.densityCanvas, 0, 0, state.viewW, state.viewH);
      targetCtx.restore();
    }

    function draw(customCtx) {
      var c = customCtx || ctx;
      var w = state.viewW;
      var h = state.viewH;
      if (!w || !h) return;

      c.clearRect(0, 0, w, h);
      c.fillStyle = state.dark ? "#0f172a" : "#f8fafc";
      c.fillRect(0, 0, w, h);

      var focusNode = state.hoveredNode || state.selectedNode;
      var neighborSet = null;
      if (focusNode) {
        neighborSet = {};
        neighborSet[focusNode.id] = true;
        (state.adjMap[focusNode.id] || []).forEach(function (nbr) {
          neighborSet[nbr.node.id] = true;
        });
      }

      if (state.mode === "density") {
        drawDensityLayer(c);
      } else {
        // Draw curved co-occurrence edges
        for (var i = 0; i < state.links.length; i++) {
          var e = state.links[i];
          var isHighlighted = focusNode && (e.source.id === focusNode.id || e.target.id === focusNode.id);
          if (focusNode && !isHighlighted) {
            c.globalAlpha = 0.05;
          } else if (isHighlighted) {
            c.globalAlpha = 0.78;
          } else {
            c.globalAlpha = 0.14 + Math.min(0.32, (e.weight / (state.maxEdgeW || 1)) * 0.4);
          }

          var p1 = worldToScreen(e.source.x, e.source.y);
          var p2 = worldToScreen(e.target.x, e.target.y);
          var mx = (p1.x + p2.x) * 0.5 - (p2.y - p1.y) * 0.08;
          var my = (p1.y + p2.y) * 0.5 + (p2.x - p1.x) * 0.08;

          c.strokeStyle = isHighlighted ? getNodeColor(focusNode) : getNodeColor(e.source);
          c.lineWidth = Math.max(0.7, Math.min(5.5, (0.7 + Math.log(1 + e.weight) * 0.85) * Math.sqrt(state.camScale)));
          c.beginPath();
          c.moveTo(p1.x, p1.y);
          c.quadraticCurveTo(mx, my, p2.x, p2.y);
          c.stroke();
        }
        c.globalAlpha = 1;

        // Draw nodes (smallest first so large nodes/focus sit cleanly)
        var sortedDraw = state.nodes.slice().sort(function (a, b) { return a.radius - b.radius; });
        for (var j = 0; j < sortedDraw.length; j++) {
          var n = sortedDraw[j];
          var sp = worldToScreen(n.x, n.y);
          var r = Math.max(3, n.radius * state.camScale);
          if (sp.x + r < -20 || sp.y + r < -20 || sp.x - r > w + 20 || sp.y - r > h + 20) continue;

          var active = !neighborSet || neighborSet[n.id];
          var isFocus = focusNode && focusNode.id === n.id;
          var col = getNodeColor(n);

          c.save();
          c.globalAlpha = active ? 0.93 : 0.16;

          c.fillStyle = col;
          c.beginPath();
          c.arc(sp.x, sp.y, r, 0, Math.PI * 2);
          c.fill();

          c.lineWidth = isFocus ? 3 : 1.3;
          c.strokeStyle = isFocus ? (state.dark ? "#ffffff" : "#0f172a") : (state.dark ? "rgba(255,255,255,0.45)" : "rgba(255,255,255,0.88)");
          c.stroke();
          c.restore();
        }
      }

      // Draw smart collision-free labels
      var labelQueue = state.nodes.slice().sort(function (a, b) {
        var pa = (focusNode && a.id === focusNode.id) ? 1000000 : ((neighborSet && neighborSet[a.id]) ? 100000 : a.count);
        var pb = (focusNode && b.id === focusNode.id) ? 1000000 : ((neighborSet && neighborSet[b.id]) ? 100000 : b.count);
        return pb - pa;
      });

      var placedBoxes = [];
      c.textAlign = "center";
      c.textBaseline = "middle";

      for (var k = 0; k < labelQueue.length; k++) {
        var ln = labelQueue[k];
        var sp = worldToScreen(ln.x, ln.y);
        if (sp.x < -40 || sp.y < -20 || sp.x > w + 40 || sp.y > h + 20) continue;

        var isMain = focusNode && ln.id === focusNode.id;
        var isNbr = neighborSet && neighborSet[ln.id];
        if (focusNode && !isMain && !isNbr) continue;

        var fontSize = Math.max(10, Math.min(17, Math.round((8.5 + ln.radius * 0.25) * Math.pow(state.camScale, 0.35))));
        c.font = (isMain || ln.radius > 17 ? "600 " : "500 ") + fontSize + "px system-ui, -apple-system, Segoe UI, sans-serif";

        var txt = ln.label.length > 34 && !isMain ? ln.label.slice(0, 32) + "…" : ln.label;
        var tw = c.measureText(txt).width + 8;
        var th = fontSize + 4;
        var ly = sp.y + (state.mode === "density" ? 0 : (ln.radius * state.camScale + fontSize * 0.72));
        var box = { x1: sp.x - tw * 0.5, y1: ly - th * 0.5, x2: sp.x + tw * 0.5, y2: ly + th * 0.5 };

        if (!isMain) {
          var overlaps = false;
          for (var p = 0; p < placedBoxes.length; p++) {
            var pb = placedBoxes[p];
            if (!(box.x2 < pb.x1 || box.x1 > pb.x2 || box.y2 < pb.y1 || box.y1 > pb.y2)) {
              overlaps = true;
              break;
            }
          }
          if (overlaps) continue;
        }
        placedBoxes.push(box);

        c.save();
        if (state.mode === "density") {
          c.fillStyle = "rgba(15, 23, 42, 0.78)";
          c.beginPath();
          roundRect(c, box.x1, box.y1, tw, th, 4);
          c.fill();
          c.fillStyle = "#ffffff";
          c.fillText(txt, sp.x, ly);
        } else {
          c.lineWidth = 3.2;
          c.strokeStyle = state.dark ? "rgba(15,23,42,0.88)" : "rgba(248,250,252,0.92)";
          c.strokeText(txt, sp.x, ly);
          c.fillStyle = state.dark ? "#f1f5f9" : "#0f172a";
          c.fillText(txt, sp.x, ly);
        }
        c.restore();
      }
    }

    function roundRect(c, x, y, w, h, r) {
      c.moveTo(x + r, y);
      c.lineTo(x + w - r, y);
      c.quadraticCurveTo(x + w, y, x + w, y + r);
      c.lineTo(x + w, y + h - r);
      c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      c.lineTo(x + r, y + h);
      c.quadraticCurveTo(x, y + h, x, y + h - r);
      c.lineTo(x, y + r);
      c.quadraticCurveTo(x, y, x + r, y);
    }

    function findNodeAt(sx, sy) {
      var wPos = screenToWorld(sx, sy);
      for (var i = state.nodes.length - 1; i >= 0; i--) {
        var n = state.nodes[i];
        var dx = wPos.x - n.x;
        var dy = wPos.y - n.y;
        var hitR = Math.max(n.radius, 10 / state.camScale);
        if (dx * dx + dy * dy <= hitR * hitR) {
          return n;
        }
      }
      return null;
    }

    function renderInspector(node) {
      var emptyEl = document.getElementById("tsm-inspector-empty");
      var detEl = document.getElementById("tsm-inspector-detail");
      if (!emptyEl || !detEl) return;

      if (!node) {
        emptyEl.hidden = false;
        detEl.hidden = true;
        return;
      }

      emptyEl.hidden = true;
      detEl.hidden = false;

      var nbrs = (state.adjMap[node.id] || []).slice(0, 12);
      var yearText = node.avg_year
        ? (node.avg_year + (node.min_year && node.max_year ? " (" + node.min_year + "–" + node.max_year + ")" : ""))
        : "—";

      var html =
        '<div class="tsm-insp-head">' +
          '<span class="tsm-insp-dot" style="background:' + escHtml(getNodeColor(node)) + '"></span>' +
          '<h3>' + escHtml(node.label) + '</h3>' +
        '</div>' +
        '<div class="tsm-insp-stats">' +
          '<div><span>Koleksi</span><strong>' + node.count.toLocaleString() + '</strong></div>' +
          '<div><span>Rata-rata Tahun</span><strong>' + escHtml(yearText) + '</strong></div>' +
          '<div><span>Cabang</span><strong>' + escHtml(node.branch_name || node.branch_id) + '</strong></div>' +
          (node.top_division_name ? '<div><span>Unit Dominan</span><strong>' + escHtml(node.top_division_name) + '</strong></div>' : '') +
        '</div>' +
        '<a class="tsm-btn tsm-btn-primary tsm-insp-browse" href="' + escHtml(node.url) + '" target="_blank" rel="noopener">Lihat Daftar Koleksi</a>';

      if (nbrs.length > 0) {
        html += '<h4>Topik Terkait (Co-occurrence)</h4><ul class="tsm-related-list">';
        nbrs.forEach(function (nbr) {
          html += '<li><button type="button" class="tsm-related-btn" data-node-id="' + escHtml(nbr.node.id) + '">' +
            '<span>' + escHtml(nbr.node.label) + '</span>' +
            '<strong>' + nbr.weight + ' link</strong>' +
            '</button></li>';
        });
        html += '</ul>';
      }

      detEl.innerHTML = html;

      var btns = detEl.querySelectorAll(".tsm-related-btn");
      for (var i = 0; i < btns.length; i++) {
        btns[i].addEventListener("click", function () {
          var targetId = this.getAttribute("data-node-id");
          focusNodeById(targetId);
        });
      }
    }

    function focusNodeById(id) {
      var found = null;
      state.nodes.forEach(function (n) { if (n.id === id) found = n; });
      if (!found) return;
      state.selectedNode = found;
      state.camX = found.x;
      state.camY = found.y;
      state.camScale = Math.max(state.camScale, 1.35);
      state.densityDirty = true;
      renderInspector(found);
      draw();
    }

    // Mouse / pointer events
    canvas.addEventListener("mousemove", function (ev) {
      var rect = canvas.getBoundingClientRect();
      var sx = ev.clientX - rect.left;
      var sy = ev.clientY - rect.top;

      if (state.draggingNode) {
        var wp = screenToWorld(sx, sy);
        state.draggingNode.x = wp.x;
        state.draggingNode.y = wp.y;
        state.alpha = Math.max(state.alpha, 0.25);
        state.densityDirty = true;
        draw();
        return;
      }

      if (state.panning) {
        state.camX = state.camStartX - (sx - state.panStartX) / state.camScale;
        state.camY = state.camStartY - (sy - state.panStartY) / state.camScale;
        state.densityDirty = true;
        draw();
        return;
      }

      var hit = findNodeAt(sx, sy);
      if (hit !== state.hoveredNode) {
        state.hoveredNode = hit;
        canvas.style.cursor = hit ? "pointer" : "grab";
        draw();
      }

      if (hit && tooltip) {
        tooltip.hidden = false;
        tooltip.innerHTML =
          '<strong>' + escHtml(hit.label) + '</strong>' +
          '<div>Koleksi: <b>' + hit.count.toLocaleString() + '</b> · Rata-rata tahun: <b>' + (hit.avg_year || "—") + '</b></div>' +
          '<div>Klaster ' + (hit.cluster + 1) + ' · Cabang: ' + escHtml(hit.branch_name || hit.branch_id) + '</div>';
        tooltip.style.left = Math.min(state.viewW - 220, sx + 14) + "px";
        tooltip.style.top = Math.max(10, sy - 14) + "px";
      } else if (tooltip) {
        tooltip.hidden = true;
      }
    });

    canvas.addEventListener("mousedown", function (ev) {
      var rect = canvas.getBoundingClientRect();
      var sx = ev.clientX - rect.left;
      var sy = ev.clientY - rect.top;
      var hit = findNodeAt(sx, sy);

      state.downX = sx;
      state.downY = sy;

      if (hit) {
        state.draggingNode = hit;
        canvas.style.cursor = "grabbing";
      } else {
        state.panning = true;
        state.panStartX = sx;
        state.panStartY = sy;
        state.camStartX = state.camX;
        state.camStartY = state.camY;
        canvas.style.cursor = "grabbing";
      }
    });

    window.addEventListener("mouseup", function (ev) {
      if (state.draggingNode) {
        var rect = canvas.getBoundingClientRect();
        var dist = Math.hypot((ev.clientX - rect.left) - state.downX, (ev.clientY - rect.top) - state.downY);
        if (dist < 5) {
          state.selectedNode = state.draggingNode;
          renderInspector(state.selectedNode);
          draw();
        }
        state.draggingNode = null;
      } else if (state.panning) {
        var rect2 = canvas.getBoundingClientRect();
        var dist2 = Math.hypot((ev.clientX - rect2.left) - state.downX, (ev.clientY - rect2.top) - state.downY);
        if (dist2 < 4) {
          state.selectedNode = null;
          renderInspector(null);
          draw();
        }
        state.panning = false;
      }
      canvas.style.cursor = state.hoveredNode ? "pointer" : "grab";
    });

    canvas.addEventListener("wheel", function (ev) {
      ev.preventDefault();
      var rect = canvas.getBoundingClientRect();
      var sx = ev.clientX - rect.left;
      var sy = ev.clientY - rect.top;
      var before = screenToWorld(sx, sy);
      var factor = ev.deltaY < 0 ? 1.12 : 0.89;
      state.camScale = Math.max(0.2, Math.min(4.5, state.camScale * factor));
      var after = screenToWorld(sx, sy);
      state.camX += (before.x - after.x);
      state.camY += (before.y - after.y);
      state.densityDirty = true;
      draw();
    }, { passive: false });

    canvas.addEventListener("dblclick", function () { fitView(); });

    // Toolbar UI bindings
    var modeBtns = document.querySelectorAll(".tsm-seg-btn");
    for (var m = 0; m < modeBtns.length; m++) {
      modeBtns[m].addEventListener("click", function () {
        for (var x = 0; x < modeBtns.length; x++) modeBtns[x].classList.remove("is-active");
        this.classList.add("is-active");
        state.mode = this.getAttribute("data-mode");
        state.densityDirty = true;
        updateLegend();
        draw();
      });
    }

    document.getElementById("tsm-color-by").addEventListener("change", function () {
      state.colorBy = this.value;
      updateLegend();
      draw();
    });

    document.getElementById("tsm-filter-scope").addEventListener("change", function () {
      state.scope = this.value;
      rebuildSubgraph();
      setTimeout(fitView, 60);
    });

    if (topSlider) {
      topSlider.addEventListener("input", function () {
        state.topN = Number(this.value);
        if (topValEl) topValEl.textContent = this.value;
        rebuildSubgraph();
      });
    }

    var linkSlider = document.getElementById("tsm-min-link");
    var linkValEl = document.getElementById("tsm-min-link-val");
    if (linkSlider) {
      linkSlider.addEventListener("input", function () {
        state.minLink = Number(this.value);
        if (linkValEl) linkValEl.textContent = this.value;
        rebuildSubgraph();
      });
    }

    document.getElementById("tsm-node-search").addEventListener("change", function () {
      var val = this.value.trim().toLowerCase();
      if (!val) return;
      var exact = null, partial = null;
      state.nodes.forEach(function (n) {
        var l = n.label.toLowerCase();
        if (l === val) exact = n;
        else if (!partial && l.indexOf(val) !== -1) partial = n;
      });
      var hit = exact || partial;
      if (hit) focusNodeById(hit.id);
    });

    var btnPhys = document.getElementById("tsm-btn-physics");
    btnPhys.addEventListener("click", function () {
      state.physicsRunning = !state.physicsRunning;
      this.textContent = state.physicsRunning ? "Pause" : "Play";
      if (state.physicsRunning && state.alpha < 0.25) state.alpha = 0.45;
    });

    document.getElementById("tsm-btn-reset").addEventListener("click", function () {
      fitView();
    });

    document.getElementById("tsm-btn-theme").addEventListener("click", function () {
      state.dark = !state.dark;
      this.textContent = state.dark ? "Light" : "Dark";
      wrap.classList.toggle("is-dark", state.dark);
      draw();
    });

    document.getElementById("tsm-btn-fullscreen").addEventListener("click", function () {
      var shell = root.querySelector(".tsm-shell");
      if (!document.fullscreenElement && shell && shell.requestFullscreen) {
        shell.requestFullscreen();
      } else if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    });

    document.getElementById("tsm-btn-export").addEventListener("click", function () {
      var link = document.createElement("a");
      link.download = "teliksandi-subject-map.png";
      link.href = canvas.toDataURL("image/png");
      link.click();
    });

    window.addEventListener("resize", function () {
      resizeCanvas();
      draw();
    });

    resizeCanvas();
    rebuildSubgraph();

    // Warm-up physics 80 steps so initial render looks well-clustered immediately
    for (var w = 0; w < 80; w++) {
      stepPhysics();
    }
    fitView();

    function animate() {
      if (state.physicsRunning && state.alpha > 0.008) {
        stepPhysics();
        draw();
      }
      requestAnimationFrame(animate);
    }
    requestAnimationFrame(animate);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
