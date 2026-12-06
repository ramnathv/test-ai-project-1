// Timer feature (Pomodoro). Renders into <section id="timer">.
// 25-minute focus and 5-minute break, alternating automatically.
// State is kept in localStorage so a reload resumes where it left off.

const root = document.getElementById('timer');

const DURATIONS = { focus: 25 * 60 * 1000, break: 5 * 60 * 1000 };
const LABELS = { focus: 'Focus', break: 'Break' };
const STORAGE_KEY = 'focusBoard.timer';

// mode: 'focus' | 'break'
// endAt: timestamp (ms) when the running session ends, or null when paused
// remaining: ms left when paused
let state = load();
let tick = null;
let audio = null;

root.innerHTML = `
  <h2 id="timer-heading">Timer</h2>
  <p class="timer-mode" aria-live="polite"></p>
  <p class="timer-display" role="timer" aria-atomic="true"></p>
  <div class="timer-controls">
    <button type="button" data-action="toggle"></button>
    <button type="button" data-action="reset">Reset</button>
    <button type="button" data-action="skip">Skip</button>
  </div>
`;

const modeEl = root.querySelector('.timer-mode');
const displayEl = root.querySelector('.timer-display');
const toggleBtn = root.querySelector('[data-action="toggle"]');

root.querySelector('.timer-controls').addEventListener('click', (event) => {
  const action = event.target.dataset.action;
  if (action === 'toggle') isRunning() ? pause() : start();
  if (action === 'reset') reset();
  if (action === 'skip') switchMode(isRunning());
});

// Browsers only allow audio after a user gesture. Unlock on the first
// interaction anywhere, so a timer resumed after a reload can still beep.
for (const type of ['pointerdown', 'keydown']) {
  document.addEventListener(type, unlockAudio, { once: true });
}

let domLoaded = false;
document.addEventListener('DOMContentLoaded', () => { domLoaded = true; }, { once: true });

catchUp();
render();
if (isRunning()) startTicking();

function isRunning() {
  return state.endAt !== null;
}

function remainingMs() {
  return isRunning() ? Math.max(0, state.endAt - Date.now()) : state.remaining;
}

function start() {
  unlockAudio();
  state.endAt = Date.now() + state.remaining;
  save();
  startTicking();
  render();
}

function pause() {
  state.remaining = remainingMs();
  state.endAt = null;
  save();
  stopTicking();
  render();
}

function reset() {
  stopTicking();
  state = { mode: 'focus', endAt: null, remaining: DURATIONS.focus };
  save();
  render();
}

// Move to the other mode; keep running if `keepRunning`.
function switchMode(keepRunning, from = Date.now()) {
  state.mode = state.mode === 'focus' ? 'break' : 'focus';
  state.remaining = DURATIONS[state.mode];
  state.endAt = keepRunning ? from + state.remaining : null;
  if (!keepRunning) stopTicking();
  save();
  render();
}

// After a reload, skip over any sessions that finished while the page was closed.
function catchUp() {
  while (isRunning() && state.endAt <= Date.now()) {
    if (state.mode === 'focus') announceFocusComplete(state.endAt);
    switchMode(true, state.endAt);
  }
}

// Tell other features a focus session ran to 0:00 (not on Skip or Reset).
// Listen with: document.addEventListener('focus-complete', (e) => e.detail.endedAt)
// Sessions caught up on at load are announced on DOMContentLoaded, which fires
// after every module script has run, so later modules have their listeners.
// (Module scripts run while readyState is already 'interactive', so readyState
// can't tell us this; the flag below does.)
function announceFocusComplete(endedAt) {
  const send = () =>
    document.dispatchEvent(new CustomEvent('focus-complete', { detail: { endedAt } }));
  if (domLoaded) send();
  else document.addEventListener('DOMContentLoaded', send, { once: true });
}

function startTicking() {
  stopTicking();
  tick = setInterval(() => {
    if (remainingMs() === 0) {
      beep();
      if (state.mode === 'focus') announceFocusComplete(state.endAt);
      switchMode(true);
    }
    render();
  }, 250);
}

function stopTicking() {
  clearInterval(tick);
  tick = null;
}

function render() {
  const totalSeconds = Math.ceil(remainingMs() / 1000);
  const mm = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const ss = String(totalSeconds % 60).padStart(2, '0');
  root.dataset.mode = state.mode;
  modeEl.textContent = LABELS[state.mode];
  displayEl.textContent = `${mm}:${ss}`;
  toggleBtn.textContent = isRunning() ? 'Pause' : 'Start';
}

function unlockAudio() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!audio && Ctx) audio = new Ctx();
  audio?.resume();
}

function beep() {
  // Without a prior user gesture the context can't play; stay silent.
  if (!audio || audio.state !== 'running') return;
  const now = audio.currentTime;
  [0, 0.3, 0.6].forEach((offset) => {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.2, now + offset);
    gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.25);
    osc.connect(gain).connect(audio.destination);
    osc.start(now + offset);
    osc.stop(now + offset + 0.25);
  });
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && DURATIONS[saved.mode] && typeof saved.remaining === 'number') {
      return { mode: saved.mode, endAt: saved.endAt ?? null, remaining: saved.remaining };
    }
  } catch {
    // Ignore corrupt storage and start fresh.
  }
  return { mode: 'focus', endAt: null, remaining: DURATIONS.focus };
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
