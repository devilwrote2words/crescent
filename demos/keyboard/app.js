(() => {
  "use strict";

  const BASE_PRICE = 390;
  const BASE_WEIGHT = 1420;
  const finishes = {
    graphite: { name: "Анодированный графит", price: 0 },
    silver: { name: "Серебристый алюминий", price: 45 },
    beige: { name: "Инженерный беж", price: 30 }
  };
  const keycaps = {
    mono: { name: "Industrial Mono", price: 0 },
    carbon: { name: "Stealth Carbon", price: 0 },
    dolch: { name: "Dolch Retro", price: 35 }
  };
  const switches = {
    linear: {
      type: "Linear", name: "Gateron Oil King", short: "Oil King", price: 0, weight: 0,
      force: 45, markerTravel: 2, sound: "Глухой, плотный thock",
      points: [[0, 20], [1, 32], [2, 45], [3, 54], [3.7, 63], [4, 76]],
      pulses: [[0, 1200, 180, .030, .24], [.008, 420, 95, .042, .12]],
      body: [135, 62, .046, .14]
    },
    tactile: {
      type: "Tactile", name: "Boba U4T", short: "Boba U4T", price: 0, weight: 5,
      force: 62, markerTravel: 1.55, sound: "Упругий двойной отклик",
      points: [[0, 24], [.8, 39], [1.55, 62], [1.9, 48], [2.4, 44], [3.4, 58], [4, 76]],
      pulses: [[0, 2700, 480, .016, .21], [.013, 1450, 260, .026, .30]],
      body: [220, 92, .038, .10]
    },
    clicky: {
      type: "Clicky", name: "Kailh Box Jade", short: "Box Jade", price: 15, weight: 8,
      force: 55, markerTravel: 1.45, sound: "Звонкий, сухой клик",
      points: [[0, 19], [.9, 34], [1.45, 55], [1.65, 33], [2.2, 35], [3.3, 50], [4, 70]],
      pulses: [[0, 7800, 2400, .011, .38], [.007, 5200, 1600, .010, .28], [.018, 2400, 500, .017, .14]],
      body: [330, 160, .022, .052]
    }
  };

  // Widths are measured in quarter-key units. All five rows are 16u wide.
  const layout = [
    [
      ["Escape", "Esc", 1, "", "accent"],
      ["Digit1", "1", 1, "!"], ["Digit2", "2", 1, "@"], ["Digit3", "3", 1, "#"], ["Digit4", "4", 1, "$"],
      ["Digit5", "5", 1, "%"], ["Digit6", "6", 1, "^"], ["Digit7", "7", 1, "&"], ["Digit8", "8", 1, "*"],
      ["Digit9", "9", 1, "("], ["Digit0", "0", 1, ")"], ["Minus", "-", 1, "_"], ["Equal", "=", 1, "+"],
      ["Backspace", "Backspace", 2, "", "mod"], ["Delete", "Del", 1, "", "mod"]
    ],
    [
      ["Tab", "Tab", 1.5, "", "mod"],
      ...Array.from("QWERTYUIOP", letter => ["Key" + letter, letter]),
      ["BracketLeft", "[", 1, "{"], ["BracketRight", "]", 1, "}"], ["Backslash", "\\", 1.5, "|"],
      ["PageUp", "PgUp", 1, "", "mod"]
    ],
    [
      ["CapsLock", "Caps", 1.75, "", "mod"],
      ...Array.from("ASDFGHJKL", letter => ["Key" + letter, letter]),
      ["Semicolon", ";", 1, ":"], ["Quote", "'", 1, '"'],
      ["Enter", "Enter", 2.25, "", "accent"], ["PageDown", "PgDn", 1, "", "mod"]
    ],
    [
      ["ShiftLeft", "Shift", 2.25, "", "mod"],
      ...Array.from("ZXCVBNM", letter => ["Key" + letter, letter]),
      ["Comma", ",", 1, "<"], ["Period", ".", 1, ">"], ["Slash", "/", 1, "?"],
      ["ShiftRight", "Shift", 1.75, "", "mod"], ["ArrowUp", "↑", 1, "", "mod"], ["End", "End", 1, "", "mod"]
    ],
    [
      ["ControlLeft", "Ctrl", 1.25, "", "mod"], ["MetaLeft", "Win", 1.25, "", "mod"], ["AltLeft", "Alt", 1.25, "", "mod"],
      ["Space", "", 6.25], ["AltRight", "Alt", 1, "", "mod"], ["Fn", "Fn", 1, "", "mod"],
      ["ControlRight", "Ctrl", 1, "", "mod"], ["ArrowLeft", "←", 1, "", "mod"], ["ArrowDown", "↓", 1, "", "mod"], ["ArrowRight", "→", 1, "", "mod"]
    ]
  ];

  const $ = id => document.getElementById(id);
  const form = $("config-form");
  const board = $("keyboard");
  const plate = $("keyboard-plate");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const numberFormat = new Intl.NumberFormat("ru-RU");
  const formatNumber = number => numberFormat.format(number).replace(/\s/g, " ");
  const keys = new Map();
  const activePresses = new Map();
  const pointerKeys = new Map();
  let selectedSwitch = switches.linear;
  let modificationEnabled = false;
  let muted = false;
  let audioContext;
  let noiseBuffer;
  let audioMaster;
  let displayedTotal = BASE_PRICE;
  let priceFrame = 0;

  function keyName(code, label) {
    const names = { Space: "Пробел", ArrowUp: "Стрелка вверх", ArrowDown: "Стрелка вниз", ArrowLeft: "Стрелка влево", ArrowRight: "Стрелка вправо" };
    return names[code] || label;
  }

  function buildKeys() {
    const compactLegends = { Backspace: "Bksp", PageUp: "Pg↑", PageDown: "Pg↓", ControlRight: "Ctl" };
    layout.forEach((row, rowIndex) => {
      const rowElement = document.createElement("div");
      rowElement.className = "key-row";
      rowElement.dataset.row = String(rowIndex);
      row.forEach(([code, label, units = 1, secondary = "", kind = ""]) => {
        const key = document.createElement("button");
        key.type = "button";
        key.className = "key";
        if (kind) key.classList.add("key--" + kind);
        if (code.startsWith("Arrow")) key.classList.add("key--center");
        key.dataset.code = code;
        key.style.setProperty("--units", String(units * 4));
        key.tabIndex = code === "Escape" ? 0 : -1;
        key.setAttribute("aria-label", keyName(code, label));
        if (secondary) {
          const small = document.createElement("small");
          small.textContent = secondary;
          small.setAttribute("aria-hidden", "true");
          key.append(small);
        }
        const legend = document.createElement("span");
        legend.className = "key-label";
        legend.textContent = label;
        if (compactLegends[code]) key.dataset.narrow = compactLegends[code];
        key.append(legend);
        rowElement.append(key);
        keys.set(code, key);
      });
      plate.append(rowElement);
    });
  }

  function initAudio() {
    if (audioContext) return true;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return false;
    audioContext = new Audio();
    audioMaster = audioContext.createDynamicsCompressor();
    audioMaster.threshold.value = -18;
    audioMaster.knee.value = 12;
    audioMaster.ratio.value = 4;
    audioMaster.attack.value = .002;
    audioMaster.release.value = .08;
    const masterGain = audioContext.createGain();
    masterGain.gain.value = .65;
    audioMaster.connect(masterGain);
    masterGain.connect(audioContext.destination);

    const length = Math.ceil(audioContext.sampleRate * .1);
    noiseBuffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
    const samples = noiseBuffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    return true;
  }

  function playNoise(time, lowpass, highpass, decay, level) {
    const source = audioContext.createBufferSource();
    source.buffer = noiseBuffer;
    const low = audioContext.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = lowpass;
    low.Q.value = .75;
    const high = audioContext.createBiquadFilter();
    high.type = "highpass";
    high.frequency.value = highpass;
    const envelope = audioContext.createGain();
    envelope.gain.setValueAtTime(.0001, time);
    envelope.gain.linearRampToValueAtTime(level, time + .0013);
    envelope.gain.exponentialRampToValueAtTime(.0001, time + decay);
    source.connect(low);
    low.connect(high);
    high.connect(envelope);
    envelope.connect(audioMaster);
    source.start(time);
    source.stop(time + decay + .004);
  }

  function playBody(time, frequency, endFrequency, decay, level) {
    const oscillator = audioContext.createOscillator();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency, time);
    oscillator.frequency.exponentialRampToValueAtTime(endFrequency, time + decay);
    const envelope = audioContext.createGain();
    envelope.gain.setValueAtTime(.0001, time);
    envelope.gain.linearRampToValueAtTime(level, time + .002);
    envelope.gain.exponentialRampToValueAtTime(.0001, time + decay);
    oscillator.connect(envelope);
    envelope.connect(audioMaster);
    oscillator.start(time);
    oscillator.stop(time + decay + .004);
  }

  async function playSwitch(code, volume = 1) {
    if (muted) return;
    try {
      if (!initAudio()) {
        $("sound-status").textContent = "Этот браузер не поддерживает Web Audio. Визуальный тест доступен.";
        return;
      }
      if (audioContext.state !== "running") await audioContext.resume();
      if (muted || audioContext.state !== "running") return;
      $("sound-status").textContent = "";
      const now = audioContext.currentTime + .004;
      const isLarge = ["Space", "Enter", "Backspace", "ShiftLeft", "ShiftRight"].includes(code);
      const resonance = isLarge ? .8 : 1;
      const damp = modificationEnabled ? .73 : 1;
      for (const [delay, low, high, decay, level] of selectedSwitch.pulses) {
        playNoise(now + delay, low * damp, high * resonance, decay * damp, level * damp * volume);
      }
      const [frequency, end, decay, level] = selectedSwitch.body;
      playBody(now, frequency * resonance, end * resonance, decay * damp, level * volume);
    } catch {
      $("sound-status").textContent = "Звук пока недоступен. Попробуйте ещё раз нажать кнопку теста.";
    }
  }

  function pressKey(code, source) {
    const key = keys.get(code);
    if (!key) return;
    const sources = activePresses.get(code) || new Set();
    if (sources.has(source)) return;
    sources.add(source);
    activePresses.set(code, sources);
    key.classList.add("is-pressed");
    if (!motion.matches) {
      key.querySelector(".key-splash")?.remove();
      const splash = document.createElement("span");
      splash.className = "key-splash";
      splash.setAttribute("aria-hidden", "true");
      key.append(splash);
      splash.addEventListener("animationend", () => splash.remove(), { once: true });
    }
    $("key-readout").textContent = "Клавиша: " + key.getAttribute("aria-label");
    void playSwitch(code);
  }

  function releaseKey(code, source) {
    const sources = activePresses.get(code);
    if (!sources) return;
    sources.delete(source);
    if (sources.size === 0) {
      activePresses.delete(code);
      keys.get(code)?.classList.remove("is-pressed");
    }
  }

  function pulseKey(code) {
    const source = Symbol("test");
    pressKey(code, source);
    window.setTimeout(() => releaseKey(code, source), 105);
  }

  function releaseAll() {
    activePresses.forEach((_, code) => keys.get(code)?.classList.remove("is-pressed"));
    activePresses.clear();
    pointerKeys.clear();
  }

  function updateStage(config) {
    const materialChanged = board.dataset.case !== config.case || board.dataset.caps !== config.caps;
    board.dataset.case = config.case;
    board.dataset.caps = config.caps;
    board.dataset.switch = config.switch;
    modificationEnabled = config.mod;
    selectedSwitch = switches[config.switch];
    updateInspector(config);
    $("finish-readout").textContent = finishes[config.case].name;
    $("caps-readout").textContent = keycaps[config.caps].name;
    $("sound-profile").textContent = selectedSwitch.type + " / " + selectedSwitch.short;
    if (materialChanged && !motion.matches) {
      board.classList.remove("config-changed");
      void board.offsetWidth;
      board.classList.add("config-changed");
    }
  }

  function updateForceChart() {
    const x = travel => 29 + travel / 4 * 255;
    const y = force => 81 - force / 80 * 69;
    const points = selectedSwitch.points.map(([travel, force]) => x(travel) + " " + y(force));
    $("force-curve").setAttribute("d", "M" + points.join(" L"));
    $("force-marker").setAttribute("cx", x(selectedSwitch.markerTravel));
    $("force-marker").setAttribute("cy", y(selectedSwitch.force));
    $("force-value").firstChild.nodeValue = selectedSwitch.force;
    $("force-description").textContent = selectedSwitch.sound;
    $("force-svg").setAttribute("aria-label", "Условная кривая " + selectedSwitch.type + ", " + selectedSwitch.force + " граммов");
  }

  function animatePrice(total) {
    window.cancelAnimationFrame(priceFrame);
    const from = displayedTotal;
    const start = performance.now();
    function draw(now) {
      const progress = motion.matches || from === total ? 1 : Math.min(1, (now - start) / 320);
      displayedTotal = Math.round(from + (total - from) * (1 - (1 - progress) ** 3));
      $("total-price").textContent = formatNumber(displayedTotal);
      if (progress < 1) priceFrame = window.requestAnimationFrame(draw);
      else $("price-announcement").textContent = "Итоговая стоимость " + formatNumber(total) + " BYN";
    }
    draw(start);
  }

  function updateConfig() {
    const data = new FormData(form);
    const config = {
      case: data.get("case"),
      caps: data.get("caps"),
      switch: data.get("switch"),
      mod: data.has("mod")
    };
    updateStage(config);
    updateForceChart();

    const finish = finishes[config.case];
    const caps = keycaps[config.caps];
    const modLabel = config.mod ? "Krytox 205g0 + Poron" : "Стандарт";
    const total = BASE_PRICE + finish.price + caps.price + selectedSwitch.price + (config.mod ? 40 : 0);
    const weight = BASE_WEIGHT + selectedSwitch.weight + (config.mod ? 20 : 0);
    $("spec-case").textContent = finish.name;
    $("spec-caps").textContent = caps.name;
    $("spec-switch").textContent = selectedSwitch.name;
    $("spec-mod").textContent = modLabel;
    $("build-weight").textContent = formatNumber(weight) + " г";
    animatePrice(total);

    const message = [
      "Привет! Хочу обсудить сборку клавиатуры KEYCRAFT 65%.",
      "Корпус: " + finish.name,
      "Кейкапы: " + caps.name,
      "Свитчи: " + selectedSwitch.type + " / " + selectedSwitch.name,
      "Доработка: " + modLabel,
      "Ориентировочный вес: " + formatNumber(weight) + " г",
      "Предварительная стоимость: " + formatNumber(total) + " BYN",
      "Срок сборки: 3–5 дней."
    ].join("\n");
    $("order-link").href = "https://t.me/devilwrote2words?text=" + encodeURIComponent(message);
  }

  const typingSentences = [
    "Утром город просыпается под тихий шум дождя.",
    "На рабочем столе лежит блокнот с новыми идеями.",
    "За окном медленно загораются уличные фонари.",
    "Иногда короткая прогулка помогает найти простое решение.",
    "Мягкий свет падает на клавиши и край деревянного стола.",
    "Рядом остывает чашка свежего кофе.",
    "Каждая маленькая деталь делает привычные вещи интереснее.",
    "В тишине особенно хорошо слышен ритм печати.",
    "Вечер подходит для спокойной работы и хорошей музыки.",
    "На горизонте собираются холодные облака.",
    "Постепенно черновик превращается в законченный проект.",
    "Впереди еще много времени для интересных задач.",
    "Легкий ветер шевелит листья за открытым окном.",
    "Из нескольких простых элементов рождается удобная система.",
    "Сегодня хочется замедлиться и обратить внимание на мелочи."
  ];
  const typingInput = $("typing-input");
  const typingWindow = $("typing-window");
  let typingText = "";
  let typingChars = [];
  let typingPosition = 0;
  let typingStartedAt = null;
  let typingFinished = false;

  function showTypingPosition() {
    const character = typingChars[Math.min(typingPosition, typingChars.length - 1)];
    if (!character) return;
    const lineHeight = parseFloat(getComputedStyle(typingWindow).lineHeight);
    const line = Math.floor((character.offsetTop + 1) / lineHeight);
    typingWindow.scrollTop = Math.max(0, line * lineHeight);
  }

  function newTypingText(focus = false) {
    typingStartedAt = null;
    typingFinished = false;
    typingInput.readOnly = false;
    $("typing-results").hidden = true;
    const pool = typingSentences.filter(sentence => !typingText.startsWith(sentence));
    const chosen = [];
    for (let index = 0; index < 6; index++) {
      chosen.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    }
    typingText = chosen.join(" ");
    typingChars = [];
    typingPosition = 0;
    typingWindow.replaceChildren();
    for (const [wordIndex, word] of typingText.split(" ").entries()) {
      if (wordIndex > 0) {
        const space = document.createElement("span");
        space.textContent = " ";
        typingChars.push(space);
        typingWindow.append(space);
      }
      const group = document.createElement("span");
      group.className = "typing-word";
      for (const letter of word) {
        const character = document.createElement("span");
        character.textContent = letter;
        typingChars.push(character);
        group.append(character);
      }
      typingWindow.append(group);
    }
    typingChars[0].classList.add("typing-current");
    typingWindow.scrollTop = 0;
    typingInput.value = "";
    typingInput.maxLength = typingText.length;
    $("typing-count").textContent = `0 / ${typingText.length}`;
    $("typing-status").textContent = "Готов к набору";
    if (focus) typingInput.focus({ preventScroll: true });
  }

  function showTypingResults(value, errors) {
    typingFinished = true;
    typingInput.readOnly = true;
    const elapsed = Math.max(1000, performance.now() - typingStartedAt);
    const total = typingText.length;
    const correct = total - errors;
    const seconds = Math.round(elapsed / 1000);
    const minutes = Math.floor(seconds / 60);
    const remainder = String(seconds % 60).padStart(2, "0");
    $("typing-wpm").textContent = String(Math.round(correct / 5 / (elapsed / 60000)));
    $("typing-words").textContent = String(value.trim().split(/\s+/).filter(Boolean).length);
    $("typing-accuracy").textContent = (correct / total * 100).toFixed(1).replace(".", ",");
    $("typing-errors").textContent = String(errors);
    $("typing-time").textContent = `${minutes}:${remainder}`;
    $("typing-status").textContent = "Тест завершен";
    $("typing-results").hidden = false;
    $("typing-results-title").focus({ preventScroll: true });
    $("typing-results").scrollIntoView({ block: "nearest", behavior: motion.matches ? "instant" : "smooth" });
  }
  function updateTyping(event) {
    if (typingFinished) return;
    let value = typingInput.value.replace(/ё/g, "е").replace(/Ё/g, "Е");
    let caret = typingInput.selectionStart;
    if (!event?.inputType?.startsWith("delete")) {
      for (let index = 1; index <= value.length && index < typingText.length; index++) {
        if (typingText[index - 1] === "." && typingText[index] === " " && value[index] !== " ") {
          value = value.slice(0, index) + " " + value.slice(index);
          if (caret >= index) caret++;
        }
      }
    }
    value = value.slice(0, typingText.length);
    if (typingInput.value !== value) {
      typingInput.value = value;
      typingInput.setSelectionRange(Math.min(caret, value.length), Math.min(caret, value.length));
    }
    typingPosition = value.length;
    if (typingPosition > 0 && typingStartedAt === null) typingStartedAt = performance.now();
    let errors = 0;
    typingChars.forEach((character, index) => {
      const entered = index < typingPosition;
      const correct = entered && value[index] === typingText[index];
      if (entered && !correct) errors++;
      character.classList.toggle("typing-correct", correct);
      character.classList.toggle("typing-error", entered && !correct);
      character.classList.toggle("typing-current", index === typingPosition);
    });
    $("typing-count").textContent = `${typingPosition} / ${typingText.length}`;
    $("typing-status").textContent = errors ? `Ошибок: ${errors} · продолжайте набор` : "Печатайте дальше";
    showTypingPosition();
    if (typingPosition === typingText.length) {
      showTypingResults(value, errors);

    }
  }

  typingInput.addEventListener("beforeinput", event => {
    const position = typingInput.selectionStart;
    if (event.data === " " && position === typingInput.selectionEnd &&
        typingText.slice(position - 2, position) === ". " && typingInput.value[position - 1] === " ") {
      event.preventDefault();
    }
  });
  typingInput.addEventListener("input", event => { if (!event.isComposing) updateTyping(event); });
  typingInput.addEventListener("compositionend", updateTyping);
  $("typing-refresh").addEventListener("click", () => newTypingText(true));
  $("typing-retry").addEventListener("click", () => newTypingText(true));
  newTypingText();
  new ResizeObserver(showTypingPosition).observe(typingWindow);
  const inspector = $("key-inspector");
  const inspectToggle = $("inspect-toggle");
  const inspectHint = $("inspect-hint");
  const keyboardStage = board.closest(".keyboard-stage");
  const stageDimension = keyboardStage.querySelector(".stage-dimension");
  const explodedParts = [...inspector.querySelectorAll("[data-part]")];
  const partInfo = {
    keycap: { title: "Кейкап", english: "KEYCAP", describe: () => `PBT Double-Shot · ${keycaps[board.dataset.caps].name}. Условная толщина 1,5 мм. Профиль удерживает палец и передает нажатие стему.` },
    top: { title: "Верхняя крышка", english: "TOP HOUSING", describe: () => "Фиксирует направляющие стема и защищает рабочую часть переключателя. Съемная верхняя половина корпуса." },
    stem: { title: "Стем / крестовина", english: "STEM", describe: () => `${selectedSwitch.type} · ${selectedSwitch.name}. Движущийся стержень с крестовиной для крепления кейкапа формирует характер хода.` },
    spring: { title: "Пружина", english: "SPRING", describe: () => `Возвращает клавишу в исходное положение. Условное усилие выбранного профиля — ${selectedSwitch.force}g.` },
    leaf: { title: "Контактная группа", english: "METAL LEAF", describe: () => "Металлические контакты замыкают электрическую цепь при срабатывании переключателя и передают сигнал контроллеру." },
    bottom: { title: "Нижний корпус и плейт", english: "BOTTOM HOUSING & PLATE", describe: () => `Нижняя половина удерживает пружину и контакты. Монтажный плейт фиксирует свитч; цвет — ${finishes[board.dataset.case].name}.` },
    pcb: { title: "Печатная плата", english: "PCB", describe: () => "Проводящие дорожки соединяют переключатели с контроллером, который определяет нажатие и отправляет сигнал компьютеру." }
  };
  let inspectMode = false;
  let inspectedCode = "KeyA";
  let activePart = "keycap";
  let partSoundAt = 0;

  function updatePartInfo(part) {
    const info = partInfo[part];
    const index = explodedParts.findIndex(button => button.dataset.part === part);
    $("part-index").textContent = `${index + 1} / 7 · ${info.english}`;
    $("part-title").textContent = info.title;
    $("part-description").textContent = info.describe();
    $("part-key").textContent = inspectedCode.slice(3);
    $("part-switch").textContent = selectedSwitch.type;
    $("part-force").textContent = selectedSwitch.force + "g";
  }

  function updateInspector(config) {
    inspector.dataset.case = config.case;
    inspector.dataset.caps = config.caps;
    inspector.dataset.switch = config.switch;
    updatePartInfo(activePart);
  }

  function selectPart(part, sound) {
    activePart = part;
    explodedParts.forEach(button => {
      const selected = button.dataset.part === part;
      button.classList.toggle("is-selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    updatePartInfo(part);
    if (sound && performance.now() - partSoundAt > 110) {
      partSoundAt = performance.now();
      void playSwitch(inspectedCode, .42);
    }
  }

  function showKeyboardInMode() {
    inspector.hidden = true;
    board.hidden = false;
    stageDimension.hidden = false;
    inspectHint.hidden = !inspectMode;
    keyboardStage.classList.remove("is-exploded");
  }

  function setInspectionMode(enabled) {
    releaseAll();
    inspectMode = enabled;
    inspectToggle.setAttribute("aria-pressed", String(enabled));
    inspectToggle.textContent = enabled ? "← Вернуться к клавиатуре" : "Посмотреть клавишу изнутри";
    board.classList.toggle("is-inspecting", enabled);
    keys.forEach((key, code) => {
      key.disabled = enabled && !/^Key[A-Z]$/.test(code);
      key.tabIndex = code === (enabled ? "KeyQ" : "Escape") ? 0 : -1;
    });
    showKeyboardInMode();
  }

  function openInspection(code) {
    if (!inspectMode || !/^Key[A-Z]$/.test(code)) return;
    inspectedCode = code;
    const letter = code.slice(3);
    $("inspector-key").textContent = letter;
    $("exploded-letter").textContent = letter;
    board.hidden = true;
    stageDimension.hidden = true;
    inspectHint.hidden = true;
    keyboardStage.classList.add("is-exploded");
    inspector.hidden = false;
    selectPart("keycap", false);
    $("inspector-title").focus({ preventScroll: true });
  }

  inspectToggle.addEventListener("click", () => setInspectionMode(!inspectMode));
  $("inspect-another").addEventListener("click", () => {
    showKeyboardInMode();
    keys.get(inspectedCode)?.focus({ preventScroll: true });
  });
  explodedParts.forEach(button => {
    button.addEventListener("pointerenter", event => {
      if (event.pointerType === "mouse" && activePart !== button.dataset.part) selectPart(button.dataset.part, true);
    });
    button.addEventListener("click", () => {
      selectPart(button.dataset.part, true);
      if (matchMedia("(max-width: 780px)").matches) {
        const infoCard = inspector.querySelector(".exploded-info");
        const bounds = infoCard.getBoundingClientRect();
        if (bounds.top < 0 || bounds.bottom > innerHeight) infoCard.scrollIntoView({ block: "nearest", behavior: motion.matches ? "instant" : "smooth" });
      }
    });
  });
  buildKeys();
  updateConfig();
  form.addEventListener("change", updateConfig);
  $("reset-config").addEventListener("click", () => {
    form.reset();
    updateConfig();
  });

  plate.addEventListener("pointerdown", event => {
    const key = event.target.closest("[data-code]");
    if (!key || key.disabled || (event.pointerType === "mouse" && event.button !== 0)) return;
    if (event.pointerType === "mouse") event.preventDefault();
    key.setPointerCapture(event.pointerId);
    pointerKeys.set(event.pointerId, key.dataset.code);
    pressKey(key.dataset.code, event.pointerId);
  });
  const finishPointer = event => {
    const code = pointerKeys.get(event.pointerId);
    if (code) releaseKey(code, event.pointerId);
    pointerKeys.delete(event.pointerId);
  };
  plate.addEventListener("pointerup", finishPointer);
  plate.addEventListener("pointercancel", finishPointer);
  plate.addEventListener("lostpointercapture", finishPointer);
  plate.addEventListener("click", event => {
    const key = event.target.closest("[data-code]");
    if (!key || key.disabled) return;
    if (event.detail === 0) pulseKey(key.dataset.code);
    if (inspectMode) openInspection(key.dataset.code);
  });
  plate.addEventListener("focusin", event => {
    const key = event.target.closest("[data-code]");
    if (!key) return;
    keys.forEach(item => { item.tabIndex = item === key ? 0 : -1; });
  });
  plate.addEventListener("keydown", event => {
    const key = event.target.closest("[data-code]");
    if (!key || !event.code.startsWith("Arrow")) return;
    event.preventDefault();
    const row = key.parentElement;
    let next;
    if (event.code === "ArrowLeft") next = key.previousElementSibling;
    else if (event.code === "ArrowRight") next = key.nextElementSibling;
    else {
      const adjacent = event.code === "ArrowUp" ? row.previousElementSibling : row.nextElementSibling;
      if (adjacent) {
        const bounds = key.getBoundingClientRect();
        const center = bounds.left + bounds.width / 2;
        const distance = item => {
          const rect = item.getBoundingClientRect();
          return Math.abs(rect.left + rect.width / 2 - center);
        };
        next = [...adjacent.children].reduce((closest, item) => distance(item) < distance(closest) ? item : closest);
      }
    }
    next?.focus();
  });
  let catTimer = 0;
  $("lab-cat").addEventListener("click", () => {
    const cat = $("lab-cat");
    clearTimeout(catTimer);
    cat.classList.remove("is-petted");
    void cat.offsetWidth;
    cat.classList.add("is-petted");
    catTimer = setTimeout(() => cat.classList.remove("is-petted"), 1000);
  });
  $("test-sound").addEventListener("click", () => pulseKey("Space"));
  $("mute-sound").addEventListener("click", () => {
    muted = !muted;
    const button = $("mute-sound");
    button.setAttribute("aria-pressed", String(muted));
    button.setAttribute("aria-label", muted ? "Включить звук" : "Отключить звук");
    $("sound-status").textContent = muted ? "Звук отключён." : "";
  });

  document.addEventListener("keydown", event => {
    if (!keys.has(event.code) || event.repeat || event.defaultPrevented) return;
    const isModifier = /^(Control|Meta|Alt)(Left|Right)$/.test(event.code);
    if (!isModifier && (event.ctrlKey || event.metaKey || event.altKey)) return;
    const target = event.target;
    if (target === typingInput) { pressKey(event.code, "physical"); return; }
    if (target instanceof Element) {
      if (target.matches("textarea, select, [contenteditable=true]")) return;
      if (target instanceof HTMLInputElement) {
        if (!["radio", "checkbox"].includes(target.type)) return;
        if (event.code.startsWith("Arrow") || event.code === "Enter" || event.code === "Tab") return;
        if (event.code === "Space" && (target.type === "checkbox" || !target.checked)) return;
      }
      if (target.closest("button, a") && ["Space", "Enter"].includes(event.code)) return;
      if (target.closest("button, a") && event.code.startsWith("Arrow")) return;
    }
    if (event.code === "Space" || event.code.startsWith("Arrow")) event.preventDefault();
    pressKey(event.code, "physical");
  });
  document.addEventListener("keyup", event => releaseKey(event.code, "physical"));
  window.addEventListener("blur", releaseAll);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) releaseAll();
  });

  // Keep the sticky workbench stable while sections of the console enter view.
  if ("IntersectionObserver" in window && !motion.matches) {
    document.querySelector(".page-intro").classList.add("intro-motion");
    const observer = new IntersectionObserver(entries => {
      entries.forEach(({ target, isIntersecting }) => {
        if (!isIntersecting) return;
        observer.unobserve(target);
        target.classList.remove("is-awaiting");
        target.classList.add("is-visible");
      });
    }, { threshold: .12 });
    document.querySelectorAll(".control-panel fieldset, .order-panel, .bench-note").forEach((section, index) => {
      section.classList.add("scroll-reveal");
      section.style.setProperty("--reveal-delay", (index % 3) * 55 + "ms");
      if (section.getBoundingClientRect().top > innerHeight) section.classList.add("is-awaiting");
      observer.observe(section);
    });
  }
  let scrollFrame = 0;
  function updateScrollProgress() {
    scrollFrame = 0;
    const range = document.documentElement.scrollHeight - innerHeight;
    document.body.style.setProperty("--scroll-progress", String(range > 0 ? Math.min(1, Math.max(0, scrollY / range)) : 0));
  }
  function queueScrollProgress() {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScrollProgress);
  }
  window.addEventListener("scroll", queueScrollProgress, { passive: true });
  window.addEventListener("resize", queueScrollProgress, { passive: true });
  updateScrollProgress();
})();
