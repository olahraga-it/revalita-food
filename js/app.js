/* =====================================================================
 * app.js — Revalita Food And Drink (PWA)
 * Halaman pelanggan (menu, keranjang, QRIS, pesan via WhatsApp) dan
 * panel admin (menu, berita, pesanan, pengaturan) yang terhubung ke GAS.
 * ===================================================================== */
(function () {
  'use strict';

  const APP_VERSION = '2.0.0';
  const CFG = window.APP_CONFIG || {};
  const GAS_URL = String(CFG.GAS_URL || '').trim();
  const GAS_OK = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(GAS_URL);
  const NAMA_TOKO = 'Revalita Food And Drink';
  const K = { boot: 'rv_boot_v3', cart: 'rv_cart', name: 'rv_name', admin: 'rv_admin', last: 'rv_last_order', tab: 'rv_admin_tab' };
  const FRESH_MS = 60 * 1000;            // data dianggap segar 1 menit (tidak menembak server)
  const STATUS = ['Baru', 'Diproses', 'Selesai', 'Batal'];

  const DEF_SETTINGS = {
    wa_number: '6285259385869',
    address: 'Jl. Raya Dasuk, Desa Kerta Timur (Sebelah Timur Kantor Kecamatan Dasuk)',
    hours: '10:00 - 21:00 WIB',
    store_open: '1',
    qris_image: 'https://image2url.com/r2/default/files/1772857488653-fe1b389f-399b-492e-bacd-f65ddebd7d7d.jpg',
    announcement: ''
  };

  // Dipakai HANYA bila server belum bisa dihubungi dan belum ada data tersimpan
  const FALLBACK_MENU = [
    { id: 'AGHN', name: 'Ayam Geprek Hemat + Nasi', desc: 'Nasi Ayam Geprek dengan free Air Cleo Mini.', price: 11000, category: 'Makanan', image: 'https://image2url.com/r2/default/files/1772943541142-10f1a927-b657-4e19-8bf8-dfbbdbd39cd3.jpg' },
    { id: 'AGTN', name: 'Ayam Geprek Tanpa Nasi', desc: 'Ayam Geprek yang gurih tanpa nasi.', price: 11000, category: 'Makanan', image: 'https://www.image2url.com/r2/default/images/1791252661127-3d341458-86ab-4876-8323-c3614c2ae394.jpg' },
    { id: 'MDW', name: 'Mie Dower', desc: 'Mie goreng bumbu khas Jawa dengan toping abon ayam.', price: 10000, category: 'Makanan', image: 'https://image2url.com/r2/default/files/1772943808762-8088c462-132a-4ac7-82ea-340f30f955c6.jpeg' },
    { id: 'IAGTN', name: 'Indomie Ayam Geprek', desc: 'Indomie ayam geprek tanpa nasi.', price: 15000, category: 'Makanan', image: 'https://image2url.com/r2/default/files/1772944134530-d2cd7c96-14d8-4ad5-9187-826d3619d9e5.jpg' },
    { id: 'TGN', name: 'Telur Geprek + Nasi', desc: 'Dengan telur dadar dengan campuran tepung yang gurih.', price: 11000, category: 'Makanan', image: 'https://image2url.com/r2/default/files/1772944464408-450969b3-5b10-4ea0-9943-eee222e58b25.jpg' },
    { id: 'BTGC', name: 'Batagor Campur', desc: 'Baso tahu goreng dengan bumbu kacang yang gurih.', price: 10000, category: 'Makanan', image: 'https://image2url.com/r2/default/files/1772947018690-ba6af0b8-7942-4ce9-a1d1-694bf3991511.png' },
    { id: 'AGRN', name: 'Ayam Geprek Reguler + Nasi', desc: 'Free air botol cleo mini', price: 14000, category: 'Makanan', image: 'https://image2url.com/r2/default/files/1772948780343-1e4f344f-2ea9-465b-a6c8-8c60c96e6c92.png' },
    { id: 'IC', name: 'Es Kopi Susu', desc: 'Kopi espresso, susu segar, dan gula aren nusantara.', price: 6000, category: 'Minuman', image: 'https://image2url.com/r2/default/files/1772944977604-df66e841-5c90-4059-83e3-0184dd76373a.jpeg' },
    { id: 'STJ', name: 'Es Teh Jumbo Ahank', desc: 'Teh racikan berkwalitas premium,gelas jumbo.', price: 4000, category: 'Minuman', image: 'https://image2url.com/r2/default/files/1772947331022-a9ac7762-db27-422c-81dc-1d777f92b58d.png' },
    { id: 'STM', name: 'Es Teh Mini Ahank', desc: 'Teh racikan berkwalitas premium, gelas jumbo.', price: 2000, category: 'Minuman', image: 'https://image2url.com/r2/default/files/1772945535316-788494b7-8c24-4539-992e-c3651835fe43.jpg' },
    { id: 'SJR', name: 'Es Jeruk Jumbo Ahank', desc: 'Jeruk buah segar pilihan.', price: 5000, category: 'Minuman', image: 'https://image2url.com/r2/default/files/1772950223990-6920a0db-5070-4bc0-9cd1-9189db3e771c.png' }
  ];

  const PH = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='400' height='300' viewBox='0 0 400 300'><rect width='400' height='300' fill='#e5e7eb'/><text x='200' y='158' font-family='sans-serif' font-size='18' fill='#9ca3af' text-anchor='middle'>Tidak ada gambar</text></svg>");

  /* ---------------- utilitas ---------------- */
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rupiah = (n) => 'Rp ' + String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* penyimpanan penuh/diblokir */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* abaikan */ } }
  };
  const jamSekarang = () => new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

  let toastT;
  function toast(msg, type) {
    const t = $('toast');
    t.textContent = msg;
    t.className = 'toast show' + (type ? ' ' + type : '');
    clearTimeout(toastT);
    toastT = setTimeout(() => { t.className = 'toast'; }, type === 'err' ? 4500 : 3000);
  }

  let topbarKind = '';
  function topbar(kind, html, cls) {
    const b = $('topbar');
    if (!html) { if (!kind || kind === topbarKind) { b.classList.add('hidden'); topbarKind = ''; } return; }
    if (topbarKind === 'update' && kind !== 'update') return; // pemberitahuan versi baru paling penting
    topbarKind = kind;
    b.innerHTML = html;
    b.className = 'fixed top-0 inset-x-0 z-[120] text-center text-xs font-medium px-4 py-2 ' + cls;
  }

  function busy(btn, on, label) {
    if (!btn) return;
    if (on) {
      if (!btn.dataset.html) btn.dataset.html = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> ' + esc(label || 'Menyimpan...');
    } else {
      btn.disabled = false;
      if (btn.dataset.html) btn.innerHTML = btn.dataset.html;
      delete btn.dataset.html;
    }
  }

  const loadingHTML = (t) => '<div class="text-center text-gray-500 py-6 text-sm"><i class="fas fa-sync-alt fa-spin mr-2"></i> ' + esc(t) + '</div>';
  const emptyHTML = (t) => '<div class="text-center text-gray-500 py-6 text-sm">' + esc(t) + '</div>';

  /* ---------------- API ke Google Apps Script ---------------- */
  async function request(url, init, timeout) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeout);
    try {
      const res = await fetch(url, Object.assign({ signal: ctrl.signal, redirect: 'follow', credentials: 'omit' }, init));
      if (!res.ok) throw new Error('Server membalas HTTP ' + res.status);
      try { return await res.json(); } catch (e) { throw new Error('Server membalas tidak valid. Periksa URL /exec dan akses "Siapa saja".'); }
    } catch (e) {
      if (e.name === 'AbortError') throw new Error('Server terlalu lama merespons. Periksa koneksi internet.');
      if (e instanceof TypeError) throw new Error('Tidak bisa terhubung ke server. Periksa koneksi internet.');
      throw e;
    } finally {
      clearTimeout(t);
    }
  }
  function apiGet(params, timeout) {
    return request(GAS_URL + '?' + new URLSearchParams(params).toString(), { method: 'GET' }, timeout || 15000);
  }
  function apiPost(body, opt) {
    opt = opt || {};
    // text/plain = "simple request" → tanpa preflight OPTIONS yang ditolak GAS
    return request(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), keepalive: !!opt.keepalive }, opt.timeout || 30000);
  }

  /* ================================================================
   * HALAMAN PELANGGAN
   * ================================================================ */
  const S = { menus: [], news: [], settings: Object.assign({}, DEF_SETTINGS), v: '', loaded: false, cat: 'Semua', q: '', cart: {}, pendingNews: null };
  const cartRaw = store.get(K.cart, {});
  S.cart = cartRaw && typeof cartRaw === 'object' ? cartRaw : {};

  function applyData(d) {
    S.menus = Array.isArray(d.menus) ? d.menus : [];
    S.news = Array.isArray(d.news) ? d.news : [];
    S.settings = Object.assign({}, DEF_SETTINGS, d.settings || {});
    S.v = d.v || '';
    // buang isi keranjang yang menunya sudah dihapus
    let ubah = false;
    Object.keys(S.cart).forEach((id) => { if (!byId(id)) { delete S.cart[id]; ubah = true; } });
    if (ubah) saveCart();
  }

  function useFallback() {
    applyData({ v: '', menus: FALLBACK_MENU, news: [], settings: DEF_SETTINGS });
    S.loaded = true;
    renderCustomer();
  }

  let syncing = null;
  function sync(force) {
    if (!GAS_OK) return Promise.resolve();
    const c = store.get(K.boot, null);
    if (!force && S.loaded && c && Date.now() - c.t < FRESH_MS) return Promise.resolve();
    if (syncing) return syncing;
    syncing = (async () => {
      try {
        let res;
        try { res = await apiGet({ action: 'boot', v: S.v || '' }); }
        catch (e) { await sleep(800); res = await apiGet({ action: 'boot', v: S.v || '' }); }
        if (!res || !res.success) throw new Error((res && res.message) || 'Server membalas tidak valid.');
        if (res.same && c) {
          c.t = Date.now();
          store.set(K.boot, c);
        } else {
          const d = { v: res.v, menus: res.menus, news: res.news, settings: res.settings };
          store.set(K.boot, { t: Date.now(), d: d });
          applyData(d);
          S.loaded = true;
          renderCustomer();
        }
        topbar('offline', '');
      } catch (e) {
        console.warn('Sinkronisasi gagal:', e.message);
        if (!S.loaded) useFallback();
        topbar('offline', '<i class="fas fa-wifi mr-1"></i> ' + esc(navigator.onLine ? 'Server belum bisa dihubungi — menampilkan menu tersimpan.' : 'Sedang offline — menampilkan menu tersimpan.'), 'bg-gray-800 text-white');
      } finally {
        syncing = null;
      }
    })();
    return syncing;
  }

  const isOpen = () => String(S.settings.store_open) !== '0';
  const byId = (id) => S.menus.find((m) => m.id === id);

  function renderCustomer() {
    renderStore();
    renderMenu();
    renderNews();
    updateCart();
    if (S.pendingNews && S.news.some((n) => n.id === S.pendingNews)) {
      openNews(S.pendingNews, false);
      S.pendingNews = null;
    }
  }

  function renderStore() {
    const s = S.settings;
    $('store-address').textContent = s.address || DEF_SETTINGS.address;
    $('store-hours').textContent = s.hours || DEF_SETTINGS.hours;
    const st = $('store-status');
    st.className = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold ' + (isOpen() ? 'bg-green-500/90' : 'bg-red-500/90');
    st.lastElementChild.textContent = isOpen() ? 'Buka' : 'Tutup';
    $('announce').classList.toggle('hidden', !s.announcement);
    $('announce-text').textContent = s.announcement || '';
    const qr = $('qr-img');
    const src = s.qris_image || DEF_SETTINGS.qris_image;
    if (qr.getAttribute('src') !== src) qr.setAttribute('src', src);
  }

  function renderMenu() {
    const box = $('menu-container');
    const q = S.q.toLowerCase();
    const list = S.menus.filter((m) => (S.cat === 'Semua' || m.category === S.cat) && (!q || (m.name + ' ' + m.desc).toLowerCase().indexOf(q) > -1));
    box.innerHTML = list.map(cardHTML).join('');
    $('menu-empty').classList.toggle('hidden', list.length > 0 || !S.loaded);
  }

  function cardHTML(m) {
    const habis = m.available === false;
    return '<div class="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col hover:shadow-md transition-shadow' + (habis ? ' opacity-75' : '') + '">' +
      '<div class="relative pb-[70%] overflow-hidden bg-gray-100">' +
        '<img loading="lazy" decoding="async" src="' + esc(m.image || PH) + '" alt="' + esc(m.name) + '" class="absolute inset-0 w-full h-full object-cover transition-transform hover:scale-105 duration-300' + (habis ? ' grayscale' : '') + '">' +
        '<div class="absolute top-2 left-2 bg-white/90 backdrop-blur-sm text-xs font-bold text-brand-600 px-2 py-1 rounded-md shadow-sm">' + esc(m.category) + '</div>' +
        (habis ? '<div class="absolute inset-0 flex items-center justify-center"><span class="bg-gray-900/80 text-white text-xs font-bold px-3 py-1 rounded-full tracking-wide">HABIS</span></div>' : '') +
      '</div>' +
      '<div class="p-3 flex flex-col flex-1">' +
        '<h3 class="font-semibold text-gray-800 text-sm md:text-base leading-tight mb-1">' + esc(m.name) + '</h3>' +
        '<p class="text-[11px] md:text-xs text-gray-500 line-clamp-2 mb-2 flex-1">' + esc(m.desc) + '</p>' +
        '<div class="font-bold text-brand-600 text-sm md:text-base mb-3">' + rupiah(m.price) + '</div>' +
        '<div data-slot="' + esc(m.id) + '">' + qtyHTML(m) + '</div>' +
      '</div></div>';
  }

  function qtyHTML(m) {
    if (m.available === false) return '<button type="button" disabled class="w-full bg-gray-100 text-gray-400 border border-gray-200 font-medium py-1.5 rounded-xl text-sm cursor-not-allowed">Habis</button>';
    const q = S.cart[m.id] || 0;
    const id = esc(m.id);
    if (!q) return '<button type="button" data-act="add" data-id="' + id + '" class="w-full bg-brand-50 hover:bg-brand-100 text-brand-600 border border-brand-200 font-medium py-1.5 rounded-xl text-sm transition-colors active:scale-95"><i class="fas fa-plus mr-1"></i> Tambah</button>';
    return '<div class="flex items-center justify-between bg-brand-50 rounded-xl p-1 border border-brand-200">' +
      '<button type="button" data-act="dec" data-id="' + id + '" aria-label="Kurangi" class="w-8 h-8 rounded-lg bg-white text-brand-600 shadow-sm flex items-center justify-center hover:bg-gray-50 active:scale-95 transition-all"><i class="fas fa-minus text-xs"></i></button>' +
      '<span class="font-bold text-brand-700 text-sm">' + q + '</span>' +
      '<button type="button" data-act="add" data-id="' + id + '" aria-label="Tambah" class="w-8 h-8 rounded-lg bg-brand-500 text-white shadow-sm flex items-center justify-center hover:bg-brand-600 active:scale-95 transition-all"><i class="fas fa-plus text-xs"></i></button>' +
      '</div>';
  }

  function updateSlot(id) {
    const m = byId(id);
    const slot = document.querySelector('[data-slot="' + CSS.escape(id) + '"]');
    if (slot && m) slot.innerHTML = qtyHTML(m);
  }

  /* ---------------- berita ---------------- */
  function renderNews() {
    const sec = $('news-section');
    const box = $('news-container');
    if (!S.news.length) { sec.classList.add('hidden'); box.innerHTML = ''; return; }
    sec.classList.remove('hidden');
    box.innerHTML = S.news.map((n) =>
      '<button type="button" data-act="open-news" data-id="' + esc(n.id) + '" class="w-full text-left flex gap-4 bg-white p-3 rounded-xl shadow-sm border border-gray-100 hover:shadow-md hover:border-brand-200 transition-all group">' +
        '<img loading="lazy" decoding="async" src="' + esc(n.image || PH) + '" alt="" class="w-24 h-24 md:w-32 md:h-32 object-cover rounded-lg shrink-0 group-hover:scale-105 transition-transform duration-300">' +
        '<div class="flex flex-col justify-center py-1 flex-1 min-w-0">' +
          '<h3 class="font-bold text-gray-800 text-sm md:text-base leading-snug mb-1 line-clamp-2 group-hover:text-brand-600 transition-colors">' + esc(n.title) + '</h3>' +
          '<p class="text-[10px] md:text-xs text-brand-500 font-medium mb-1.5"><i class="far fa-clock mr-1"></i> ' + esc(n.date) + '</p>' +
          '<p class="text-xs text-gray-500 line-clamp-2 leading-relaxed">' + esc(n.content) + '</p>' +
        '</div></button>').join('');
  }

  function openNews(id, push) {
    const n = S.news.find((x) => x.id === id);
    if (!n) return;
    $('news-detail-image').src = n.image || PH;
    $('news-detail-title').textContent = n.title;
    $('news-detail-date').innerHTML = '<i class="far fa-clock mr-1"></i> ' + esc(n.date);
    $('news-detail-content').textContent = n.content;
    if (push !== false) {
      const u = new URL(location.href);
      u.searchParams.set('berita', id);
      history.pushState({ news: id }, '', u);
    }
    openModal('news-modal');
  }

  function closeNews(fromPop) {
    closeModal('news-modal');
    if (fromPop) return;
    if (history.state && history.state.news) { history.back(); return; }
    const u = new URL(location.href);
    if (u.searchParams.has('berita')) { u.searchParams.delete('berita'); history.replaceState(null, '', u); }
  }

  async function shareNews() {
    const url = location.href;
    const title = $('news-detail-title').textContent;
    if (navigator.share) {
      try { await navigator.share({ title: title, url: url }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(url); toast('Link berita berhasil disalin!', 'ok'); }
    catch (e) {
      const ta = document.createElement('textarea');
      ta.value = url; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); toast('Link berita berhasil disalin!', 'ok'); } catch (er) { toast('Gagal menyalin link.', 'err'); }
      ta.remove();
    }
  }

  /* ---------------- keranjang ---------------- */
  function saveCart() { store.set(K.cart, S.cart); }
  function cartAdd(id) {
    const m = byId(id);
    if (!m || m.available === false) return;
    S.cart[id] = Math.min(99, (S.cart[id] || 0) + 1);
    saveCart(); updateSlot(id); updateCart();
  }
  function cartDec(id) {
    if (!S.cart[id]) return;
    S.cart[id]--;
    if (S.cart[id] <= 0) delete S.cart[id];
    saveCart(); updateSlot(id); updateCart();
  }
  function cartRemove(id) {
    delete S.cart[id];
    saveCart(); updateSlot(id); updateCart();
  }
  function cartTotals() {
    let n = 0, total = 0;
    Object.keys(S.cart).forEach((id) => {
      const m = byId(id);
      if (m && m.available !== false) { n += S.cart[id]; total += m.price * S.cart[id]; }
    });
    return { n: n, total: total };
  }

  function updateCart() {
    const t = cartTotals();
    $('cart-count').textContent = t.n;
    $('cart-total').textContent = rupiah(t.total);
    $('qr-total').textContent = rupiah(t.total);
    $('floating-cart').classList.toggle('show', t.n > 0 && !adminMode);
    $('closed-note').classList.toggle('hidden', isOpen());
    $('btn-checkout').disabled = !isOpen();
    if ($('cart-modal').classList.contains('open')) {
      if (!t.n) closeModal('cart-modal');
      else renderCartList();
    }
  }

  function renderCartList() {
    const html = [];
    Object.keys(S.cart).forEach((id) => {
      const m = byId(id);
      if (!m) return;
      const q = S.cart[id];
      const habis = m.available === false;
      html.push('<div class="flex items-center gap-3 bg-white p-3 rounded-xl border border-gray-100' + (habis ? ' opacity-60' : '') + '">' +
        '<img loading="lazy" decoding="async" src="' + esc(m.image || PH) + '" alt="" class="w-16 h-16 object-cover rounded-lg shadow-sm shrink-0">' +
        '<div class="flex-1 min-w-0"><h4 class="font-semibold text-gray-800 text-sm leading-tight">' + esc(m.name) + '</h4>' +
          '<div class="text-brand-600 font-bold text-sm">' + rupiah(m.price) + '</div>' +
          (habis ? '<div class="text-[11px] text-red-500 font-semibold">Sedang habis — tidak ikut dipesan</div>' : '') + '</div>' +
        '<div class="flex flex-col items-end gap-2 shrink-0">' +
          '<button type="button" data-act="remove" data-id="' + esc(id) + '" class="text-red-400 hover:text-red-600 text-xs"><i class="fas fa-trash"></i> Hapus</button>' +
          (habis ? '' : '<div class="flex items-center bg-gray-50 rounded-lg border border-gray-200 p-0.5">' +
            '<button type="button" data-act="dec" data-id="' + esc(id) + '" aria-label="Kurangi" class="w-7 h-7 flex items-center justify-center text-gray-600 active:bg-gray-100 rounded"><i class="fas fa-minus text-[10px]"></i></button>' +
            '<span class="w-6 text-center text-sm font-semibold">' + q + '</span>' +
            '<button type="button" data-act="add" data-id="' + esc(id) + '" aria-label="Tambah" class="w-7 h-7 flex items-center justify-center text-brand-600 active:bg-brand-50 rounded"><i class="fas fa-plus text-[10px]"></i></button></div>') +
        '</div></div>');
    });
    $('cart-items').innerHTML = html.join('');
  }

  function openCart() {
    if (!cartTotals().n) { toast('Keranjang Anda kosong. Pilih menu dulu.'); return; }
    renderCartList();
    updateCart();
    openModal('cart-modal');
  }

  function orderCode() {
    const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const a = new Uint8Array(6);
    (window.crypto || window.msCrypto).getRandomValues(a);
    return 'RV-' + Array.from(a, (b) => abc[b % abc.length]).join('');
  }

  function checkout() {
    if (!isOpen()) { toast('Toko sedang tutup. Pesanan belum bisa dikirim.', 'err'); return; }
    const name = $('customer-name').value.trim();
    const notes = $('customer-notes').value.trim();
    if (!name) { toast('Mohon isi Nama Pemesan.', 'err'); $('customer-name').focus(); return; }
    const items = [];
    const lines = [];
    let total = 0;
    Object.keys(S.cart).forEach((id) => {
      const m = byId(id);
      if (!m || m.available === false) return;
      const q = S.cart[id];
      items.push({ id: id, qty: q });
      total += m.price * q;
      lines.push('- ' + q + 'x ' + m.name + ' (' + rupiah(m.price * q) + ')');
    });
    if (!items.length) { toast('Keranjang kosong.', 'err'); return; }

    // Tekan ulang dengan isi sama → kode pesanan sama (tidak tercatat dobel)
    const sig = JSON.stringify([items, name, notes]);
    const last = store.get(K.last, null);
    const code = last && last.sig === sig && Date.now() - last.t < 30 * 60000 ? last.code : orderCode();
    store.set(K.last, { sig: sig, code: code, t: Date.now() });
    store.set(K.name, name);

    let text = 'Halo *' + NAMA_TOKO + '*,\nSaya ingin pesan Take Away:\n\n*Kode Pesanan:* ' + code + '\n*Atas Nama:* ' + name + '\n';
    if (notes) text += '*Catatan:* ' + notes + '\n';
    text += '\n*Daftar Pesanan:*\n' + lines.join('\n') + '\n\n*Total Tagihan: ' + rupiah(total) + '*\n\n_Bukti pembayaran QRIS dikirim menyusul._\nMohon segera diproses, terima kasih!';
    const wa = 'https://wa.me/' + String(S.settings.wa_number).replace(/\D/g, '') + '?text=' + encodeURIComponent(text);

    const w = window.open(wa, '_blank');
    if (w) { try { w.opener = null; } catch (e) { /* abaikan */ } } else location.href = wa;

    // Catat pesanan di server tanpa menahan pelanggan
    if (GAS_OK) apiPost({ action: 'order', order: { code: code, name: name, notes: notes, items: items } }, { keepalive: true, timeout: 20000 }).catch(() => {});
    toast('Pesanan dibuka di WhatsApp. Jangan lupa kirim bukti transfer.', 'ok');
  }

  function contactAdmin() {
    const wa = 'https://wa.me/' + String(S.settings.wa_number).replace(/\D/g, '') + '?text=' + encodeURIComponent('Halo Admin ' + NAMA_TOKO + ', saya ingin bertanya...');
    const w = window.open(wa, '_blank');
    if (!w) location.href = wa;
  }

  /* ---------------- modal ---------------- */
  function openModal(id) {
    const m = $(id);
    m.classList.add('open');
    m.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => requestAnimationFrame(() => m.classList.add('show')));
    document.body.style.overflow = 'hidden';
  }
  function closeModal(id) {
    const m = $(id);
    if (!m.classList.contains('open')) return;
    m.classList.remove('show');
    m.setAttribute('aria-hidden', 'true');
    setTimeout(() => m.classList.remove('open'), 300);
    if (!document.querySelector('.modal.show')) document.body.style.overflow = '';
  }
  function closeTopModal() {
    const open = Array.from(document.querySelectorAll('.modal.show'));
    if (!open.length) return false;
    const top = open[open.length - 1];
    if (top.id === 'news-modal') closeNews(); else closeModal(top.id);
    return true;
  }

  /* ================================================================
   * PANEL ADMIN
   * ================================================================ */
  const A = { token: null, email: '', menus: [], news: [], settings: {}, tab: (() => { try { return sessionStorage.getItem(K.tab); } catch (e) { return null; } })() || 'menu', orders: [], pollT: null, menuImg: null, newsImg: null, qrisImg: null, settingsDirty: false };
  let adminMode = false;

  const isAdminRoute = () => location.hash === '#admin' || new URLSearchParams(location.search).has('admin');

  function route() {
    adminMode = isAdminRoute();
    $('customer-view').classList.toggle('hidden', adminMode);
    $('wa-float').classList.toggle('hidden', adminMode);
    updateCart();
    if (!adminMode) {
      $('admin-view').classList.add('hidden');
      $('admin-login-view').classList.add('hidden');
      stopPoll();
      document.title = 'Revalita Food And Drink - Pesan Take Away';
      return;
    }
    document.title = 'Admin · Revalita';
    const sess = store.get(K.admin, null);
    if (sess && sess.token && sess.exp > Date.now()) {
      A.token = sess.token;
      A.email = sess.email;
      showAdmin();
    } else {
      showLogin();
    }
  }

  function showLogin() {
    $('admin-view').classList.add('hidden');
    $('admin-login-view').classList.remove('hidden');
    setTimeout(() => $('login-email').focus(), 60);
  }

  function showAdmin() {
    $('admin-login-view').classList.add('hidden');
    $('admin-view').classList.remove('hidden');
    $('admin-email').textContent = A.email || '';
    switchTab(A.tab, true);
    adminLoad();
  }

  function exitAdmin() {
    const u = new URL(location.href);
    u.hash = '';
    u.searchParams.delete('admin');
    history.replaceState(null, '', u.pathname + u.search);
    route();
  }

  function saveSession(r) {
    A.token = r.token;
    A.email = r.email;
    store.set(K.admin, { token: r.token, email: r.email, exp: r.exp });
  }

  function logout(expired) {
    store.del(K.admin);
    A.token = null;
    stopPoll();
    if (expired) toast('Sesi berakhir, silakan login ulang.', 'err');
    showLogin();
  }

  async function adminApi(action, data, opt) {
    if (!GAS_OK) throw new Error('GAS_URL di js/config.js belum diisi.');
    const r = await apiPost(Object.assign({ action: action, token: A.token }, data || {}), opt);
    if (r && r.auth === false) { logout(true); throw new Error(r.message || 'Sesi berakhir.'); }
    if (!r || !r.success) throw new Error((r && r.message) || 'Gagal menghubungi server.');
    return r;
  }

  /** Samakan data pelanggan di perangkat ini dengan hasil perubahan admin. */
  function commitLocal(v) {
    const d = { v: v || S.v, menus: A.menus, news: A.news, settings: A.settings };
    store.set(K.boot, { t: Date.now(), d: d });
    applyData(d);
    S.loaded = true;
    renderCustomer();
  }

  async function adminLoad() {
    if (S.loaded && !A.menus.length) {
      A.menus = S.menus.slice(); A.news = S.news.slice(); A.settings = Object.assign({}, S.settings);
      renderAdminAll();
    } else if (!A.menus.length) {
      $('admin-menu-list').innerHTML = loadingHTML('Sinkronisasi Cloud...');
    }
    $('admin-refresh-icon').classList.add('fa-spin');
    try {
      const r = await adminApi('adminBoot');
      A.menus = r.menus; A.news = r.news; A.settings = Object.assign({}, DEF_SETTINGS, r.settings);
      A.email = r.email;
      $('admin-email').textContent = r.email;
      renderAdminAll();
      commitLocal(r.v);
    } catch (e) {
      toast(e.message, 'err');
    } finally {
      $('admin-refresh-icon').classList.remove('fa-spin');
    }
    if (A.tab === 'orders') loadOrders(true);
  }

  function renderAdminAll() {
    renderAdminMenu();
    renderAdminNews();
    if (!A.settingsDirty) fillSettings();
  }

  function switchTab(tab, noLoad) {
    A.tab = ['menu', 'news', 'orders', 'settings'].indexOf(tab) > -1 ? tab : 'menu';
    try { sessionStorage.setItem(K.tab, A.tab); } catch (e) { /* abaikan */ }
    document.querySelectorAll('.admin-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === A.tab));
    document.querySelectorAll('.admin-pane').forEach((p) => p.classList.toggle('hidden', p.id !== 'tab-' + A.tab));
    if (A.tab === 'orders') { if (!noLoad) loadOrders(false); startPoll(); } else stopPoll();
  }

  /* ---------------- admin: menu ---------------- */
  function renderAdminMenu() {
    const box = $('admin-menu-list');
    if (!A.menus.length) { box.innerHTML = emptyHTML('Belum ada menu. Klik Tambah Menu.'); return; }
    box.innerHTML = A.menus.map((m) => {
      const ada = m.available !== false;
      return '<div class="bg-white p-3 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-3">' +
        '<img loading="lazy" decoding="async" src="' + esc(m.image || PH) + '" alt="" class="w-16 h-16 object-cover rounded-xl bg-gray-50 border border-gray-100 shrink-0' + (ada ? '' : ' grayscale opacity-60') + '">' +
        '<div class="flex-1 min-w-0">' +
          '<h4 class="font-bold text-sm text-gray-800 truncate">' + esc(m.name) + '</h4>' +
          '<p class="text-xs text-gray-500">' + esc(m.category) + ' · <span class="font-bold text-brand-600">' + rupiah(m.price) + '</span></p>' +
          '<label class="mt-1.5 inline-flex items-center gap-2 text-xs font-semibold ' + (ada ? 'text-green-600' : 'text-red-500') + ' cursor-pointer">' +
            '<input type="checkbox" class="switch" data-act="toggle-menu" data-id="' + esc(m.id) + '"' + (ada ? ' checked' : '') + '> ' + (ada ? 'Tersedia' : 'Habis') + '</label>' +
        '</div>' +
        '<div class="flex flex-col gap-1.5 shrink-0">' +
          '<button type="button" data-act="menu-edit" data-id="' + esc(m.id) + '" class="bg-blue-50 text-blue-600 border border-blue-100 px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-blue-100 transition"><i class="fas fa-edit mr-1"></i> Edit</button>' +
          '<button type="button" data-act="menu-del" data-id="' + esc(m.id) + '" class="bg-red-50 text-red-500 border border-red-100 px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-red-100 transition"><i class="fas fa-trash mr-1"></i> Hapus</button>' +
        '</div></div>';
    }).join('');
  }

  function showPreview(imgId, src) {
    const img = $(imgId);
    if (src) { img.src = src; img.classList.remove('hidden'); } else { img.removeAttribute('src'); img.classList.add('hidden'); }
  }

  function openMenuForm(id) {
    const m = id ? A.menus.find((x) => x.id === id) : null;
    $('menu-form-title').textContent = m ? 'Edit Menu' : 'Tambah Menu Baru';
    $('mf-id').value = m ? m.id : '';
    $('mf-name').value = m ? m.name : '';
    $('mf-desc').value = m ? m.desc : '';
    $('mf-price').value = m ? m.price : '';
    $('mf-cat').value = m ? m.category : (A.lastCat || 'Makanan');
    $('mf-available').checked = m ? m.available !== false : true;
    $('mf-image').value = m ? m.image : '';
    $('mf-file').value = '';
    A.menuImg = null;
    showPreview('mf-preview', m && m.image);
    openModal('menu-modal');
    setTimeout(() => $('mf-name').focus(), 320);
  }

  async function submitMenu(e) {
    e.preventDefault();
    const btn = $('btn-save-menu');
    const item = {
      id: $('mf-id').value,
      name: $('mf-name').value.trim(),
      desc: $('mf-desc').value.trim(),
      price: String($('mf-price').value).replace(/\D/g, ''),
      category: $('mf-cat').value,
      available: $('mf-available').checked,
      image: $('mf-image').value.trim()
    };
    if (!item.name || item.price === '') { toast('Nama dan Harga Menu wajib diisi!', 'err'); return; }
    if (A.menuImg) item.imageData = A.menuImg;
    A.lastCat = item.category;
    busy(btn, true, A.menuImg ? 'Mengunggah gambar...' : 'Menyimpan...');
    try {
      const r = await adminApi('saveMenu', { item: item }, { timeout: 90000 });
      const i = A.menus.findIndex((x) => x.id === r.item.id);
      if (i > -1) A.menus[i] = r.item; else A.menus.unshift(r.item);
      renderAdminMenu();
      commitLocal(r.v);
      closeModal('menu-modal');
      toast(r.message || 'Tersimpan di Cloud!', 'ok');
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      busy(btn, false);
    }
  }

  async function toggleMenu(input) {
    const id = input.dataset.id;
    const m = A.menus.find((x) => x.id === id);
    if (!m) return;
    const nilai = input.checked;
    input.disabled = true;
    try {
      const r = await adminApi('toggleMenu', { id: id, available: nilai });
      m.available = nilai;
      commitLocal(r.v);
      toast(r.message, 'ok');
    } catch (err) {
      input.checked = !nilai;
      toast(err.message, 'err');
    } finally {
      renderAdminMenu();
    }
  }

  async function deleteMenu(id) {
    const m = A.menus.find((x) => x.id === id);
    if (!m || !confirm('Hapus menu "' + m.name + '" dari Cloud?')) return;
    const salinan = A.menus.slice();
    A.menus = A.menus.filter((x) => x.id !== id);
    renderAdminMenu();
    try {
      const r = await adminApi('deleteMenu', { id: id });
      commitLocal(r.v);
      toast('Berhasil dihapus dari Cloud.', 'ok');
    } catch (err) {
      A.menus = salinan;
      renderAdminMenu();
      toast(err.message, 'err');
    }
  }

  /* ---------------- admin: berita ---------------- */
  function renderAdminNews() {
    const box = $('admin-news-list');
    if (!A.news.length) { box.innerHTML = emptyHTML('Belum ada berita. Klik Tambah Berita.'); return; }
    box.innerHTML = A.news.map((n) =>
      '<div class="bg-white p-3 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-3">' +
        '<img loading="lazy" decoding="async" src="' + esc(n.image || PH) + '" alt="" class="w-16 h-16 object-cover rounded-xl bg-gray-50 border border-gray-100 shrink-0">' +
        '<div class="flex-1 min-w-0"><h4 class="font-bold text-sm text-gray-800 truncate">' + esc(n.title) + '</h4><p class="text-xs text-brand-500">' + esc(n.date) + '</p></div>' +
        '<div class="flex flex-col gap-1.5 shrink-0">' +
          '<button type="button" data-act="news-edit" data-id="' + esc(n.id) + '" class="bg-blue-50 text-blue-600 border border-blue-100 px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-blue-100 transition"><i class="fas fa-edit mr-1"></i> Edit</button>' +
          '<button type="button" data-act="news-del" data-id="' + esc(n.id) + '" class="bg-red-50 text-red-500 border border-red-100 px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-red-100 transition"><i class="fas fa-trash mr-1"></i> Hapus</button>' +
        '</div></div>').join('');
  }

  function openNewsForm(id) {
    const n = id ? A.news.find((x) => x.id === id) : null;
    $('news-form-title').textContent = n ? 'Edit Berita' : 'Tambah Berita Baru';
    $('nf-id').value = n ? n.id : '';
    $('nf-title').value = n ? n.title : '';
    $('nf-date').value = n ? n.date : new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    $('nf-image').value = n ? n.image : '';
    $('nf-content').value = n ? n.content : '';
    $('nf-file').value = '';
    A.newsImg = null;
    showPreview('nf-preview', n && n.image);
    openModal('news-form-modal');
    setTimeout(() => $('nf-title').focus(), 320);
  }

  async function submitNews(e) {
    e.preventDefault();
    const btn = $('btn-save-news');
    const item = { id: $('nf-id').value, title: $('nf-title').value.trim(), date: $('nf-date').value.trim(), image: $('nf-image').value.trim(), content: $('nf-content').value.trim() };
    if (!item.title || !item.content) { toast('Judul dan Isi Berita wajib diisi!', 'err'); return; }
    if (A.newsImg) item.imageData = A.newsImg;
    busy(btn, true, A.newsImg ? 'Mengunggah gambar...' : 'Menyimpan...');
    try {
      const r = await adminApi('saveNews', { item: item }, { timeout: 90000 });
      const i = A.news.findIndex((x) => x.id === r.item.id);
      if (i > -1) A.news[i] = r.item; else A.news.unshift(r.item);
      renderAdminNews();
      commitLocal(r.v);
      closeModal('news-form-modal');
      toast(r.message || 'Berita tersimpan di Cloud!', 'ok');
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      busy(btn, false);
    }
  }

  async function deleteNews(id) {
    const n = A.news.find((x) => x.id === id);
    if (!n || !confirm('Hapus berita "' + n.title + '" dari Cloud?')) return;
    const salinan = A.news.slice();
    A.news = A.news.filter((x) => x.id !== id);
    renderAdminNews();
    try {
      const r = await adminApi('deleteNews', { id: id });
      commitLocal(r.v);
      toast('Berita dihapus dari Cloud.', 'ok');
    } catch (err) {
      A.news = salinan;
      renderAdminNews();
      toast(err.message, 'err');
    }
  }

  /* ---------------- admin: pesanan ---------------- */
  const warnaStatus = { Baru: 'bg-orange-50 text-orange-700 border-orange-200', Diproses: 'bg-blue-50 text-blue-700 border-blue-200', Selesai: 'bg-green-50 text-green-700 border-green-200', Batal: 'bg-gray-100 text-gray-500 border-gray-200' };

  async function loadOrders(silent) {
    if (!A.token) return;
    if (!silent) $('admin-order-list').innerHTML = loadingHTML('Memuat pesanan...');
    try {
      const r = await adminApi('listOrders', { status: $('order-filter').value });
      A.orders = r.orders;
      renderOrders(r);
      $('orders-updated').textContent = 'Diperbarui ' + jamSekarang();
    } catch (err) {
      if (!silent) $('admin-order-list').innerHTML = emptyHTML(err.message);
    }
  }

  function renderOrders(r) {
    $('st-count').textContent = r.today.count;
    $('st-total').textContent = rupiah(r.today.total);
    $('st-done').textContent = r.today.done;
    const baru = A.orders.filter((o) => o.status === 'Baru' && o.today).length;
    $('badge-new').textContent = baru;
    $('badge-new').classList.toggle('hidden', !baru);
    const box = $('admin-order-list');
    if (!A.orders.length) { box.innerHTML = emptyHTML('Belum ada pesanan.'); return; }
    box.innerHTML = A.orders.map((o) =>
      '<div class="bg-white p-4 rounded-2xl shadow-sm border border-gray-100' + (o.status === 'Baru' ? ' border-l-4 border-l-brand-500' : '') + '">' +
        '<div class="flex justify-between gap-2 items-start"><div class="min-w-0"><b class="text-sm text-gray-800">' + esc(o.name) + '</b> <span class="text-[11px] text-gray-400 font-mono">' + esc(o.id) + '</span></div>' +
        '<span class="text-xs text-gray-500 whitespace-nowrap">' + esc(o.time) + '</span></div>' +
        '<p class="text-xs text-gray-600 mt-2 leading-relaxed">' + esc(o.items).replace(/\n/g, '<br>') + '</p>' +
        (o.notes ? '<p class="text-xs text-amber-800 bg-amber-50 rounded-lg px-2 py-1 mt-2"><i class="fas fa-sticky-note mr-1"></i>' + esc(o.notes) + '</p>' : '') +
        '<div class="flex items-center justify-between mt-3 gap-2"><b class="text-brand-600">' + rupiah(o.total) + '</b>' +
        '<select data-act="order-status" data-id="' + esc(o.id) + '" aria-label="Status pesanan" class="text-xs font-semibold border rounded-lg px-2 py-1.5 ' + (warnaStatus[o.status] || '') + '">' +
          STATUS.map((s) => '<option' + (s === o.status ? ' selected' : '') + '>' + s + '</option>').join('') +
        '</select></div></div>').join('');
  }

  async function setOrderStatus(sel) {
    const id = sel.dataset.id;
    const o = A.orders.find((x) => x.id === id);
    const lama = o ? o.status : '';
    sel.disabled = true;
    try {
      await adminApi('setOrderStatus', { id: id, status: sel.value });
      if (o) o.status = sel.value;
      toast('Status ' + id + ': ' + sel.value, 'ok');
      loadOrders(true);
    } catch (err) {
      sel.value = lama;
      toast(err.message, 'err');
    } finally {
      sel.disabled = false;
    }
  }

  function startPoll() {
    stopPoll();
    A.pollT = setInterval(() => {
      if (document.visibilityState === 'visible' && adminMode && A.tab === 'orders' && A.token) loadOrders(true);
    }, 30000);
  }
  function stopPoll() { if (A.pollT) clearInterval(A.pollT); A.pollT = null; }

  /* ---------------- admin: pengaturan ---------------- */
  function fillSettings() {
    const s = Object.assign({}, DEF_SETTINGS, A.settings);
    $('set-open').checked = String(s.store_open) !== '0';
    $('set-wa').value = s.wa_number || '';
    $('set-address').value = s.address || '';
    $('set-hours').value = s.hours || '';
    $('set-announce').value = s.announcement || '';
    $('set-qris-preview').src = s.qris_image || PH;
    $('set-qris-file').value = '';
    A.qrisImg = null;
    A.settingsDirty = false;
  }

  async function submitSettings(e) {
    e.preventDefault();
    const btn = $('btn-save-settings');
    const settings = {
      store_open: $('set-open').checked,
      wa_number: $('set-wa').value.trim(),
      address: $('set-address').value.trim(),
      hours: $('set-hours').value.trim(),
      announcement: $('set-announce').value.trim()
    };
    if (A.qrisImg) settings.qris_imageData = A.qrisImg;
    busy(btn, true, A.qrisImg ? 'Mengunggah QRIS...' : 'Menyimpan...');
    try {
      const r = await adminApi('saveSettings', { settings: settings }, { timeout: 90000 });
      A.settings = Object.assign({}, DEF_SETTINGS, r.settings);
      commitLocal(r.v);
      fillSettings();
      toast(r.message || 'Pengaturan tersimpan!', 'ok');
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      busy(btn, false);
    }
  }

  async function submitPassword(e) {
    e.preventDefault();
    const btn = $('btn-save-pw');
    const old = $('pw-old').value, baru = $('pw-new').value, baru2 = $('pw-new2').value, email = $('pw-email').value.trim();
    if (!old || !baru) { toast('Isi kata sandi sekarang dan kata sandi baru.', 'err'); return; }
    if (baru.length < 8) { toast('Kata sandi baru minimal 8 karakter.', 'err'); return; }
    if (baru !== baru2) { toast('Ulangan kata sandi baru tidak sama.', 'err'); return; }
    busy(btn, true, 'Mengganti...');
    try {
      const r = await adminApi('changePassword', { old: old, new: baru, email: email });
      saveSession(r);
      $('admin-email').textContent = r.email;
      e.target.reset();
      toast(r.message, 'ok');
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      busy(btn, false);
    }
  }

  async function logoutAll() {
    if (!confirm('Keluarkan akun admin dari SEMUA perangkat, termasuk perangkat ini?')) return;
    try { await adminApi('logoutAll'); } catch (e) { /* tetap keluar di perangkat ini */ }
    logout(false);
    toast('Semua perangkat sudah dikeluarkan.', 'ok');
  }

  /* ---------------- kompres gambar di HP sebelum diunggah ---------------- */
  function compressImage(file, max, quality) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\//.test(file.type)) { reject(new Error('Pilih file gambar (JPG/PNG).')); return; }
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.round(img.naturalWidth * s), h = Math.round(img.naturalHeight * s);
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Gambar tidak bisa dibaca. Coba file lain.')); };
      img.src = url;
    });
  }

  function bindImageInput(fileId, urlId, previewId, key, max, quality) {
    $(fileId).addEventListener('change', async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        A[key] = await compressImage(f, max, quality);
        if (urlId) $(urlId).value = '';
        if (previewId === 'set-qris-preview') { $(previewId).src = A[key]; A.settingsDirty = true; } else showPreview(previewId, A[key]);
      } catch (err) {
        A[key] = null;
        e.target.value = '';
        toast(err.message, 'err');
      }
    });
    if (urlId) $(urlId).addEventListener('input', (e) => {
      const v = e.target.value.trim();
      if (v) { A[key] = null; $(fileId).value = ''; }
      showPreview(previewId, /^https?:\/\//.test(v) ? v : '');
    });
  }

  /* ================================================================
   * PWA: service worker, tombol pasang, status online
   * ================================================================ */
  function setupPWA() {
    const lokal = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || lokal)) {
      const adaController = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('Service worker gagal:', e));
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (adaController) topbar('update', 'Versi baru aplikasi siap. <button type="button" data-act="reload" class="underline font-bold ml-1">Muat ulang</button>', 'bg-brand-600 text-white');
      });
    }
    let installEvt = null;
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      installEvt = e;
      $('btn-install').classList.remove('hidden');
    });
    $('btn-install').addEventListener('click', async () => {
      if (!installEvt) return;
      installEvt.prompt();
      try { await installEvt.userChoice; } catch (e) { /* abaikan */ }
      installEvt = null;
      $('btn-install').classList.add('hidden');
    });
    window.addEventListener('appinstalled', () => $('btn-install').classList.add('hidden'));
    window.addEventListener('online', () => sync(true));
    window.addEventListener('offline', () => topbar('offline', '<i class="fas fa-wifi mr-1"></i> Sedang offline — menampilkan menu tersimpan.', 'bg-gray-800 text-white'));
  }

  /* ================================================================
   * EVENT (satu pendengar untuk semua tombol)
   * ================================================================ */
  function bindEvents() {
    document.addEventListener('click', (e) => {
      const cat = e.target.closest('[data-cat]');
      if (cat) {
        S.cat = cat.dataset.cat;
        document.querySelectorAll('.filter-btn').forEach((b) => b.classList.toggle('active', b === cat));
        renderMenu();
        return;
      }
      const tab = e.target.closest('[data-tab]');
      if (tab) { switchTab(tab.dataset.tab); return; }
      const el = e.target.closest('[data-act]');
      if (!el || el.tagName === 'INPUT' || el.tagName === 'SELECT') return;
      const id = el.dataset.id;
      switch (el.dataset.act) {
        case 'add': cartAdd(id); break;
        case 'dec': cartDec(id); break;
        case 'remove': cartRemove(id); break;
        case 'clear-cart':
          if (confirm('Kosongkan semua isi keranjang?')) { const ids = Object.keys(S.cart); S.cart = {}; saveCart(); ids.forEach(updateSlot); updateCart(); }
          break;
        case 'open-cart': openCart(); break;
        case 'checkout': checkout(); break;
        case 'contact': e.preventDefault(); contactAdmin(); break;
        case 'open-news': openNews(id); break;
        case 'share-news': shareNews(); break;
        case 'close-modal': { const m = el.closest('.modal'); if (m.id === 'news-modal') closeNews(); else closeModal(m.id); break; }
        case 'reload': location.reload(); break;
        case 'exit-admin': exitAdmin(); break;
        case 'toggle-pass': { const inp = $(el.dataset.target); inp.type = inp.type === 'password' ? 'text' : 'password'; el.firstElementChild.className = inp.type === 'password' ? 'fas fa-eye' : 'fas fa-eye-slash'; break; }
        case 'admin-refresh': adminLoad(); break;
        case 'menu-new': openMenuForm(null); break;
        case 'menu-edit': openMenuForm(id); break;
        case 'menu-del': deleteMenu(id); break;
        case 'news-new': openNewsForm(null); break;
        case 'news-edit': openNewsForm(id); break;
        case 'news-del': deleteNews(id); break;
        case 'logout': logout(false); toast('Anda sudah keluar.'); break;
        case 'logout-all': logoutAll(); break;
        default: break;
      }
    });

    document.addEventListener('change', (e) => {
      const t = e.target;
      if (t.dataset.act === 'toggle-menu') toggleMenu(t);
      else if (t.dataset.act === 'order-status') setOrderStatus(t);
    });

    // Gambar gagal dimuat → ganti placeholder (satu pendengar untuk semua <img>)
    document.addEventListener('error', (e) => {
      const t = e.target;
      if (t && t.tagName === 'IMG' && !t.dataset.fb) { t.dataset.fb = '1'; t.src = PH; }
    }, true);

    let cariT;
    $('menu-search').addEventListener('input', (e) => {
      clearTimeout(cariT);
      cariT = setTimeout(() => { S.q = e.target.value.trim(); renderMenu(); }, 120);
    });

    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeTopModal(); });

    window.addEventListener('popstate', () => {
      const id = new URLSearchParams(location.search).get('berita');
      if (id) openNews(id, false); else closeNews(true);
    });
    window.addEventListener('hashchange', route);

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      if (adminMode) { if (A.tab === 'orders' && A.token) loadOrders(true); } else sync(false);
    });

    $('admin-login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!GAS_OK) { toast('GAS_URL di js/config.js belum diisi.', 'err'); return; }
      const email = $('login-email').value.trim();
      const password = $('login-password').value;
      if (!email || !password) { toast('Isi email dan kata sandi.', 'err'); return; }
      const btn = $('btn-login');
      busy(btn, true, 'Memeriksa...');
      try {
        const r = await apiPost({ action: 'login', email: email, password: password });
        if (!r.success) throw new Error(r.message || 'Login gagal.');
        saveSession(r);
        $('login-password').value = '';
        toast('Login berhasil!', 'ok');
        showAdmin();
      } catch (err) {
        toast(err.message, 'err');
      } finally {
        busy(btn, false);
      }
    });

    $('menu-form').addEventListener('submit', submitMenu);
    $('news-form').addEventListener('submit', submitNews);
    $('settings-form').addEventListener('submit', submitSettings);
    $('settings-form').addEventListener('input', () => { A.settingsDirty = true; });
    $('password-form').addEventListener('submit', submitPassword);
    $('order-filter').addEventListener('change', () => loadOrders(false));

    bindImageInput('mf-file', 'mf-image', 'mf-preview', 'menuImg', 1000, 0.82);
    bindImageInput('nf-file', 'nf-image', 'nf-preview', 'newsImg', 1200, 0.82);
    bindImageInput('set-qris-file', null, 'set-qris-preview', 'qrisImg', 1000, 0.92);
  }

  /* ================================================================
   * MULAI
   * ================================================================ */
  function init() {
    $('app-version').textContent = APP_VERSION;
    $('customer-name').value = store.get(K.name, '') || '';
    S.pendingNews = new URLSearchParams(location.search).get('berita');

    // 1) Tampil instan dari data tersimpan di HP
    const c = store.get(K.boot, null);
    if (c && c.d && Array.isArray(c.d.menus)) {
      applyData(c.d);
      S.loaded = true;
      renderCustomer();
    } else {
      renderStore();
      updateCart();
    }

    bindEvents();
    setupPWA();

    // 2) Ambil data terbaru di latar belakang (versi sama → balasan sangat kecil)
    if (!GAS_OK) {
      topbar('config', '⚠️ Konfigurasi belum lengkap: isi GAS_URL di js/config.js', 'bg-red-600 text-white');
      if (!S.loaded) useFallback();
    } else {
      sync(false);
    }
    route();
  }

  init();
})();
