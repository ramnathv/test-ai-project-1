// Task list feature. Renders into <section id="tasks">.
// Click a task to make it current; each focus session that runs to 0:00
// (the `focus-complete` event from timer.js) adds a 🍅 to the current task.
// State is kept in localStorage.

const root = document.getElementById('tasks');
const STORAGE_KEY = 'focusBoard.tasks';

// tasks: [{ id, text, done, poms }]
// currentId: id of the task receiving 🍅s, or null
let state = load();

root.innerHTML = `
  <h2 id="tasks-heading">Tasks</h2>
  <form class="task-form">
    <label for="task-input" class="visually-hidden">New task</label>
    <input id="task-input" type="text" placeholder="What are you working on?" autocomplete="off" required>
    <button type="submit">Add</button>
  </form>
  <p class="task-hint"></p>
  <ul class="task-list"></ul>
`;

const form = root.querySelector('.task-form');
const input = root.querySelector('#task-input');
const hint = root.querySelector('.task-hint');
const list = root.querySelector('.task-list');

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  state.tasks.push({ id: crypto.randomUUID(), text, done: false, poms: 0 });
  input.value = '';
  commit();
});

list.addEventListener('click', (event) => {
  const item = event.target.closest('[data-id]');
  if (!item) return;
  const id = item.dataset.id;
  const task = state.tasks.find((t) => t.id === id);
  const action = event.target.closest('[data-action]')?.dataset.action;

  if (action === 'toggle-done') {
    task.done = !task.done;
    if (task.done && state.currentId === id) state.currentId = null;
  } else if (action === 'delete') {
    state.tasks = state.tasks.filter((t) => t.id !== id);
    if (state.currentId === id) state.currentId = null;
  } else if (action === 'select' && !task.done) {
    state.currentId = state.currentId === id ? null : id;
  } else {
    return;
  }
  commit();
});

document.addEventListener('focus-complete', () => {
  const task = state.tasks.find((t) => t.id === state.currentId);
  if (!task) return;
  task.poms += 1;
  commit();
});

render();

function commit() {
  save();
  render();
}

function render() {
  hint.textContent = state.tasks.length === 0
    ? 'No tasks yet.'
    : state.currentId
      ? ''
      : 'Click a task to make it current. Finished focus sessions add a 🍅 to it.';
  hint.hidden = hint.textContent === '';

  list.replaceChildren(...state.tasks.map(renderTask));
}

function renderTask(task) {
  const isCurrent = task.id === state.currentId;
  const li = document.createElement('li');
  li.className = 'task' + (task.done ? ' is-done' : '') + (isCurrent ? ' is-current' : '');
  li.dataset.id = task.id;

  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.checked = task.done;
  checkbox.dataset.action = 'toggle-done';
  checkbox.setAttribute('aria-label', `Mark "${task.text}" as done`);

  const select = document.createElement('button');
  select.type = 'button';
  select.className = 'task-text';
  select.dataset.action = 'select';
  select.textContent = task.text;
  select.disabled = task.done;
  select.setAttribute('aria-pressed', String(isCurrent));
  select.title = isCurrent ? 'Current task (click to unselect)' : 'Make this the current task';

  const poms = document.createElement('span');
  poms.className = 'task-poms';
  poms.textContent = task.poms ? `🍅 ${task.poms}` : '';
  poms.setAttribute('aria-label', `${task.poms} pomodoros`);

  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'task-delete';
  del.dataset.action = 'delete';
  del.textContent = '×';
  del.setAttribute('aria-label', `Delete "${task.text}"`);

  li.append(checkbox, select, poms, del);
  return li;
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.tasks)) {
      const tasks = saved.tasks.filter((t) => t && typeof t.id === 'string' && typeof t.text === 'string');
      const currentId = tasks.some((t) => t.id === saved.currentId && !t.done) ? saved.currentId : null;
      return {
        tasks: tasks.map((t) => ({ id: t.id, text: t.text, done: !!t.done, poms: Number(t.poms) || 0 })),
        currentId,
      };
    }
  } catch {
    // Ignore corrupt storage and start fresh.
  }
  return { tasks: [], currentId: null };
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
