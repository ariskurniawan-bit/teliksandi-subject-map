/* Teliksandi Subject Map - Universal Collapsible Subject Tree (Sears, DDC, LCC, Custom) */
(function () {
  "use strict";

  function onReady(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn);
    } else {
      fn();
    }
  }

  function isSubjectIndexPage() {
    var path = window.location.pathname || "";
    return /\/view\/subjects\/?(index\.html)?$/i.test(path);
  }

  function getMapUrl() {
    var path = window.location.pathname || "/view/subjects/";
    var base = path.replace(/\/view\/subjects\/?(index\.html)?$/i, "");
    return (base === "/" ? "" : base) + "/cgi/teliksandi_subject_map";
  }

  function normalizeChildLists(li) {
    var childUls = [];
    for (var i = 0; i < li.children.length; i++) {
      if (li.children[i].tagName === "UL") {
        childUls.push(li.children[i]);
      }
    }
    if (childUls.length <= 1) {
      return childUls[0] || null;
    }
    // EPrints emits one <ul> per child item inside parent <li>; merge into one <ul>
    var merged = childUls[0];
    for (var j = 1; j < childUls.length; j++) {
      var ul = childUls[j];
      while (ul.firstChild) {
        merged.appendChild(ul.firstChild);
      }
      ul.parentNode.removeChild(ul);
    }
    return merged;
  }

  function extractCountBadge(li) {
    // EPrints formats link text followed by " (123)"
    for (var i = 0; i < li.childNodes.length; i++) {
      var n = li.childNodes[i];
      if (n.nodeType === 3) {
        var m = n.nodeValue.match(/\(\s*(\d+)\s*\)/);
        if (m) {
          n.nodeValue = n.nodeValue.replace(/\(\s*\d+\s*\)/, "").replace(/\s+$/, "");
          return m[1];
        }
      }
    }
    return null;
  }

  function enhanceList(ul, depth, startCollapsedDepth, allBranchNodes) {
    if (!ul) return;
    ul.classList.add("tsm-tree-list");

    var items = [];
    for (var i = 0; i < ul.children.length; i++) {
      if (ul.children[i].tagName === "LI") {
        items.push(ul.children[i]);
      }
    }

    var branchCount = 0;
    var leafCount = 0;

    items.forEach(function (li) {
      var childUl = normalizeChildLists(li);
      var count = extractCountBadge(li);

      // Build clean row header wrapper without touching <a> or child <ul>
      var row = document.createElement("div");
      row.className = "tsm-tree-row";

      var anchor = null;
      var textNodes = [];
      for (var c = 0; c < li.childNodes.length; c++) {
        var ch = li.childNodes[c];
        if (ch === childUl) continue;
        if (ch.tagName === "A") anchor = ch;
        else if (ch.nodeType === 3 && ch.nodeValue.trim() !== "") textNodes.push(ch);
      }

      if (childUl) {
        branchCount++;
        li.classList.add("tsm-tree-branch");
        var shouldCollapse = depth >= startCollapsedDepth;
        li.setAttribute("data-collapsed", shouldCollapse ? "true" : "false");

        var toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "tsm-tree-toggle";
        toggle.setAttribute("aria-expanded", shouldCollapse ? "false" : "true");
        toggle.setAttribute("title", "Expand / Collapse");
        toggle.innerHTML = '<span class="tsm-chevron" aria-hidden="true"></span>';

        row.appendChild(toggle);
        if (anchor) {
          anchor.classList.add("tsm-tree-branch-link");
          row.appendChild(anchor);
        } else {
          textNodes.forEach(function (tn) { row.appendChild(tn); });
        }

        if (count !== null) {
          var badge = document.createElement("span");
          badge.className = "tsm-tree-count";
          badge.textContent = count;
          row.appendChild(badge);
        }

        var directKids = childUl.children.length;
        var subBadge = document.createElement("span");
        subBadge.className = "tsm-tree-subcount";
        subBadge.textContent = directKids + " sub";
        row.appendChild(subBadge);

        li.insertBefore(row, childUl);

        toggle.addEventListener("click", function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          var collapsed = li.getAttribute("data-collapsed") === "true";
          li.setAttribute("data-collapsed", collapsed ? "false" : "true");
          toggle.setAttribute("aria-expanded", collapsed ? "true" : "false");
        });

        // Clicking branch label also expands if currently collapsed (better UX than losing tree position immediately)
        if (anchor && depth >= startCollapsedDepth) {
          anchor.addEventListener("click", function (ev) {
            if (li.getAttribute("data-collapsed") === "true" && !ev.ctrlKey && !ev.metaKey && !ev.shiftKey) {
              ev.preventDefault();
              li.setAttribute("data-collapsed", "false");
              toggle.setAttribute("aria-expanded", "true");
            }
          });
        }

        allBranchNodes.push({ li: li, toggle: toggle, depth: depth });
        enhanceList(childUl, depth + 1, startCollapsedDepth, allBranchNodes);
      } else {
        leafCount++;
        li.classList.add("tsm-tree-leaf");
        var dot = document.createElement("span");
        dot.className = "tsm-tree-dot";
        dot.setAttribute("aria-hidden", "true");
        row.appendChild(dot);

        if (anchor) {
          anchor.classList.add("tsm-tree-leaf-link");
          row.appendChild(anchor);
        } else {
          textNodes.forEach(function (tn) { row.appendChild(tn); });
        }

        if (count !== null) {
          var lbadge = document.createElement("span");
          lbadge.className = "tsm-tree-count tsm-tree-count-leaf";
          lbadge.textContent = count;
          row.appendChild(lbadge);
        }
        li.appendChild(row);
      }
    });

    if (leafCount > 4 && branchCount === 0) {
      ul.classList.add("tsm-tree-leaf-grid");
    }
  }

  function applyFilter(rootUl, query, allBranches) {
    var q = (query || "").trim().toLowerCase();
    var allLis = rootUl.querySelectorAll("li");

    if (!q) {
      for (var i = 0; i < allLis.length; i++) {
        allLis[i].classList.remove("tsm-hidden", "tsm-match");
      }
      // Restore default collapsed state
      allBranches.forEach(function (b) {
        var col = b.depth >= b.startCollapsedDepth;
        b.li.setAttribute("data-collapsed", col ? "true" : "false");
        b.toggle.setAttribute("aria-expanded", col ? "false" : "true");
      });
      return null;
    }

    var matchCount = 0;
    function walk(li) {
      var row = null;
      var childUl = null;
      for (var c = 0; c < li.children.length; c++) {
        if (li.children[c].classList.contains("tsm-tree-row")) row = li.children[c];
        if (li.children[c].tagName === "UL") childUl = li.children[c];
      }
      var link = row ? row.querySelector("a") : null;
      var label = link ? link.textContent.trim().toLowerCase() : (row ? row.textContent.trim().toLowerCase() : "");
      var selfMatch = label.indexOf(q) !== -1;

      var childHasMatch = false;
      if (childUl) {
        for (var k = 0; k < childUl.children.length; k++) {
          if (childUl.children[k].tagName === "LI") {
            if (walk(childUl.children[k])) {
              childHasMatch = true;
            }
          }
        }
      }

      if (selfMatch) matchCount++;

      if (selfMatch || childHasMatch) {
        li.classList.remove("tsm-hidden");
        li.classList.toggle("tsm-match", selfMatch);
        if (childUl) {
          var tgl = row ? row.querySelector(".tsm-tree-toggle") : null;
          // If branch matched itself and no children matched, show all its children
          if (selfMatch && !childHasMatch) {
            var descendants = childUl.querySelectorAll("li");
            for (var d = 0; d < descendants.length; d++) {
              descendants[d].classList.remove("tsm-hidden");
            }
          }
          li.setAttribute("data-collapsed", "false");
          if (tgl) tgl.setAttribute("aria-expanded", "true");
        }
        return true;
      } else {
        li.classList.add("tsm-hidden");
        li.classList.remove("tsm-match");
        return false;
      }
    }

    for (var j = 0; j < rootUl.children.length; j++) {
      if (rootUl.children[j].tagName === "LI") {
        walk(rootUl.children[j]);
      }
    }
    return matchCount;
  }

  onReady(function () {
    if (!isSubjectIndexPage()) return;

    var menu = document.querySelector(".ep_view_menu");
    if (!menu) return;

    var rootUl = null;
    for (var i = 0; i < menu.children.length; i++) {
      if (menu.children[i].tagName === "UL") {
        rootUl = menu.children[i];
        break;
      }
    }
    if (!rootUl) return;

    // Detect if rootUl has a single wrapper root (e.g. "Sears List of Subject Headings") or multiple roots (e.g. DDC 000..900)
    var topLis = [];
    for (var j = 0; j < rootUl.children.length; j++) {
      if (rootUl.children[j].tagName === "LI") topLis.push(rootUl.children[j]);
    }
    var startCollapsedDepth = (topLis.length === 1) ? 1 : 0;

    var allBranchNodes = [];
    enhanceList(rootUl, 0, startCollapsedDepth, allBranchNodes);
    allBranchNodes.forEach(function (b) { b.startCollapsedDepth = startCollapsedDepth; });

    menu.classList.add("tsm-tree-enhanced");

    // Insert clean control bar above tree
    var bar = document.createElement("div");
    bar.className = "tsm-tree-toolbar";
    bar.innerHTML =
      '<div class="tsm-tree-search-wrap">' +
        '<input type="search" id="tsm-tree-filter" class="tsm-tree-input" placeholder="Filter subject (mis. fish, management, islam, covid)..." aria-label="Filter subject" />' +
        '<span class="tsm-tree-match-info" id="tsm-tree-match-info"></span>' +
      '</div>' +
      '<div class="tsm-tree-actions">' +
        '<button type="button" class="tsm-btn tsm-btn-secondary" id="tsm-expand-all">Expand All</button>' +
        '<button type="button" class="tsm-btn tsm-btn-secondary" id="tsm-collapse-all">Collapse All</button>' +
        '<a class="tsm-btn tsm-btn-primary" href="' + getMapUrl() + '">' +
          '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="6" cy="12" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><line x1="8.7" y1="10.7" x2="15.3" y2="7.3"/><line x1="8.7" y1="13.3" x2="15.3" y2="16.7"/></svg>' +
          'Teliksandi Subject Map (VOSviewer)' +
        '</a>' +
      '</div>';

    var intro = menu.querySelector(".ep_view_intro");
    if (intro && intro.nextSibling) {
      menu.insertBefore(bar, intro.nextSibling);
    } else {
      menu.insertBefore(bar, rootUl);
    }

    var filterInput = document.getElementById("tsm-tree-filter");
    var matchInfo   = document.getElementById("tsm-tree-match-info");
    var btnExpand   = document.getElementById("tsm-expand-all");
    var btnCollapse = document.getElementById("tsm-collapse-all");

    var timer = null;
    filterInput.addEventListener("input", function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        var matched = applyFilter(rootUl, filterInput.value, allBranchNodes);
        if (matched === null) {
          matchInfo.textContent = "";
        } else {
          matchInfo.textContent = matched + " match" + (matched === 1 ? "" : "es");
        }
      }, 160);
    });

    btnExpand.addEventListener("click", function () {
      allBranchNodes.forEach(function (b) {
        b.li.classList.remove("tsm-hidden");
        b.li.setAttribute("data-collapsed", "false");
        b.toggle.setAttribute("aria-expanded", "true");
      });
    });

    btnCollapse.addEventListener("click", function () {
      filterInput.value = "";
      matchInfo.textContent = "";
      applyFilter(rootUl, "", allBranchNodes);
    });
  });
})();
