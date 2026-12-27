(() => {
  "use strict";

  const prices = {
    standard: {label:"Standard Zone", hourly:8, night:25, seats:10},
    pro: {label:"Pro Bootcamp", hourly:12, night:35, seats:5},
    vip: {label:"PS5 Lounge VIP", hourly:18, night:null, seats:2}
  };
  const initialBusy = ["standard-3", "standard-8", "pro-2", "vip-2"];
  const storageKey = "crescent-arena-demo-bookings-v1";
  const standardSeats = document.querySelector("#standardSeats");
  const proSeats = document.querySelector("#proSeats");
  const vipSeats = document.querySelector("#vipSeats");
  const form = document.querySelector("#bookingForm");
  const confirmButton = document.querySelector("#confirmBooking");
  const formNote = document.querySelector("#formNote");
  const selectedSeat = document.querySelector("#selectedSeat");
  const selectedSeatLabel = document.querySelector("#selectedSeatLabel");
  const selectedSeatStatus = document.querySelector("#selectedSeatStatus");
  const bookingIntro = document.querySelector("#bookingIntro");
  const totalPrice = document.querySelector("#totalPrice");
  const announcedPrice = document.querySelector("#announcedPrice");
  const freePCs = document.querySelector("#free-pcs");
  const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
  const nightOption = document.querySelector("#nightOption");
  const ticket = document.querySelector("#ticket");
  const ticketCode = document.querySelector("#ticketCode");
  const ticketDetails = document.querySelector("#ticketDetails");

  let busySeats = readStoredBookings();
  let activeSeat = null;
  let activeDuration = 1;
  let priceFrame = 0;
  let displayedPrice = 0;

  function updateClubStatus() {
    // The hero count includes simulated stations outside the reservable map.
    const newPCBookings = [...busySeats].filter(id => !initialBusy.includes(id) && /^(standard|pro)-\d+$/.test(id)).length;
    freePCs.textContent = `${Math.max(0, 14 - newPCBookings)}/22 ПК СВОБОДНО`;
  }

  function readStoredBookings() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
      return new Set([...initialBusy, ...(Array.isArray(saved) ? saved : [])]);
    } catch {
      return new Set(initialBusy);
    }
  }

  function saveBookings() {
    try {
      localStorage.setItem(storageKey, JSON.stringify([...busySeats].filter(id => !initialBusy.includes(id))));
    } catch {
      formNote.textContent = "Бронь создана, но браузер не сохранил состояние места.";
    }
  }

  function makeSeat(zone, number, container, isVip = false) {
    const id = `${zone}-${number}`;
    const occupied = busySeats.has(id);
    const button = document.createElement("button");
    button.type = "button";
    button.className = isVip ? "vip-room" : "seat";
    button.dataset.seatId = id;
    button.dataset.zone = zone;
    button.setAttribute("aria-pressed", "false");
    button.disabled = occupied;

    if (isVip) {
      button.setAttribute("aria-label", `Комната PS5 Lounge VIP ${number}, ${occupied ? "занято" : "свободно"}`);
      button.innerHTML = `<span class="vip-room-copy"><b>VIP / ${number}</b><small>4K OLED · PS5</small></span><span class="vip-room-status">${occupied ? "ЗАНЯТО" : "FREE"}</span>`;
      if (occupied) button.classList.add("is-busy");
    } else {
      button.setAttribute("aria-label", `Место ${prices[zone].label}, ${number}, ${occupied ? "занято" : "свободно"}`);
      button.innerHTML = `<span class="seat-number">${number}</span><span class="seat-label">${occupied ? "BUSY" : "FREE"}</span>`;
      if (occupied) button.classList.add("is-busy");
    }
    container.append(button);
  }

  for (let number = 1; number <= prices.standard.seats; number++) makeSeat("standard", number, standardSeats);
  for (let number = 1; number <= prices.pro.seats; number++) makeSeat("pro", number, proSeats);
  for (let number = 1; number <= prices.vip.seats; number++) makeSeat("vip", number, vipSeats, true);

  function renderSelection(button) {
    document.querySelectorAll("[data-seat-id]").forEach(seat => {
      const selected = seat === button;
      seat.classList.toggle("is-selected", selected);
      seat.setAttribute("aria-pressed", String(selected));
      const status = seat.querySelector(".seat-label, .vip-room-status");
      if (status && !seat.disabled) status.textContent = selected ? "SELECTED" : "FREE";
    });

    activeSeat = button ? {id:button.dataset.seatId, zone:button.dataset.zone, number:button.dataset.seatId.split("-")[1]} : null;
    if (!activeSeat) {
      selectedSeatLabel.textContent = "Пока не выбрано";
      selectedSeatStatus.textContent = "WAITING";
      selectedSeat.classList.remove("is-ready");
      bookingIntro.textContent = "Выбери свободное место на схеме, чтобы продолжить.";
      confirmButton.disabled = true;
      updatePrice();
      return;
    }

    const zone = prices[activeSeat.zone];
    selectedSeatLabel.textContent = `${zone.label} · ${activeSeat.number}`;
    selectedSeatStatus.textContent = "SELECTED";
    selectedSeat.classList.add("is-ready");
    bookingIntro.textContent = `${zone.label} · выбери длительность сессии.`;
    confirmButton.disabled = false;
    nightOption.classList.toggle("is-hidden", !zone.night);
    if (!zone.night && activeDuration === "night") activeDuration = 1;
    // Re-enable duration controls whenever a seat is selected, then keep the
    // current choice (or reset an unavailable Night package for VIP rooms).
    chooseDuration(String(activeDuration));
  }

  function chooseDuration(value) {
    activeDuration = value === "night" ? "night" : Number(value);
    document.querySelectorAll(".duration-option").forEach(option => {
      const isActive = option.dataset.duration === String(activeDuration);
      option.classList.toggle("is-active", isActive);
      option.setAttribute("aria-pressed", String(isActive));
      option.disabled = !activeSeat || (option.dataset.duration === "night" && !prices[activeSeat.zone].night);
    });
    updatePrice();
  }

  function updatePrice() {
    cancelAnimationFrame(priceFrame);
    if (!activeSeat) {
      displayedPrice = 0;
      totalPrice.textContent = "— BYN";
      announcedPrice.textContent = "— BYN";
      return;
    }
    const zone = prices[activeSeat.zone];
    const amount = activeDuration === "night" ? zone.night : zone.hourly * activeDuration;
    announcedPrice.textContent = `${amount} BYN`;
    if (motionPreference.matches || displayedPrice === amount) {
      displayedPrice = amount;
      totalPrice.textContent = announcedPrice.textContent;
      return;
    }

    const from = displayedPrice;
    const start = performance.now();
    function countUp(now) {
      const progress = motionPreference.matches ? 1 : Math.min(1, (now - start) / 260);
      displayedPrice = Math.round(from + (amount - from) * (1 - (1 - progress) ** 3));
      totalPrice.textContent = `${displayedPrice} BYN`;
      if (progress < 1) priceFrame = requestAnimationFrame(countUp);
    }
    priceFrame = requestAnimationFrame(countUp);
  }

  document.querySelectorAll("#floorPlan [data-seat-id]").forEach(button => button.addEventListener("click", () => {
    if (!button.disabled) renderSelection(button);
  }));

  document.querySelectorAll(".duration-option").forEach(option => option.addEventListener("click", () => {
    if (!option.disabled) chooseDuration(option.dataset.duration);
  }));

  document.querySelectorAll("[data-zone-link]").forEach(link => link.addEventListener("click", () => {
    const zone = link.dataset.zoneLink;
    const firstFree = document.querySelector(`[data-seat-id^="${zone}-"]:not(:disabled)`);
    if (firstFree) renderSelection(firstFree);
  }));

  form.addEventListener("submit", event => {
    event.preventDefault();
    if (!activeSeat) {
      formNote.textContent = "Сначала выбери свободное место на схеме.";
      formNote.classList.add("is-error");
      return;
    }
    if (busySeats.has(activeSeat.id)) return;
    const name = document.querySelector("#guestName").value.trim();
    const contact = document.querySelector("#guestContact").value.trim();
    if (name.length < 2 || contact.length < 3) {
      formNote.textContent = "Заполни имя и никнейм или телефон, чтобы получить демо-билет.";
      formNote.classList.add("is-error");
      return;
    }

    const zone = prices[activeSeat.zone];
    const amount = activeDuration === "night" ? zone.night : zone.hourly * activeDuration;
    const code = `CA-${Math.floor(100000 + Math.random() * 900000)}`;
    const durationLabel = activeDuration === "night" ? "Пакет «Ночь»" : `${activeDuration} ${activeDuration === 1 ? "час" : "часа"}`;

    busySeats.add(activeSeat.id);
    confirmButton.disabled = true;
    updateClubStatus();
    saveBookings();
    const bookedButton = document.querySelector(`[data-seat-id="${activeSeat.id}"]`);
    if (bookedButton) {
      bookedButton.disabled = true;
      bookedButton.classList.remove("is-selected");
      bookedButton.classList.add("is-busy");
      bookedButton.setAttribute("aria-pressed", "false");
      bookedButton.setAttribute("aria-label", `${zone.label}, место ${activeSeat.number}, занято`);
      const seatStatus = bookedButton.querySelector(".seat-label, .vip-room-status");
      if (seatStatus) seatStatus.textContent = "ЗАНЯТО";
    }
    ticketCode.textContent = code;
    ticketDetails.textContent = `${zone.label} · место ${activeSeat.number} · ${durationLabel} · ${amount} BYN`;
    ticket.classList.remove("is-hidden");
    formNote.classList.remove("is-error");
  });

  document.querySelector("#newBooking").addEventListener("click", () => {
    ticket.classList.add("is-hidden");
    form.reset();
    formNote.textContent = "Демо: настоящая оплата не списывается.";
    formNote.classList.remove("is-error");
    chooseDuration("1");
    renderSelection(null);
  });

  chooseDuration("1");
  updateClubStatus();

  if ("IntersectionObserver" in window && !motionPreference.matches) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(({ target, isIntersecting }) => {
        if (!isIntersecting) return;
        observer.unobserve(target);
        target.classList.remove("awaiting-reveal");
        target.classList.add("is-revealing");
      });
    });
    document.querySelectorAll(".section-heading, .zone-card, .seat-grid, .vip-rooms").forEach(element => {
      element.classList.add("awaiting-reveal");
      observer.observe(element);
    });
  }

  const photo = document.querySelector('[data-parallax]');
  let photoFrame = 0;
  function updatePhoto() {
    photoFrame = 0;
    const offset = motionPreference.matches ? 0 : Math.min(window.scrollY * .16, 40);
    photo.style.setProperty('--photo-offset', offset + 'px');
  }
  function queuePhotoUpdate() {
    if (!photoFrame) photoFrame = requestAnimationFrame(updatePhoto);
  }
  if (photo) {
    window.addEventListener('scroll', queuePhotoUpdate, { passive: true });
    motionPreference.addEventListener('change', queuePhotoUpdate);
    updatePhoto();
  }
})();
