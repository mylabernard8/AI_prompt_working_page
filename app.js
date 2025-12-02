// app.js — client side logic
// NOTE: this is a compact but complete implementation of
// drag, resize, add images, save/load boards to a Sinatra backend.

const canvas = document.getElementById('canvas');
const imageInput = document.getElementById('imageInput');
const boardsList = document.getElementById('boardsList');
const newBoardBtn = document.getElementById('newBoardBtn');
const saveBoardBtn = document.getElementById('saveBoardBtn');
const boardNameInput = document.getElementById('boardName');
const clearBtn = document.getElementById('clearBtn');
const fitBtn = document.getElementById('fitBtn');
const placeholder = document.getElementById('canvasPlaceholder');

let zIndexCounter = 1;
let selectedItem = null;

// Utilities
function makeId(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,8); }
function showPlaceholderIfEmpty(){
  placeholder.style.display = canvas.querySelectorAll('.board-item').length ? 'none' : 'flex';
}

// Create an item wrapper for an image dataURL
function createImageItem(dataURL, opts = {}) {
  const wrapper = document.createElement('div');
  wrapper.className = 'board-item';
  wrapper.dataset.id = opts.id || makeId();
  wrapper.style.left = (opts.x ?? 60) + 'px';
  wrapper.style.top = (opts.y ?? 60) + 'px';
  wrapper.style.width = (opts.w ?? 220) + 'px';
  wrapper.style.height = (opts.h ?? 'auto');
  wrapper.style.zIndex = (opts.z ?? ++zIndexCounter);

  const img = document.createElement('img');
  img.src = dataURL;
  img.draggable = false;
  wrapper.appendChild(img);

  // resize handle
  const handle = document.createElement('div');
  handle.className = 'resize-handle';
  wrapper.appendChild(handle);

  // attach events
  attachDragHandlers(wrapper, handle);
  canvas.appendChild(wrapper);
  selectItem(wrapper);

  // fit size if height is auto: wait for image load to adjust
  img.onload = () => {
    if (opts.w && opts.h) {
      wrapper.style.width = opts.w + 'px';
      wrapper.style.height = opts.h + 'px';
    } else {
      // set height proportional
      const naturalRatio = img.naturalHeight / img.naturalWidth;
      wrapper.style.width = (opts.w || 220) + 'px';
      wrapper.style.height = (parseFloat(wrapper.style.width) * naturalRatio) + 'px';
    }
    showPlaceholderIfEmpty();
  };

  return wrapper;
}

// Pointer (mouse/touch) drag + resize
function attachDragHandlers(wrapper, resizeHandle) {
  let mode = null; // 'drag' or 'resize'
  let startX, startY, startLeft, startTop, startW, startH;

  wrapper.addEventListener('pointerdown', (e) => {
    canvas.focus();
    e.preventDefault();
    if (e.target === resizeHandle) {
      mode = 'resize';
    } else {
      mode = 'drag';
      // bring to top on drag
      wrapper.style.zIndex = ++zIndexCounter;
    }
    startX = e.clientX; startY = e.clientY;
    startLeft = parseFloat(wrapper.style.left) || 0;
    startTop = parseFloat(wrapper.style.top) || 0;
    startW = wrapper.getBoundingClientRect().width;
    startH = wrapper.getBoundingClientRect().height;

    // selection
    selectItem(wrapper);

    wrapper.setPointerCapture(e.pointerId);
  });

  wrapper.addEventListener('pointermove', (e) => {
    if (!mode) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (mode === 'drag') {
      wrapper.style.left = (startLeft + dx) + 'px';
      wrapper.style.top = (startTop + dy) + 'px';
    } else if (mode === 'resize') {
      const newW = Math.max(40, startW + dx);
      const newH = Math.max(40, startH + dy);
      wrapper.style.width = newW + 'px';
      wrapper.style.height = newH + 'px';
    }
  });

  wrapper.addEventListener('pointerup', (e) => {
    mode = null;
    try { wrapper.releasePointerCapture(e.pointerId); } catch(e){}
  });

  // double-click to remove
  wrapper.addEventListener('dblclick', () => {
    if (confirm('Delete this item?')) {
      wrapper.remove();
      showPlaceholderIfEmpty();
    }
  });

  // click to select
  wrapper.addEventListener('click', (e) => {
    e.stopPropagation();
    selectItem(wrapper);
  });
}

function selectItem(el){
  if (selectedItem) selectedItem.classList.remove('selected');
  selectedItem = el;
  if (selectedItem) selectedItem.classList.add('selected');
}

// canvas deselect
canvas.addEventListener('click', () => {
  if (selectedItem) {
    selectedItem.classList.remove('selected');
    selectedItem = null;
  }
});

// keyboard delete
document.addEventListener('keydown', (e) => {
  if ((e.key === 'Delete' || e.key === 'Backspace') && selectedItem) {
    selectedItem.remove();
    selectedItem = null;
    showPlaceholderIfEmpty();
  }
});

// file input handler
imageInput.addEventListener('change', (ev) => {
  const files = Array.from(ev.target.files);
  files.forEach(file => {
    const reader = new FileReader();
    reader.onload = (e) => createImageItem(e.target.result);
    reader.readAsDataURL(file);
  });
  imageInput.value = '';
});

// drag & drop into canvas
canvas.addEventListener('dragover', (e) => {
  e.preventDefault();
});
canvas.addEventListener('drop', (e) => {
  e.preventDefault();
  const files = Array.from(e.dataTransfer.files || []);
  const items = Array.from(e.dataTransfer.items || []);
  if (files.length) {
    files.forEach(file => {
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (ev) => {
          // position at drop point
          const rect = canvas.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;
          const it = createImageItem(ev.target.result);
          it.style.left = (x - 50) + 'px';
          it.style.top = (y - 50) + 'px';
        };
        reader.readAsDataURL(file);
      }
    });
  } else {
    // maybe user dragged images from another tab as URLs - try get types
    for (const it of items) {
      if (it.kind === 'file') {
        it.getAsFile().then ? it.getAsFile().then(file => {}) : null;
      }
    }
  }
});

// New / Clear board
newBoardBtn.addEventListener('click', () => {
  if (confirm('Create a new blank board? Unsaved work will be lost.')) {
    clearBoard();
  }
});
clearBtn.addEventListener('click', () => {
  if (confirm('Clear all items from the board?')) {
    clearBoard();
  }
});
fitBtn.addEventListener('click', () => {
  // simple centering: move all items a bit so they're visible
  const items = canvas.querySelectorAll('.board-item');
  items.forEach((it, idx) => {
    it.style.left = (30 + idx*10) + 'px';
    it.style.top = (30 + idx*10) + 'px';
  });
});

function clearBoard(){
  const items = canvas.querySelectorAll('.board-item');
  items.forEach(i => i.remove());
  selectedItem = null;
  showPlaceholderIfEmpty();
}

// Save & load (server)
saveBoardBtn.addEventListener('click', async () => {
  const name = boardNameInput.value.trim() || 'Untitled';
  const payload = exportBoard(name);
  try {
    const resp = await fetch('/boards', {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify(payload)
    });
    if (!resp.ok) throw new Error('Save failed');
    alert('Saved!');
    await loadBoardsList();
  } catch (e) {
    alert('Save failed: ' + e.message);
  }
});

function exportBoard(name = 'Untitled'){
  const items = Array.from(canvas.querySelectorAll('.board-item'));
  const data = items.map(it => {
    const img = it.querySelector('img');
    const rect = it.getBoundingClientRect();
    const parentRect = canvas.getBoundingClientRect();
    return {
      id: it.dataset.id,
      src: img.src,
      x: parseFloat(it.style.left) || (rect.left - parentRect.left),
      y: parseFloat(it.style.top) || (rect.top - parentRect.top),
      w: rect.width,
      h: rect.height,
      z: parseInt(it.style.zIndex || 1, 10)
    };
  });
  return {
    name,
    createdAt: new Date().toISOString(),
    items: data
  };
}

async function loadBoardsList(){
  try {
    const resp = await fetch('/boards');
    if (!resp.ok) throw new Error('Failed to load');
    const boards = await resp.json();
    renderBoardsList(boards);
  } catch (e) {
    boardsList.innerHTML = `<p class="error">Unable to load saved boards.</p>`;
  }
}

function renderBoardsList(boards){
  boardsList.innerHTML = '';
  boards.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));
  boards.forEach(b => {
    const c = document.createElement('div');
    c.className = 'board-card';
    c.innerHTML = `
      <div>
        <div class="title">${escapeHtml(b.name || 'Untitled')}</div>
        <div class="meta"><small>${new Date(b.createdAt).toLocaleString()}</small></div>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px">
        <button data-id="${b.id}" class="open-btn">Open</button>
        <button data-id="${b.id}" class="delete-btn" title="Delete">✕</button>
      </div>
    `;
    boardsList.appendChild(c);
  });

  // wire buttons
  boardsList.querySelectorAll('.open-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const id = e.target.dataset.id;
      await openBoard(id);
    });
  });
  boardsList.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const id = e.target.dataset.id;
      if (!confirm('Delete saved board?')) return;
      try {
        const resp = await fetch('/boards/' + id, {method:'DELETE'});
        if (!resp.ok) throw new Error('delete failed');
        await loadBoardsList();
      } catch (err) {
        alert('Delete failed: ' + err.message);
      }
    });
  });
}

async function openBoard(id){
  try {
    const resp = await fetch('/boards/' + id);
    if (!resp.ok) throw new Error('Failed to load board');
    const board = await resp.json();
    // clear canvas
    clearBoard();
    // add items
    board.items.forEach(it => {
      const node = createImageItem(it.src, {id: it.id, x: it.x, y: it.y, w: it.w, h: it.h, z: it.z});
      node.style.left = it.x + 'px';
      node.style.top = it.y + 'px';
      node.style.width = it.w + 'px';
      node.style.height = it.h + 'px';
      node.style.zIndex = it.z || ++zIndexCounter;
    });
    boardNameInput.value = board.name || '';
  } catch (e) {
    alert('Open failed: ' + e.message);
  }
}

// escape helper
function escapeHtml(s){ return String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }

// initial load
loadBoardsList();
showPlaceholderIfEmpty();
