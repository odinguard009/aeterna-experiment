/* ---------------------------------------------------------------------
   PROFILE PICTURE (owner review 2026-12-25): an icon cut out of the X-Rare card an anime character played, or a picture of your own, with a frame and a
   filter. The icons are no new files: each is a window on the card picture the game already shows (cx, cy = centre, w = width, as parts of the card);
   without card pictures (offline file) the tile shows a letter. Who plays which card: the character, card and episode pages of the Battle Spirits Wiki.
   Stored on this device only: bse.avatar.v1 (card id, 'cb:<card id>' for a drawn chibi of 13pz-chibi.js, 'chibi' for the one made by the player, or 'own'), bse.avatar.look.v1 ('frame|filter'), the own picture in the image store under '~avatar'.
   Icons and filters are free; frames open with the rank. Display only.
   --------------------------------------------------------------------- */
/** @type {[string, string, number, number, number][]} card id, character, cx, cy, w */
const AVATARS = [
  ['BS01-X01', 'Toppa Bashin', .55, .33, .66], ['BS09-X35', 'Dan Bashin', .42, .27, .6], ['BS06-X24', 'Yuuki Momose', .45, .32, .6], ['BS06-X23', 'Kajitsu Momose', .5, .34, .7],
  ['BS06-X22', 'Mai Viole', .55, .3, .6], ['BS07-X26', 'Kenzo Hyoudo', .45, .34, .64], ['BS03-X12', 'Hideto Suzuri', .58, .33, .64], ['BS10-X04', 'Barone', .42, .28, .6],
  ['BS10-X01', 'Otherworld King', .42, .35, .62], ['BS01-X02', 'Suiren', .4, .3, .62], ['BS04-X15', 'Gaana', .5, .31, .62], ['BS14-X01', 'Hajime Hinobori', .45, .3, .62],
  ['BS21-X01', 'Tsurugi Tatewaki', .45, .28, .62], ['BS20-X04', 'Yaiba', .5, .27, .66], ['BS28-X03', 'Rei', .48, .2, .52], ['BS23-X02', 'Suou Rakels', .5, .24, .62],
  ['BS31-X01', 'Yukimura Rekka', .47, .22, .5], ['BS39-X01', 'Shunta Mogami', .48, .3, .62], ['BS35-X03', 'Yoku Albatrosa', .55, .3, .62]];
const AV_FRAMES = [['theme', 'Theme', 0], ['silver', 'Silver', 0], ['crimson', 'Crimson', 0], ['neon', 'Neon', 1], ['gold', 'Gold', 2], ['royal', 'Royal', 3], ['prism', 'Prism', 5]];      // the number: rank index that opens it
const AV_FILTERS = [['none', 'None'], ['vivid', 'Vivid'], ['mono', 'Mono'], ['sepia', 'Sepia'], ['frost', 'Frost'], ['ember', 'Ember']];
const AVATAR_KEY = 'bse.avatar.v1', AVATAR_LOOK = 'bse.avatar.look.v1', AVATAR_IMG = '~avatar';
const AVPIC = { blob: null, url: '' };
const avStored = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
const avStore = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* blocked: this visit only */ } };
const avId = v => (v === 'own' || (v === 'chibi' && CB_MINE) || cbPreset(v) || AVATARS.some(a => a[0] === v) ? v : AVATARS[0][0]);      // also turns the colours of v0.134 - v0.273 into the first icon
let AVATAR = avId(avStored(AVATAR_KEY, '')), [AV_FRAME, AV_FILTER] = avStored(AVATAR_LOOK, 'theme|none').split('|');
const avOpen = f => { const x = AV_FRAMES.find(q => q[0] === f); return !!x && Number(x[2]) <= rankOf(profileStats().won).i; };
if (!AV_FRAMES.some(f => f[0] === AV_FRAME)) AV_FRAME = 'theme';
if (!AV_FILTERS.some(f => f[0] === AV_FILTER)) AV_FILTER = 'none';
/** The picture inside the frame. A picture that does not load leaves the letter visible. */
function avatarInner(id = AVATAR) {
  const a = AVATARS.find(x => x[0] === id) || AVATARS[0];
  const cb = id === 'chibi' ? CB_MINE && chibiSVG(CB_MINE.look) : cbPreset(id) && chibiArt(id.slice(3)); if (cb) return `<i class="cb-i">${cb}</i>`;
  if (id === 'own') return `<b>★</b>${AVPIC.url ? `<i style="background-image:url('${AVPIC.url}');background-size:cover;background-position:center"></i>` : ''}`;
  const src = cardImgSrc(a[0], true), [, name, cx, cy, w] = a, h = 983 / 675, pos = (c, k) => Math.max(0, Math.min(100, Math.round((c * k / w - .5) / (k / w - 1) * 1000) / 10));      // CSS background position of a window with its centre at c
  return `<b>${esc(name[0])}</b>${src ? `<i style="background-image:url('${src}');background-size:${Math.round(100 / w)}% auto;background-position:${pos(cx, 1)}% ${pos(cy, h)}%"></i>` : ''}`;
}
const avatarCls = (frame = AV_FRAME, filter = AV_FILTER) => `pav fr-${frame} fl-${filter}`;
const avatarHTML = size => `<span class="${avatarCls()}" style="--s:${size}px" aria-hidden="true">${avatarInner()}</span>`;
/** Every place outside the Profile page that shows the picture: the header chips */
function avatarSync() { for (const e of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('.av-me'))) { e.className = 'av-me ' + avatarCls(); e.innerHTML = avatarInner(); } const n = $('pc-name'); if (n) n.textContent = pfName(); }
function avatarChanged() { avStore(AVATAR_KEY, AVATAR); avStore(AVATAR_LOOK, AV_FRAME + '|' + AV_FILTER); avatarSync(); if ($('view-profile').classList.contains('active')) renderProfilePage(); const d = $('av-dlg'); if (d) d.outerHTML = avatarDialogHTML(); }
function setAvatar(v) { if (v === 'own' ? !AVPIC.url : avId(v) !== v) return; AVATAR = v; avatarChanged(); }
function setAvatarLook(v) {
  const [k, x] = String(v).split(':');
  if (k === 'frame' && avOpen(x)) AV_FRAME = x; else if (k === 'filter' && AV_FILTERS.some(f => f[0] === x)) AV_FILTER = x; else return;
  avatarChanged();
}
function avatarUse(blob) { if (AVPIC.url) URL.revokeObjectURL(AVPIC.url); AVPIC.blob = blob || null; AVPIC.url = blob ? URL.createObjectURL(blob) : ''; avatarSync(); }
/** Own picture: the middle square, 256 px; it never leaves this device. Returns '' or why it was not used. */
async function avatarUpload(file) {
  let blob = null;
  try {
    const bmp = await createImageBitmap(file), n = Math.min(bmp.width, bmp.height), cv = document.createElement('canvas'); cv.width = cv.height = 256;
    cv.getContext('2d').drawImage(bmp, (bmp.width - n) / 2, (bmp.height - n) / 2, n, n, 0, 0, 256, 256);
    blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', .88));
  } catch (e) { /* not a picture this browser can read */ }
  if (!blob) { avatarSay('This file is not a picture that can be used.'); return false; }
  avatarUse(blob); AVATAR = 'own'; avatarChanged();
  const kept = await idbTx('readwrite', st => st.put(blob, AVATAR_IMG));
  avatarSay(kept ? 'Your picture is set. It stays on this device.' : 'Your picture is set for this visit (the browser blocks saving).'); return true;
}
function avatarSay(t) { const e = $('av-say'); if (e) e.textContent = t; }
function avatarDialogHTML() {
  const opt = (on, act, v, label, inner, lock) => `<button type="button" class="av-o${on ? ' on' : ''}" data-a="${act}" data-v="${v}" aria-pressed="${on}"${lock ? ` disabled title="Opens at rank ${esc(lock)}"` : ''}>${inner}<span>${esc(label)}</span></button>`;
  const pic = (id, fr, fl) => `<span class="${avatarCls(fr, fl)}" style="--s:52px" aria-hidden="true">${avatarInner(id)}</span>`;
  const cb = cbPreset(AVATAR), id = cb ? cb[0] : AVATAR === 'chibi' && CB_MINE ? CB_MINE.id : AVATAR, who = AVATAR === 'own' ? 'Your own picture' : AVATAR === 'chibi' ? 'Your own chibi' : (cb || AVATARS.find(a => a[0] === AVATAR) || AVATARS[0])[1], era = CBM.era || cbEraOf(AVATAR);
  return `<div id="av-dlg"><div class="av-top">${avatarHTML(84)}<div><b>${esc(who)}</b><span class="sub" translate="no">${esc(CARDS[id] ? CARDS[id].name : '')}</span>
    <label class="btn sm ae-upl"><span>Upload picture</span><input id="in-avatar" type="file" accept="image/*" aria-label="Upload your own profile picture"></label></div></div><div id="av-say" class="sub" role="status"></div>
    <div class="sec">Chibi Key Spirits</div><div class="row cb-top"><select class="in" id="cb-era" aria-label="Chibi group">${CHIBIS.map(([n]) => `<option${n === era ? ' selected' : ''}>${n}</option>`).join('')}</select><button type="button" class="btn sm" data-a="cb-open">Make Your Own</button></div>
    <div class="av-g cb-g">${(CHIBIS.find(e => e[0] === era) || CHIBIS[0])[1].map(x => opt(AVATAR === 'cb:' + x[0], 'avatar', 'cb:' + x[0], x[1], pic('cb:' + x[0]))).join('')}</div>
    ${CB_MINE || AVPIC.url ? `<div class="sec">Your Own</div><div class="av-g">${CB_MINE ? opt(AVATAR === 'chibi', 'avatar', 'chibi', 'My chibi', pic('chibi')) : ''}${AVPIC.url ? opt(AVATAR === 'own', 'avatar', 'own', 'My picture', pic('own')) : ''}</div>` : ''}
    <div class="sec">Card Pictures</div><div class="av-g">${AVATARS.map(a => opt(AVATAR === a[0], 'avatar', a[0], a[1], pic(a[0]))).join('')}</div>
    <div class="sec">Frame</div><div class="av-g">${AV_FRAMES.map(([k, n, r]) => opt(AV_FRAME === k, 'av-look', 'frame:' + k, avOpen(k) ? n : `${n} 🔒`, pic(AVATAR, k), avOpen(k) ? '' : RANKS[r].n)).join('')}</div>
    <div class="sec">Filter</div><div class="av-g">${AV_FILTERS.map(([k, n]) => opt(AV_FILTER === k, 'av-look', 'filter:' + k, n, pic(AVATAR, AV_FRAME, k))).join('')}</div>
    <div class="db-io-hint">Locked frames open as your rank rises.</div></div>`;
}
const avatarDialog = () => { CBM.open = false; CBM.era = ''; return modal({ uiOnly: true, wide: true, title: 'Choose your avatar', html: avatarDialogHTML(), buttons: [{ label: 'Done', cls: 'primary cancel', value: null }] }); };
