// Editor Video Kantor Konten: merakit Reels 9:16 (atau slide carousel) dari paket konten,
// seluruhnya di browser (canvas + MediaRecorder). Tidak ada file yang di-upload ke server.
// Memakai `state`, `openTab`, `showToast`, dan `el` dari konten.js.
(function () {
    const W = 1080, H = 1920;           // Reels
    const CW = 1080, CH = 1350;         // Carousel 4:5
    const FPS = 30;
    const PALETTES = {
        senja: ['#1e1b4b', '#7c3aed', '#f97316'],
        laut: ['#042f2e', '#0f766e', '#38bdf8'],
        malam: ['#0b1220', '#1e293b', '#334155'],
        pastel: ['#fbcfe8', '#c4b5fd', '#a5f3fc'],
    };

    const panel = document.querySelector('[data-panel="editor"]');
    const pick = document.getElementById('ed-package');
    const sceneBox = document.getElementById('ed-scenes');
    const paletteSel = document.getElementById('ed-palette');
    const nameChk = document.getElementById('ed-name');
    const audioInput = document.getElementById('ed-audio');
    const canvas = document.getElementById('ed-canvas');
    const ctx = canvas.getContext('2d');
    const previewBtn = document.getElementById('ed-preview');
    const renderBtn = document.getElementById('ed-render');
    const slidesBtn = document.getElementById('ed-slides');
    const statusEl = document.getElementById('ed-status');
    const resultBox = document.getElementById('ed-result');

    let item = null;       // paket yang sedang diedit
    let scenes = [];       // {text, dur, media: {kind, el, url, name} | null}
    let playing = null;    // id requestAnimationFrame
    let busyRender = false;

    try { paletteSel.value = localStorage.getItem('konten-ed-palette') || 'senja'; } catch (e) { /* abaikan */ }
    paletteSel.addEventListener('change', () => {
        try { localStorage.setItem('konten-ed-palette', paletteSel.value); } catch (e) { /* abaikan */ }
        drawStill();
    });
    nameChk.addEventListener('change', drawStill);

    // "0–3 dtk" -> 3 detik; gagal -> 3
    function parseDur(time) {
        const nums = String(time || '').replace(',', '.').match(/\d+(\.\d+)?/g);
        if (nums && nums.length >= 2) {
            const d = Number(nums[1]) - Number(nums[0]);
            if (d > 0 && d <= 15) return d;
        }
        return 3;
    }

    // ===== Pilih paket =====
    function fillPicker() {
        const current = pick.value;
        pick.textContent = '';
        const first = el('option', '', '— Pilih paket konten —');
        first.value = '';
        pick.appendChild(first);
        state.items.forEach(it => {
            const opt = el('option', '', (it.format === 'carousel' ? '🖼️ ' : '🎞️ ') + it.title);
            opt.value = it.id;
            pick.appendChild(opt);
        });
        pick.value = item ? item.id : current;
    }
    pick.addEventListener('change', () => {
        const it = state.items.find(i => i.id === pick.value);
        if (it) load(it); else { item = null; scenes = []; renderScenes(); }
    });

    function load(it) {
        stopPreview();
        scenes.forEach(s => s.media && URL.revokeObjectURL(s.media.url));
        item = it;
        pick.value = it.id;
        scenes = (it.scenes || []).map(s => ({ text: s.text || '', dur: parseDur(s.time), visual: s.visual || '', media: null }));
        if (!scenes.length) scenes = [{ text: it.hook || it.title, dur: 3, visual: '', media: null }];
        resultBox.hidden = true;
        resultBox.textContent = '';
        statusEl.textContent = '';
        const carousel = it.format === 'carousel';
        slidesBtn.hidden = !carousel;
        renderBtn.hidden = carousel;
        previewBtn.hidden = carousel;
        canvas.width = carousel ? CW : W;
        canvas.height = carousel ? CH : H;
        canvas.classList.toggle('carousel', carousel);
        renderScenes();
        drawStill();
    }

    // Dipanggil dari tombol "Edit video" di kartu paket
    window.openEditor = function (it) {
        fillPicker();
        load(it);
        openTab('editor');
        panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    window.refreshEditorPicker = fillPicker;

    // ===== Daftar adegan =====
    function renderScenes() {
        sceneBox.textContent = '';
        document.getElementById('ed-work').hidden = !item;
        if (!item) return;
        const carousel = item.format === 'carousel';
        scenes.forEach((s, i) => {
            const row = el('div', 'ed-scene');
            row.appendChild(el('div', 'ed-num', carousel ? 'Slide ' + (i + 1) : 'Adegan ' + (i + 1)));
            const text = el('textarea');
            text.rows = 2;
            text.value = s.text;
            text.setAttribute('aria-label', 'Teks adegan ' + (i + 1));
            text.addEventListener('input', () => { s.text = text.value; drawStill(i); });
            row.appendChild(text);

            const line = el('div', 'ed-line');
            if (!carousel) {
                const dur = el('input');
                dur.type = 'number';
                dur.min = '1'; dur.max = '15'; dur.step = '0.5';
                dur.value = s.dur;
                dur.setAttribute('aria-label', 'Durasi adegan ' + (i + 1) + ' dalam detik');
                dur.addEventListener('input', () => { s.dur = Math.min(15, Math.max(1, Number(dur.value) || 3)); updateTotal(); });
                const lab = el('label', 'ed-dur');
                lab.append(dur, document.createTextNode(' detik'));
                line.appendChild(lab);
            }
            const file = el('input');
            file.type = 'file';
            file.accept = carousel ? 'image/*' : 'video/*,image/*';
            file.hidden = true;
            const fileBtn = el('button', 'btn btn-outline btn-sm', s.media ? '🔁 ' + s.media.name : (carousel ? '🖼️ Foto (opsional)' : '🎞️ Klip/foto (opsional)'));
            fileBtn.type = 'button';
            fileBtn.addEventListener('click', () => file.click());
            file.addEventListener('change', async () => {
                const f = file.files[0];
                if (!f) return;
                try {
                    s.media && URL.revokeObjectURL(s.media.url);
                    s.media = await loadMedia(f);
                    renderScenes();
                    drawStill(i);
                } catch (err) { showToast('File tidak bisa dibuka. Coba file lain.'); }
            });
            line.append(fileBtn, file);
            if (s.media) {
                const rm = el('button', 'btn btn-ghost btn-sm', 'Hapus klip');
                rm.type = 'button';
                rm.addEventListener('click', () => { URL.revokeObjectURL(s.media.url); s.media = null; renderScenes(); drawStill(i); });
                line.appendChild(rm);
            }
            row.appendChild(line);
            if (s.visual) row.appendChild(el('div', 'muted small', '💡 Cari di Pexels: ' + s.visual));
            sceneBox.appendChild(row);
        });
        updateTotal();
    }

    function updateTotal() {
        const total = scenes.reduce((a, s) => a + s.dur, 0);
        document.getElementById('ed-total').textContent = item && item.format === 'carousel'
            ? scenes.length + ' slide · 1080×1350'
            : 'Total ' + Math.round(total * 10) / 10 + ' detik · 1080×1920';
    }

    function loadMedia(file) {
        const url = URL.createObjectURL(file);
        if (file.type.startsWith('video/')) {
            return new Promise((resolve, reject) => {
                const v = document.createElement('video');
                v.muted = true; v.playsInline = true; v.preload = 'auto';
                v.setAttribute('playsinline', '');
                v.onloadeddata = () => resolve({ kind: 'video', el: v, url, name: shortName(file.name) });
                v.onerror = reject;
                v.src = url;
                v.load();
            });
        }
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve({ kind: 'image', el: img, url, name: shortName(file.name) });
            img.onerror = reject;
            img.src = url;
        });
    }
    function shortName(n) { return n.length > 18 ? n.slice(0, 15) + '…' : n; }

    // ===== Menggambar =====
    function drawCover(media, w, h, zoom) {
        const sw = media.kind === 'video' ? media.el.videoWidth : media.el.naturalWidth;
        const sh = media.kind === 'video' ? media.el.videoHeight : media.el.naturalHeight;
        if (!sw || !sh) return;
        const scale = Math.max(w / sw, h / sh) * zoom;
        const dw = sw * scale, dh = sh * scale;
        ctx.drawImage(media.el, (w - dw) / 2, (h - dh) / 2, dw, dh);
    }

    function drawGradient(w, h, t, idx) {
        const p = PALETTES[paletteSel.value] || PALETTES.senja;
        const a = t * 0.25 + idx * 0.9;
        const g = ctx.createLinearGradient(
            w / 2 + Math.cos(a) * w, h / 2 + Math.sin(a) * h,
            w / 2 - Math.cos(a) * w, h / 2 - Math.sin(a) * h);
        g.addColorStop(0, p[0]); g.addColorStop(0.55, p[1]); g.addColorStop(1, p[2]);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        // bulatan lembut yang bergerak pelan
        for (let k = 0; k < 3; k++) {
            const x = w * (0.2 + 0.6 * ((Math.sin(t * 0.4 + k * 2.1 + idx) + 1) / 2));
            const y = h * (0.15 + 0.7 * ((Math.cos(t * 0.3 + k * 1.7) + 1) / 2));
            const r = w * (0.35 + 0.1 * k);
            const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
            rg.addColorStop(0, 'rgba(255,255,255,0.16)');
            rg.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = rg;
            ctx.fillRect(0, 0, w, h);
        }
    }

    function wrap(text, maxW) {
        const words = String(text).split(/\s+/).filter(Boolean);
        const lines = [];
        let line = '';
        words.forEach(word => {
            const test = line ? line + ' ' + word : word;
            if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = word; }
            else line = test;
        });
        if (line) lines.push(line);
        return lines;
    }

    function drawText(text, w, h, local, hook) {
        if (!text.trim()) return;
        let size = hook ? 104 : 88;
        let lines;
        do {
            ctx.font = `800 ${size}px Poppins, system-ui, sans-serif`;
            lines = wrap(text, w * 0.82);
            size -= 6;
        } while (lines.length > 5 && size > 48);
        size += 6;
        const lh = size * 1.22;
        const blockH = lines.length * lh;
        const cy = h * (hook ? 0.42 : 0.47);  // di atas area tombol Instagram
        // animasi muncul
        const p = Math.min(1, local / 0.28);
        const ease = 1 - Math.pow(1 - p, 3);
        ctx.save();
        ctx.globalAlpha = ease;
        ctx.translate(w / 2, cy);
        ctx.scale(0.86 + 0.14 * ease, 0.86 + 0.14 * ease);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        lines.forEach((ln, i) => {
            const y = -blockH / 2 + lh * i + lh / 2;
            if (hook) {
                const tw = ctx.measureText(ln).width;
                ctx.fillStyle = '#ffe14d';
                roundRect(-tw / 2 - 26, y - lh / 2 + 4, tw + 52, lh - 8, 22);
                ctx.fill();
                ctx.fillStyle = '#111';
                ctx.fillText(ln, 0, y);
            } else {
                ctx.lineWidth = size * 0.16;
                ctx.strokeStyle = 'rgba(0,0,0,0.85)';
                ctx.strokeText(ln, 0, y);
                ctx.fillStyle = '#fff';
                ctx.fillText(ln, 0, y);
            }
        });
        ctx.restore();
    }

    function roundRect(x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }

    function drawScene(i, local, t, w, h, progress) {
        const s = scenes[i];
        ctx.clearRect(0, 0, w, h);
        if (s.media) {
            ctx.fillStyle = '#000';
            ctx.fillRect(0, 0, w, h);
            drawCover(s.media, w, h, s.media.kind === 'image' ? 1 + 0.06 * (local / s.dur) : 1);
            ctx.fillStyle = 'rgba(0,0,0,0.28)';   // supaya teks terbaca
            ctx.fillRect(0, 0, w, h);
        } else {
            drawGradient(w, h, t, i);
        }
        drawText(s.text, w, h, local, i === 0 && item.format !== 'carousel');
        const name = (state.settings.accountName || '').trim();
        if (nameChk.checked && name) {
            ctx.font = '600 38px Poppins, system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = 'rgba(255,255,255,0.8)';
            ctx.fillText(name, w / 2, h * (item.format === 'carousel' ? 0.93 : 0.78));
        }
        if (progress !== undefined) {
            ctx.fillStyle = 'rgba(255,255,255,0.25)';
            ctx.fillRect(0, 0, w, 10);
            ctx.fillStyle = '#ffe14d';
            ctx.fillRect(0, 0, w * progress, 10);
        }
        if (item.format === 'carousel' && scenes.length > 1) {
            ctx.font = '600 34px Poppins, system-ui, sans-serif';
            ctx.textAlign = 'right';
            ctx.fillStyle = 'rgba(255,255,255,0.85)';
            ctx.fillText((i + 1) + '/' + scenes.length, w - 50, 80);
        }
    }

    function drawStill(i = 0) {
        if (!item || playing || busyRender) return;
        const s = scenes[i];
        if (!s) return;
        if (s.media && s.media.kind === 'video') s.media.el.currentTime = Math.min(0.3, s.media.el.duration || 0);
        drawScene(i, 1, 0, canvas.width, canvas.height);
    }

    // ===== Pemutaran (preview dan render memakai mesin yang sama) =====
    function play(onFrame, onEnd) {
        const starts = [];
        let acc = 0;
        scenes.forEach(s => { starts.push(acc); acc += s.dur; });
        const total = acc;
        let current = -1;
        const t0 = performance.now();
        const frame = () => {
            const t = (performance.now() - t0) / 1000;
            if (t >= total) { pauseAll(); playing = null; onEnd && onEnd(); return; }
            let i = starts.length - 1;
            while (i > 0 && starts[i] > t) i--;
            if (i !== current) {
                pauseAll();
                current = i;
                const m = scenes[i].media;
                if (m && m.kind === 'video') { m.el.currentTime = 0; m.el.play().catch(() => {}); }
            }
            drawScene(i, t - starts[i], t, W, H, t / total);
            onFrame && onFrame(t, total);
            playing = requestAnimationFrame(frame);
        };
        playing = requestAnimationFrame(frame);
        return total;
    }
    function pauseAll() { scenes.forEach(s => s.media && s.media.kind === 'video' && s.media.el.pause()); }
    function stopPreview() {
        if (playing) cancelAnimationFrame(playing);
        playing = null;
        pauseAll();
        previewBtn.textContent = '▶️ Putar preview';
    }

    previewBtn.addEventListener('click', async () => {
        if (!item || busyRender) return;
        if (playing) { stopPreview(); drawStill(); return; }
        await fontsReady();
        previewBtn.textContent = '⏹️ Stop';
        play(null, () => { previewBtn.textContent = '▶️ Putar preview'; drawStill(); });
    });

    function fontsReady() {
        return document.fonts ? Promise.all([
            document.fonts.load('800 80px Poppins'), document.fonts.load('600 40px Poppins'),
        ]).catch(() => {}) : Promise.resolve();
    }

    function pickMime() {
        const types = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
        return types.find(t => window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
    }

    // ===== Render video =====
    renderBtn.addEventListener('click', async () => {
        if (!item || busyRender) return;
        if (!window.MediaRecorder || !canvas.captureStream) {
            statusEl.textContent = 'Browser ini belum bisa merekam video. Pakai Safari/Chrome versi terbaru.';
            return;
        }
        stopPreview();
        busyRender = true;
        renderBtn.disabled = previewBtn.disabled = true;
        resultBox.hidden = true;
        await fontsReady();

        const stream = canvas.captureStream(FPS);
        let audioCtx = null, audioEl = null;
        const audioFile = audioInput.files[0];
        if (audioFile) {
            try {
                audioCtx = new (window.AudioContext || window.webkitAudioContext)();
                audioEl = new Audio(URL.createObjectURL(audioFile));
                const src = audioCtx.createMediaElementSource(audioEl);
                const dest = audioCtx.createMediaStreamDestination();
                src.connect(dest);
                dest.stream.getAudioTracks().forEach(tr => stream.addTrack(tr));
            } catch (e) { audioEl = null; }
        }
        const mime = pickMime();
        const rec = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: 8000000 });
        const chunks = [];
        rec.ondataavailable = e => e.data && e.data.size && chunks.push(e.data);
        const done = new Promise(resolve => { rec.onstop = resolve; });
        rec.start(250);
        if (audioEl) audioEl.play().catch(() => {});

        await new Promise(resolve => play((t, total) => {
            statusEl.textContent = '⏺️ Merekam… ' + Math.floor(t) + '/' + Math.ceil(total) + ' detik. Biarkan layar tetap terbuka.';
        }, resolve));
        await new Promise(r => setTimeout(r, 200));
        rec.stop();
        await done;
        stream.getTracks().forEach(tr => tr.stop());
        if (audioEl) { audioEl.pause(); URL.revokeObjectURL(audioEl.src); }
        if (audioCtx) audioCtx.close().catch(() => {});

        const type = (rec.mimeType || mime || 'video/webm').split(';')[0];
        const ext = type.includes('mp4') ? 'mp4' : 'webm';
        const blob = new Blob(chunks, { type });
        showResult([new File([blob], fileBase() + '.' + ext, { type })], 'video');
        statusEl.textContent = ext === 'mp4'
            ? '✅ Selesai! Simpan ke Foto, lalu posting di Instagram dan tambahkan audio tren di sana.'
            : '✅ Selesai (format WebM). Kalau Instagram menolak, buka halaman ini di Safari agar hasilnya MP4.';
        busyRender = false;
        renderBtn.disabled = previewBtn.disabled = false;
        drawStill();
    });

    // ===== Slide carousel =====
    slidesBtn.addEventListener('click', async () => {
        if (!item || busyRender) return;
        busyRender = true;
        slidesBtn.disabled = true;
        await fontsReady();
        const files = [];
        for (let i = 0; i < scenes.length; i++) {
            drawScene(i, 1, 0, CW, CH);
            const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
            files.push(new File([blob], fileBase() + '-' + (i + 1) + '.png', { type: 'image/png' }));
        }
        busyRender = false;
        slidesBtn.disabled = false;
        drawStill();
        showResult(files, 'image');
        statusEl.textContent = '✅ ' + files.length + ' slide siap. Simpan ke Foto, lalu pilih semuanya saat posting carousel.';
    });

    function fileBase() {
        return (item.title || 'konten').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'konten';
    }

    function showResult(files, kind) {
        resultBox.textContent = '';
        resultBox.hidden = false;
        const grid = el('div', kind === 'video' ? 'ed-result-video' : 'ed-result-grid');
        files.forEach(f => {
            const url = URL.createObjectURL(f);
            const media = el(kind === 'video' ? 'video' : 'img');
            media.src = url;
            if (kind === 'video') { media.controls = true; media.playsInline = true; media.setAttribute('playsinline', ''); }
            else media.alt = f.name;
            grid.appendChild(media);
        });
        resultBox.appendChild(grid);
        const actions = el('div', 'copy-row');
        if (navigator.canShare && navigator.canShare({ files })) {
            const share = el('button', 'btn btn-sm', '📲 Simpan / Bagikan');
            share.type = 'button';
            share.addEventListener('click', () => navigator.share({ files }).catch(() => {}));
            actions.appendChild(share);
        }
        files.forEach(f => {
            const a = el('a', 'btn btn-outline btn-sm', '⬇️ Unduh' + (files.length > 1 ? ' ' + f.name.split('-').pop() : ''));
            a.href = URL.createObjectURL(f);
            a.download = f.name;
            actions.appendChild(a);
        });
        resultBox.appendChild(actions);
    }

    fillPicker();
    renderScenes();
})();
