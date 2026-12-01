// ===== Элементы =====
const timerElement = document.getElementById("timer");
const statusElement = document.getElementById("status");
const startButton = document.getElementById("start");
const pauseButton = document.getElementById("pause");
const resetButton = document.getElementById("reset");
const completedElement = document.getElementById("completed");
const goalViewElement = document.getElementById("goalView");
const progressFillElement = document.getElementById("progressFill");
const modeButtons = document.querySelectorAll(".mode");

const focusInput = document.getElementById("focusMinutes");
const shortInput = document.getElementById("shortMinutes");
const longInput = document.getElementById("longMinutes");
const goalInput = document.getElementById("dailyGoal");
const saveSettingsButton = document.getElementById("saveSettings");
const settingsMessage = document.getElementById("settingsMessage");

// Необязательные элементы статистики (появятся на следующем шаге)
const weekStatsElement = document.getElementById("weekStats");
const streakElement = document.getElementById("streak");

// ===== Данные =====
const defaultSettings = { focus: 25, short: 5, long: 15 };
const defaultGoal = 4;

const modeNames = {
  focus: "Фокус",
  short: "Короткий перерыв",
  long: "Длинный перерыв"
};

let settings = loadSettings();
let dailyGoal = loadDailyGoal();
let history = loadHistory();
let currentMode = "focus";
let remainingSeconds = settings[currentMode] * 60;
let timerId = null;
let isRunning = false;
let endTime = null;

// ===== Дата =====
function getDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getCompletedToday() {
  return history[getDateKey()] || 0;
}

// ===== Загрузка и сохранение =====
function validateMinutes(value, fallback, max = 180) {
  const minutes = Number(value);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > max) {
    return fallback;
  }
  return minutes;
}

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem("pomodoroSettings"));
    if (!saved) return { ...defaultSettings };
    return {
      focus: validateMinutes(saved.focus, defaultSettings.focus, 180),
      short: validateMinutes(saved.short, defaultSettings.short, 60),
      long: validateMinutes(saved.long, defaultSettings.long, 90)
    };
  } catch (error) {
    console.warn("Настройки повреждены, используются значения по умолчанию");
    return { ...defaultSettings };
  }
}

function saveSettings() {
  localStorage.setItem("pomodoroSettings", JSON.stringify(settings));
}

function loadDailyGoal() {
  const saved = Number(localStorage.getItem("pomodoroDailyGoal"));
  if (!Number.isInteger(saved) || saved < 1 || saved > 20) {
    return defaultGoal;
  }
  return saved;
}

function loadHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem("pomodoroHistory"));
    if (saved && typeof saved === "object" && !Array.isArray(saved)) {
      return saved;
    }
  } catch (error) {
    console.warn("История повреждена, начинаем заново");
  }

  // Перенос старого счётчика за сегодня, если он есть
  const result = {};
  try {
    const old = JSON.parse(localStorage.getItem("pomodoroStats"));
    if (old && old.date === new Date().toDateString()) {
      result[getDateKey()] = Number(old.completed) || 0;
    }
  } catch (error) {
    // игнорируем
  }
  return result;
}

function saveHistory() {
  localStorage.setItem("pomodoroHistory", JSON.stringify(history));
}

// ===== Отображение =====
function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function updateTimer() {
  timerElement.textContent = formatTime(remainingSeconds);
  document.title = isRunning
    ? `${formatTime(remainingSeconds)} - Pomodoro Focus`
    : "Pomodoro Focus";
}

function updateStatus(text) {
  statusElement.textContent = text;
}

function updateGoalProgress() {
  const done = getCompletedToday();
  completedElement.textContent = done;

  if (goalViewElement) {
    goalViewElement.textContent = dailyGoal;
  }

  if (progressFillElement) {
    const percent = Math.min(100, (done / dailyGoal) * 100);
    progressFillElement.style.width = percent + "%";
  }
}

function getWeekTotal() {
  let total = 0;
  for (let i = 0; i < 7; i++) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    total += history[getDateKey(date)] || 0;
  }
  return total;
}

function getStreak() {
  let streak = 0;
  const date = new Date();

  if (!history[getDateKey(date)]) {
    date.setDate(date.getDate() - 1);
  }

  while (history[getDateKey(date)] > 0) {
    streak++;
    date.setDate(date.getDate() - 1);
  }
  return streak;
}

function updateStats() {
  if (weekStatsElement) {
    weekStatsElement.textContent = getWeekTotal();
  }
  if (streakElement) {
    streakElement.textContent = getStreak();
  }
}

function refreshAll() {
  updateGoalProgress();
  updateStats();
}

// ===== Таймер =====
function tick() {
  remainingSeconds = Math.max(0, Math.round((endTime - Date.now()) / 1000));
  updateTimer();

  if (remainingSeconds <= 0) {
    stopTimer();
    completeSession();
  }
}

function startTimer() {
  if (isRunning) return;

  if (remainingSeconds <= 0) {
    remainingSeconds = settings[currentMode] * 60;
  }

  isRunning = true;
  endTime = Date.now() + remainingSeconds * 1000;
  updateStatus(`${modeNames[currentMode]} идёт`);
  timerId = setInterval(tick, 500);
  updateTimer();
}

function pauseTimer() {
  if (!isRunning) return;

  clearInterval(timerId);
  isRunning = false;
  updateStatus("Пауза");
  updateTimer();
}

function stopTimer() {
  clearInterval(timerId);
  isRunning = false;
}

function resetTimer() {
  stopTimer();
  remainingSeconds = settings[currentMode] * 60;
  updateTimer();
  updateStatus(`${modeNames[currentMode]} готов`);
}

function completeSession() {
  if (currentMode !== "focus") {
    updateStatus("Перерыв завершён");
    playBeep();
    showNotification("Перерыв завершён", "Пора вернуться к работе.");
    return;
  }

  const key = getDateKey();
  history[key] = (history[key] || 0) + 1;
  saveHistory();
  refreshAll();

  updateStatus("Фокус-сессия завершена");
  playBeep();

  const done = getCompletedToday();
  showNotification(
    "Pomodoro завершён",
    `Ты завершил ${done} из ${dailyGoal} Pomodoro сегодня.`
  );
}

// ===== Звук =====
function playBeep() {
  try {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.type = "sine";
    oscillator.frequency.value = 880;
    gain.gain.value = 0.2;

    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.5);
  } catch (error) {
    console.warn("Не удалось воспроизвести звук:", error);
  }
}

// ===== Уведомления =====
function createNotification(title, body) {
  try {
    new Notification(title, { body });
  } catch (error) {
    console.warn("Не удалось показать уведомление:", error);
  }
}

function showNotification(title, body) {
  if (!("Notification" in window)) return;

  if (Notification.permission === "granted") {
    createNotification(title, body);
    return;
  }

  if (Notification.permission !== "denied") {
    Notification.requestPermission().then(permission => {
      if (permission === "granted") {
        createNotification(title, body);
      }
    });
  }
}

// ===== Настройки =====
function showSettingsMessage(text, type) {
  settingsMessage.textContent = text;
  settingsMessage.className = type;
}

function saveUserSettings() {
  const focus = Number(focusInput.value);
  const short = Number(shortInput.value);
  const long = Number(longInput.value);
  const goal = Number(goalInput.value);

  if (
    !Number.isInteger(focus) ||
    !Number.isInteger(short) ||
    !Number.isInteger(long) ||
    !Number.isInteger(goal)
  ) {
    showSettingsMessage("Введите целые числа", "error");
    return;
  }

  if (focus < 1 || focus > 180) {
    showSettingsMessage("Фокус должен быть от 1 до 180 минут", "error");
    return;
  }

  if (short < 1 || short > 60) {
    showSettingsMessage("Короткий перерыв должен быть от 1 до 60 минут", "error");
    return;
  }

  if (long < 1 || long > 90) {
    showSettingsMessage("Длинный перерыв должен быть от 1 до 90 минут", "error");
    return;
  }

  if (goal < 1 || goal > 20) {
    showSettingsMessage("Цель на день должна быть от 1 до 20 Pomodoro", "error");
    return;
  }

  settings.focus = focus;
  settings.short = short;
  settings.long = long;
  dailyGoal = goal;

  saveSettings();
  localStorage.setItem("pomodoroDailyGoal", dailyGoal);

  if (!isRunning) {
    remainingSeconds = settings[currentMode] * 60;
    updateTimer();
  }

  refreshAll();
  showSettingsMessage("Настройки сохранены", "success");
}

// ===== События =====
modeButtons.forEach(button => {
  button.addEventListener("click", () => {
    modeButtons.forEach(item => item.classList.remove("active"));
    button.classList.add("active");

    currentMode = button.dataset.mode;
    resetTimer();
  });
});

startButton.addEventListener("click", startTimer);
pauseButton.addEventListener("click", pauseTimer);
resetButton.addEventListener("click", resetTimer);
saveSettingsButton.addEventListener("click", saveUserSettings);

// ===== Запуск =====
focusInput.value = settings.focus;
shortInput.value = settings.short;
longInput.value = settings.long;
goalInput.value = dailyGoal;

updateTimer();
updateStatus(`${modeNames[currentMode]} готов`);
refreshAll();
