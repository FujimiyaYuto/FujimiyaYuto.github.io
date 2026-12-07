'use strict';
const $ = id => document.getElementById(id);
const data = JSON.parse($('episode-data').textContent);
const stage = $('stage');
const pages = data.pages;
const end = pages.length - 1;
const key = 'work.' + data.work;
const settings = readingStore.get('settings');
const params = new URLSearchParams(location.search);
const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, Number(value) || 0));
const saved = history.state?.reader;
let position = clamp(Math.floor(saved?.page ?? params.get('p') ?? 1) - 1, 0, end);
let offset = clamp(saved?.offset ?? params.get('offset'), 0, 1);
let group = [];
let sheets = [];
let preload;
let finished = false;
let frame = 0;
let saveTimer = 0;
let size = '';
for (const [id, fallback] of Object.entries({
  mode: data.format === 'webtoon' ? 'vertical' : 'horizontal',
  layout: 'single', theme: 'black', zoom: '1'
})) {
  const select = $(id);
  select.value = [...select.options].some(option => option.value === settings[id]) ? settings[id] : fallback;
}
function vertical() { return $('mode').value === 'vertical'; }
function spread() { return !vertical() && $('layout').value === 'spread' && stage.clientWidth >= 680; }
function firstInGroup(index) {
  if (!spread() || (data.coverSingle && index === 0)) return index;
  const start = data.coverSingle ? 1 : 0;
  return start + 2 * Math.floor((index - start) / 2);
}
function stash() {
  clearTimeout(saveTimer);
  const previous = readingStore.get(key);
  const read = new Set(Array.isArray(previous.read) ? previous.read : []);
  if (finished) read.add(data.episode);
  const location = {episode:data.episode, page:position + 1, offset};
  readingStore.set(key, {...location, read:[...read]});
  readingStore.set('last', {work:data.work, ...location});
  try { history.replaceState({reader:location}, ''); } catch { /* Optional browser history. */ }
}
function refresh(deferSave = false) {
  const last = vertical() ? position : group[group.length - 1];
  $('count').value = (vertical() || group.length === 1 ? position + 1 : (group[0]+1)+'–'+(last+1)) + ' / ' + pages.length;
  $('seek').value = position + 1;
  $('backward').disabled = vertical() ? position === 0 : group[0] === 0;
  $('forward').disabled = last === end;
  const finalImage = stage.querySelector('[data-index="'+end+'"] img');
  const bottomReached = !vertical() || stage.scrollTop + stage.clientHeight >= stage.scrollHeight - 2;
  if (last === end && bottomReached && finalImage?.naturalWidth) finished = true;
  if (deferSave) {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(stash, 160);
  } else stash();
}
function sheet(index, width, height, lazy) {
  const figure = document.createElement('figure');
  figure.className = 'sheet';
  figure.dataset.index = index;
  figure.style.width = width + 'px';
  figure.style.height = height + 'px';
  const img = new Image();
  img.alt = (index + 1) + 'ページ';
  img.draggable = false;
  img.loading = lazy ? 'lazy' : 'eager';
  const status = document.createElement('span');
  status.textContent = '読み込み中…';
  const retry = document.createElement('button');
  retry.hidden = true;
  retry.textContent = '画像を再読み込み';
  img.onload = () => {
    status.hidden = true;
    if (index === end && figure.isConnected) refresh();
  };
  img.onerror = () => { status.hidden = true; retry.hidden = false; };
  retry.onclick = () => {
    retry.hidden = true;
    status.hidden = false;
    img.src = pages[index].src + '?retry=' + Date.now();
  };
  img.src = pages[index].src;
  figure.append(img, status, retry);
  return figure;
}
function scrollToPosition() {
  const target = sheets[position];
  if (target) stage.scrollTop = target.offsetTop + offset * target.offsetHeight;
}
function render() {
  cancelAnimationFrame(frame);
  stage.replaceChildren();
  stage.style.overflowY = vertical() ? 'scroll' : 'auto';
  stage.style.touchAction = !vertical() && Number($('zoom').value) <= 1 ? 'pan-y pinch-zoom' : 'auto';
  stage.style.setProperty('--canvas', {black:'#15171d',gray:'#737781',white:'#fff'}[$('theme').value]);
  const zoom = Number($('zoom').value);
  const track = document.createElement('div');
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  size = stage.offsetWidth + '/' + stage.offsetHeight;
  if (vertical()) {
    track.className = 'vertical ' + data.format;
    sheets = pages.map((page,i) => {
      const w = Math.min(width, 960) * zoom;
      return sheet(i, w, w * page.height / page.width, Math.abs(i-position)>1);
    });
    track.append(...sheets);
    stage.append(track);
    scrollToPosition();
  } else {
    track.className = 'track';
    const first = firstInGroup(position);
    group = [first];
    if (spread() && first < end && !(data.coverSingle && first === 0)) group.push(first+1);
    sheets = group.map(i => {
      const page = pages[i];
      const scale = Math.min(width / group.length / page.width, height / page.height) * zoom;
      return sheet(i, page.width * scale, page.height * scale, false);
    });
    track.append(...sheets);
    stage.append(track);
    stage.scrollTop = 0;
    stage.scrollLeft = stage.scrollWidth;
    const next = group[group.length-1]+1;
    if (next <= end && !navigator.connection?.saveData) {
      preload = new Image();
      preload.fetchPriority = "low";
      preload.src = pages[next].src;
    }
  }
  refresh();
}
function trackScroll() {
  if (!vertical() || !sheets.length) return;
  let low = 0, high = end;
  while (low < high) {
    const mid = Math.ceil((low+high)/2);
    if (sheets[mid].offsetTop <= stage.scrollTop + 1) low = mid;
    else high = mid - 1;
  }
  position = stage.scrollTop > 0 && stage.scrollTop + stage.clientHeight >= stage.scrollHeight-1 ? end : low;
  offset = clamp((stage.scrollTop - sheets[position].offsetTop) / sheets[position].offsetHeight, 0, 1);
  refresh(true);
}
stage.addEventListener('scroll', () => {
  if (vertical()) {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(trackScroll);
  }
}, {passive:true});
window.addEventListener('pagehide', () => {
  if (vertical()) trackScroll();
  stash();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && vertical()) { trackScroll(); stash(); }
});
function go(index) {
  position = clamp(index, 0, end);
  offset = 0;
  if (vertical()) { scrollToPosition(); refresh(); }
  else render();
}
function step(delta) {
  if (vertical()) go(position + delta);
  else if (delta > 0 && group.at(-1) < end) go(group.at(-1)+1);
  else if (delta < 0 && group[0] > 0) go(firstInGroup(group[0]-1));
}
$('seek').max = pages.length;
$('seek').oninput = () => go(Number($('seek').value)-1);
$('forward').onclick = () => step(1);
$('backward').onclick = () => step(-1);
const dialog = $('settings-dialog');
$('settings').onclick = () => dialog.showModal();
$('done').onclick = () => dialog.close();
for (const id of ['mode','layout','theme','zoom']) {
  $(id).onchange = () => {
    settings[id] = $(id).value;
    readingStore.set('settings',settings);
    render();
  };
}
function quiet(on) {
  $('reader').classList.toggle('quiet',on);
  $('show').hidden = !on;
  (on ? $('show') : $('hide')).focus();
  render();
}
$('hide').onclick = () => quiet(true);
$('show').onclick = async () => {
  if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
  quiet(false);
};
$('full').onclick = async () => {
  dialog.close();
  try { await document.documentElement.requestFullscreen?.(); } catch { /* Focus mode below. */ }
  quiet(true);
};
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) quiet(false); });
document.addEventListener('keydown', event => {
  if (dialog.open || event.target.matches('input, select')) return;
  if (event.key === 'Escape' && $('reader').classList.contains('quiet')) quiet(false);
  if (['ArrowLeft','ArrowRight'].includes(event.key)) {
    event.preventDefault();
    step(event.key === 'ArrowLeft' ? 1 : -1);
  }
});
let start = null;
stage.addEventListener('pointerdown', event => {
  start = event.isPrimary && !event.target.closest('button') ? [event.clientX,event.clientY] : null;
});
stage.addEventListener('pointercancel', () => { start = null; });
stage.addEventListener('pointerup', event => {
  if (!start || !event.isPrimary) return;
  const dx = event.clientX-start[0], dy = event.clientY-start[1];
  start = null;
  if (!vertical() && Number($('zoom').value)<=1 && Math.abs(dx)>40 && Math.abs(dx)>Math.abs(dy)*1.3) {
    step(dx>0 ? 1 : -1);
  } else if (Math.hypot(dx,dy)<10) {
    const x = (event.clientX-stage.getBoundingClientRect().left)/stage.clientWidth;
    if (!vertical() && x<0.3) step(1);
    else if (!vertical() && x>0.7) step(-1);
    else quiet(!$('reader').classList.contains('quiet'));
  }
});
render();
new ResizeObserver(() => {
  if (size !== stage.offsetWidth+'/'+stage.offsetHeight) render();
}).observe(stage);
