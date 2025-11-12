// To‑Do list with LocalStorage, editing, drag & drop reordering, filters.
// Storage key:
const STORAGE_KEY = 'soloLeveling_todos_v1';

// In-memory list of tasks
let tasks = [];
let filter = 'all'; // all | active | completed

// Elements
const els = {
  input: document.getElementById('new-task-input'),
  addBtn: document.getElementById('add-task-btn'),
  list: document.getElementById('task-list'),
  filters: document.querySelectorAll('.filter-btn'),
  clearCompleted: document.getElementById('clear-completed'),
  clearAll: document.getElementById('clear-all'),
  itemsLeft: document.getElementById('items-left')
};

// Utility: save & load
function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}
function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    tasks = raw ? JSON.parse(raw) : [];
  } catch (e) {
    tasks = [];
  }
}

// Create task object
function makeTask(text) {
  return {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2,8),
    text: text.trim(),
    completed: false,
    createdAt: Date.now()
  };
}

// Render list based on filter
function render() {
  els.list.innerHTML = '';
  const visible = tasks.filter(t => {
    if (filter === 'all') return true;
    if (filter === 'active') return !t.completed;
    if (filter === 'completed') return t.completed;
  });

  visible.forEach((task, index) => {
    const li = document.createElement('li');
    li.className = 'task';
    li.setAttribute('draggable', 'true');
    li.dataset.id = task.id;

    // drag events
    li.addEventListener('dragstart', onDragStart);
    li.addEventListener('dragend', onDragEnd);
    li.addEventListener('dragover', onDragOver);
    li.addEventListener('drop', onDrop);

    const cb = document.createElement('button');
    cb.className = 'checkbox' + (task.completed ? ' checked' : '');
    cb.setAttribute('aria-pressed', String(task.completed));
    cb.title = task.completed ? 'Mark as active' : 'Mark as completed';
    cb.innerHTML = task.completed ? '✓' : '';
    cb.addEventListener('click', () => toggleComplete(task.id));

    const content = document.createElement('div');
    content.className = 'content' + (task.completed ? ' completed' : '');
    content.textContent = task.text;
    content.title = 'Double-click to edit';
    // editing
    content.addEventListener('dblclick', () => startEdit(task.id, content));

    // actions
    const actions = document.createElement('div');
    actions.className = 'actions';

    const editBtn = document.createElement('button');
    editBtn.className = 'icon-btn';
    editBtn.title = 'Edit';
    editBtn.textContent = '✎';
    editBtn.addEventListener('click', () => startEdit(task.id, content));

    const delBtn = document.createElement('button');
    delBtn.className = 'icon-btn';
    delBtn.title = 'Delete';
    delBtn.textContent = '🗑';
    delBtn.addEventListener('click', () => removeTask(task.id));

    actions.appendChild(editBtn);
    actions.appendChild(delBtn);

    li.appendChild(cb);
    li.appendChild(content);
    li.appendChild(actions);

    els.list.appendChild(li);
  });

  updateItemsLeft();
}

// Add new task (from input)
function addTaskFromInput() {
  const text = els.input.value || '';
  if (!text.trim()) return;
  const t = makeTask(text);
  tasks.unshift(t); // newest on top
  els.input.value = '';
  save();
  render();
}

// Toggle complete
function toggleComplete(id) {
  const t = tasks.find(x => x.id === id);
  if (!t) return;
  t.completed = !t.completed;
  save();
  render();
}

// Remove task
function removeTask(id) {
  tasks = tasks.filter(t => t.id !== id);
  save();
  render();
}

// Clear completed
function clearCompleted() {
  tasks = tasks.filter(t => !t.completed);
  save();
  render();
}

// Clear all (confirmation)
function clearAll() {
  if (!confirm('Clear all tasks?')) return;
  tasks = [];
  save();
  render();
}

// Editing inline
function startEdit(id, contentEl) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;

  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'edit-input';
  input.value = task.text;
  contentEl.replaceWith(input);
  input.focus();
  // move caret to end
  input.setSelectionRange(input.value.length, input.value.length);

  function finish(saveEdit) {
    if (saveEdit) {
      const v = input.value.trim();
      if (v) {
        task.text = v;
      } else {
        // delete if emptied
        tasks = tasks.filter(t => t.id !== id);
      }
      save();
    }
    // replace back with content div
    const div = document.createElement('div');
    div.className = 'content' + (task.completed ? ' completed' : '');
    div.textContent = task.text;
    div.addEventListener('dblclick', () => startEdit(id, div));
    input.replaceWith(div);
    render(); // re-render to restore event handlers and ordering
  }

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') finish(true);
    if (e.key === 'Escape') finish(false);
  });
  input.addEventListener('blur', () => finish(true));
}

// Items left
function updateItemsLeft() {
  const left = tasks.filter(t => !t.completed).length;
  els.itemsLeft.textContent = `${left} item${left !== 1 ? 's' : ''} left`;
}

// Filters
function setFilter(newFilter) {
  filter = newFilter;
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.filter === filter);
    btn.setAttribute('aria-checked', btn.dataset.filter === filter ? 'true' : 'false');
  });
  render();
}

// Drag & drop reordering (HTML5)
let dragSrcId = null;

function onDragStart(e) {
  this.classList.add('dragging');
  dragSrcId = this.dataset.id;
  e.dataTransfer.effectAllowed = 'move';
  try { e.dataTransfer.setData('text/plain', dragSrcId); } catch (err) {}
}
function onDragEnd() {
  this.classList.remove('dragging');
  dragSrcId = null;
}
function onDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
}
function onDrop(e) {
  e.preventDefault();
  const targetId = this.dataset.id;
  const sourceId = dragSrcId || e.dataTransfer.getData('text/plain');
  if (!sourceId || !targetId || sourceId === targetId) return;

  // reorder tasks: move source before target
  const srcIndex = tasks.findIndex(t => t.id === sourceId);
  const tgtIndex = tasks.findIndex(t => t.id === targetId);
  if (srcIndex < 0 || tgtIndex < 0) return;

  const [srcTask] = tasks.splice(srcIndex, 1);
  // insert at tgtIndex (if dragging downwards, after removal the index may change)
  tasks.splice(tgtIndex, 0, srcTask);
  save();
  render();
}

// Initialize events
function init() {
  load();
  render();

  els.addBtn.addEventListener('click', addTaskFromInput);
  els.input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') addTaskFromInput();
  });

  els.filters.forEach(btn => {
    btn.addEventListener('click', () => setFilter(btn.dataset.filter));
  });

  els.clearCompleted.addEventListener('click', clearCompleted);
  els.clearAll.addEventListener('click', clearAll);

  // keyboard shortcut: Ctrl/Cmd+K to focus input
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      els.input.focus();
    }
  });
}

// Start
init();