const timerElement = document.getElementById("timer");
const statusElement = document.getElementById("status");
const startButton = document.getElementById("start");
const pauseButton = document.getElementById("pause");
const resetButton = document.getElementById("reset");
const completedElement = document.getElementById("completed");
const modeButtons = document.querySelectorAll(".mode");

const defaultSettings = {
  focus: 25,
  short: 5,
  long: 15
};

const modeNames = {
  focus: "Фокус",
  short: "Короткий перерыв",
  long: "Длинный перерыв"
};

let settings = loadSettings();
let currentMode = "focus";
let remainingSeconds = settings[currentMode] * 60;
let timerId = null;
let isRunning = false;
let completedToday = loadCompletedToday();

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem("pomodoroSettings"));

    if (!saved) {
      return { ...defaultSettings };
    }

    return {
      focus: validateMinutes(saved.focus, defaultSettings.focus),
      short: validateMinutes(saved.short, defaultSettings.short),
      long: validateMinutes(saved.long, defaultSettings.long)
    };
  } catch (error) {
    console.warn("Настройки повреждены, используются значения по умолчанию");
    return { ...defaultSettings };
  }
}

function validateMinutes(value, fallback) {
  const minutes = Number(value);

  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 180) {
    return fallback;
  }

  return minutes;
}

function saveSettings() {
  localStorage.setItem("pomodoroSettings", JSON.stringify(settings));
}

function loadCompletedToday() {
  const today = new Date().toDateString();
  const saved = JSON.parse(localStorage.getItem("pomodoroStats"));

  if (!saved || saved.date !== today) {
    return 0;
  }

  return Number(saved.completed) || 0;
}

function saveCompletedToday() {
  const today = new Date().toDateString();

  localStorage.setItem(
    "pomodoroStats",
    JSON.stringify({
      date: today,
      completed: completedToday
    })
  );
}

function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function updateTimer() {
  timerElement.textContent = formatTime(remainingSeconds);
}

function updateStatus(text) {
  statusElement.textContent = text;
}

function startTimer() {
  if (isRunning) {
    return;
  }

  if (remainingSeconds <= 0) {
    resetTimer();
  }

  isRunning = true;
  updateStatus(`${modeNames[currentMode]} идёт`);

  timerId = setInterval(() => {
    remainingSeconds--;
    updateTimer();

    if (remainingSeconds <= 0) {
      stopTimer();
      completeSession();
    }
  }, 1000);
}

function pauseTimer() {
  if (!isRunning) {
    return;
  }

  clearInterval(timerId);
  isRunning = false;
  updateStatus("Пауза");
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
    return;
  }

  completedToday++;
  completedElement.textContent = completedToday;
  saveCompletedToday();

  updateStatus("Фокус-сессия завершена");
  playBeep();
}

function playBeep() {
  try {
    const audioContext = new AudioContext();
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

completedElement.textContent = completedToday;
updateTimer();
updateStatus(`${modeNames[currentMode]} готов`);
