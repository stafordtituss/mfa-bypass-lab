'use strict';
// Shared helpers for the demos: a step strip that lights up, big captions,
// and small artifact chips. Kept tiny and dependency-free on purpose.

// Build a horizontal step strip inside `el` from an array of short labels.
// Returns a controller with .active(i), .done(i), .fail(i,label?), .reset().
function makeSteps(el, labels) {
  el.classList.add('steps-strip');
  el.innerHTML = labels.map((l, i) =>
    (i ? '<span class="steps-arrow">&rarr;</span>' : '') +
    `<span class="step pending" data-i="${i}"><b>${i + 1}</b><span class="step-label">${l}</span></span>`
  ).join('');
  const nodes = [...el.querySelectorAll('.step')];
  const set = (i, cls) => { const n = nodes[i]; if (!n) return; n.classList.remove('pending','active','done','bad'); n.classList.add(cls); };
  return {
    active: (i) => { set(i, 'active'); },
    done: (i, label) => { set(i, 'done'); if (label) nodes[i].querySelector('.step-label').textContent = label; },
    fail: (i, label) => { set(i, 'bad'); if (label) nodes[i].querySelector('.step-label').textContent = label; },
    label: (i, label) => { if (nodes[i]) nodes[i].querySelector('.step-label').textContent = label; },
    reset: () => nodes.forEach((n, i) => set(i, 'pending')),
  };
}

// Set the big "what just happened" caption. kind: 'ok' | 'bad' | 'info'.
function setCaption(el, html, kind) {
  el.className = 'caption ' + (kind || 'info');
  const icon = kind === 'ok' ? '✓' : kind === 'bad' ? '✕' : '→';
  el.innerHTML = '<span class="caption-icon">' + icon + '</span><span>' + html + '</span>';
}

// Make an artifact chip (token, number, refresh token) land in a container
// with a brief highlight so the move is visible on camera.
function dropChip(container, label, value, kind) {
  container.innerHTML = '<span class="chip ' + (kind || '') + '"><span class="chip-k">' + label + '</span>' +
    '<span class="chip-v">' + value + '</span></span>';
  const chip = container.firstChild;
  chip.classList.add('chip-land');
  setTimeout(() => chip.classList.remove('chip-land'), 900);
  return chip;
}
