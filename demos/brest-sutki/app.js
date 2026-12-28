'use strict';
const cards = [...document.querySelectorAll('.apartment')];
const area = document.querySelector('#area');
const guests = document.querySelector('#guests');
const dialog = document.querySelector('#booking');
const arrival = document.querySelector('#arrival');
const departure = document.querySelector('#departure');
const bookingGuests = document.querySelector('#booking-guests');
const coordinates = [[52.090044,23.710819],[52.086581,23.702155],[52.084689,23.701653],[52.088696,23.705238],[52.088601,23.703084],[52.084082,23.702360],[52.088865,23.704059],[52.082999,23.699643],[52.083057,23.699412]];
const titleOf = card => card.querySelector('h3').textContent;
const money = new Intl.NumberFormat('ru-BY');
let chosen = null;
let draft = '';
let opener = null;

document.querySelectorAll('img').forEach(img => {
  const hide = () => { img.hidden = true; };
  img.addEventListener('error', hide);
  if (img.complete && !img.naturalWidth) hide();
});

function filterCatalog() {
  let count = 0;
  cards.forEach(card => {
    const matches = (area.value === 'all' || card.dataset.area === area.value) &&
      Number(card.dataset.capacity) >= Number(guests.value);
    card.hidden = !matches;
    if (matches) count++;
  });
  const noun = count === 1 ? 'квартира' : count >= 2 && count <= 4 ? 'квартиры' : 'квартир';
  document.querySelector('#results').textContent = count + ' ' + noun;
  document.querySelector('#empty').hidden = count !== 0;
}
area.addEventListener('change', filterCatalog);
guests.addEventListener('change', filterCatalog);
document.querySelector('#filter').addEventListener('submit', event => {
  event.preventDefault();
  filterCatalog();
  document.querySelector('#apartments').scrollIntoView();
});
document.querySelector('#reset').addEventListener('click', () => {
  area.value = 'all';
  guests.value = '1';
  filterCatalog();
});
function dayAfter(date) {
  const next = new Date(date + 'T00:00:00Z');
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}
function today() {
  const parts = new Intl.DateTimeFormat('en-CA', {timeZone:'Europe/Minsk',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const get = type => parts.find(part => part.type === type).value;
  return get('year') + '-' + get('month') + '-' + get('day');
}
function dateLabel(date) {
  return date.split('-').reverse().join('.');
}
function updateBooking() {
  if (!chosen || !arrival.value || !departure.value) return;
  const minimum = dayAfter(arrival.value);
  departure.min = minimum;
  if (departure.value < minimum) departure.value = minimum;
  const nights = Math.round((Date.parse(departure.value + 'T00:00:00Z') - Date.parse(arrival.value + 'T00:00:00Z')) / 86400000);
  const valid = arrival.checkValidity() && departure.checkValidity() && nights > 0;
  const last = nights % 10, lastTwo = nights % 100;
  const word = last === 1 && lastTwo !== 11 ? 'ночь' : last >= 2 && last <= 4 && !(lastTwo >= 12 && lastTwo <= 14) ? 'ночи' : 'ночей';
  const total = nights * Number(chosen.dataset.price);
  document.querySelector('#night-count').textContent = valid ? nights + ' ' + word : 'Проверьте даты';
  document.querySelector('#total-price').textContent = valid ? 'от ' + money.format(total) + ' BYN' : '—';
  draft = valid ? 'Здравствуйте! Хочу уточнить бронирование: ' + titleOf(chosen) + '. Заезд ' + dateLabel(arrival.value) + ', выезд ' + dateLabel(departure.value) + ', гостей: ' + bookingGuests.value + '. Ориентировочная стоимость: ' + money.format(total) + ' BYN. Подскажите, пожалуйста, свободна ли квартира?' : '';
  const encoded = encodeURIComponent(draft);
  document.querySelector('#book-wa').href = valid ? 'https://wa.me/375290000000?text=' + encoded : '#';
  document.querySelector('#book-tg').href = valid ? 'https://t.me/+375290000000?text=' + encoded : '#';
}
function openBooking(card) {
  chosen = card;
  opener = document.activeElement;
  document.querySelector('#booking-title').textContent = titleOf(card);
  arrival.min = today();
  arrival.value = arrival.min;
  departure.value = dayAfter(arrival.value);
  bookingGuests.replaceChildren();
  for (let n = 1; n <= Number(card.dataset.capacity); n++) bookingGuests.add(new Option(String(n), String(n)));
  bookingGuests.value = String(Math.min(Number(guests.value), Number(card.dataset.capacity)));
  document.querySelector('#copy-status').textContent = '';
  updateBooking();
  dialog.showModal();
}
cards.forEach(card => card.querySelector('.book').addEventListener('click', () => openBooking(card)));
[arrival,departure,bookingGuests].forEach(field => field.addEventListener('change', updateBooking));
document.querySelector('#booking-form').addEventListener('submit', event => event.preventDefault());
dialog.querySelector('.close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
dialog.addEventListener('close', () => { if (opener instanceof HTMLElement) opener.focus(); });
async function copyDraft() {
  if (!draft) return false;
  try {
    await navigator.clipboard.writeText(draft);
    document.querySelector('#copy-status').textContent = 'Заявка скопирована.';
    return true;
  } catch {
    document.querySelector('#copy-status').textContent = 'Скопируйте текст: ' + draft;
    return false;
  }
}
document.querySelector('#copy-booking').addEventListener('click', copyDraft);
['#book-wa','#book-tg','#book-viber'].forEach(selector => document.querySelector(selector).addEventListener('click', event => {
  if (!draft) { event.preventDefault(); document.querySelector('#booking-form').reportValidity(); return; }
  if (selector === '#book-viber') copyDraft();
}));

const mapList = document.querySelector('#map-list');
const mapPanel = document.querySelector('#map-canvas');
let map;
const markers = [];
function initMap() {
  if (map || !window.L) return;
  mapPanel.replaceChildren();
  map = L.map(mapPanel, {scrollWheelZoom:false}).setView([52.086,23.704],14);
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {maxZoom:19, attribution:'Tiles &copy; <a href="https://www.esri.com/">Esri</a> and contributors'}).addTo(map);
  cards.forEach((card,index) => {
    const icon = L.divIcon({className:'custom-map-marker',html:'<span class="map-marker">'+(index+1)+'</span>',iconSize:[27,27],iconAnchor:[13,13]});
    const marker = L.marker(coordinates[index], {icon,title:titleOf(card)}).addTo(map);
    const popup = document.createElement('div');
    const heading = document.createElement('strong');
    heading.textContent = titleOf(card);
    const button = document.createElement('button');
    button.className = 'button';
    button.type = 'button';
    button.textContent = 'Забронировать';
    button.addEventListener('click', () => openBooking(card));
    popup.append(heading, document.createElement('br'), button);
    marker.bindPopup(popup);
    markers.push(marker);
  });
  map.fitBounds(coordinates, {padding:[28,28],maxZoom:15});
}
cards.forEach((card,index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'map-item';
  const number = document.createElement('span');
  number.className = 'map-number';
  number.textContent = index+1;
  const name = document.createElement('span');
  name.textContent = titleOf(card);
  button.append(number,name);
  button.addEventListener('click', () => {
    initMap();
    if (!map) {
      window.open('https://www.openstreetmap.org/?mlat='+coordinates[index][0]+'&mlon='+coordinates[index][1]+'#map=17/'+coordinates[index].join('/'),'_blank','noopener');
      return;
    }
    mapList.querySelectorAll('.active').forEach(item => item.classList.remove('active'));
    button.classList.add('active');
    map.setView(coordinates[index],16);
    markers[index].openPopup();
  });
  mapList.append(button);
});
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) { initMap(); observer.disconnect(); }
  }, {rootMargin:'250px'});
  observer.observe(mapPanel);
} else initMap();

