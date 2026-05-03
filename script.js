const canvas = document.getElementById('cfd');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;

// ── State ──────────────────────────────────────────────────
let particles = [];
let captured = 0;
let totalPM = 0;
let frame = 0;
let paused = false;
let animId = null;

// ── Settings (live from sliders) ───────────────────────────
let speedVal = 3;
let filterPct = 0.55;
let psizeVal = 2;

const speedLabels = ['', 'Low', 'Med-Low', 'Medium', 'Med-High', 'High'];
const velocityMap = [0, 2.1, 3.8, 5.4, 7.2, 9.6];
const psizeLabels = ['', 'PM10', 'PM2.5', 'PM2.5', 'PM1.0'];

// ── Slider wiring ─────────────────────────────────────────
document.getElementById('speed').addEventListener('input', e => {
    speedVal = +e.target.value;
    document.getElementById('speedLabel').textContent = speedLabels[speedVal];
    document.getElementById('flowSpeed').textContent = velocityMap[speedVal].toFixed(1) + ' m/s';
});

document.getElementById('filterY').addEventListener('input', e => {
    filterPct = +e.target.value / 100;
    const lbl = filterPct < 0.44 ? 'High' : filterPct > 0.64 ? 'Low' : 'Mid';
    document.getElementById('filterLabel').textContent = lbl;
});

document.getElementById('psize').addEventListener('input', e => {
    psizeVal = +e.target.value;
    document.getElementById('psizeLabel').textContent = psizeLabels[psizeVal];
});

// ── Buttons ───────────────────────────────────────────────
document.getElementById('restartBtn').addEventListener('click', () => {
    particles = [];
    captured = 0;
    totalPM = 0;
    frame = 0;
    paused = false;
    document.getElementById('pauseBtn').textContent = '⏸ Pause';
    updateStats();
    if (!animId) loop();
});

document.getElementById('pauseBtn').addEventListener('click', () => {
    paused = !paused;
    document.getElementById('pauseBtn').textContent = paused ? '▶ Resume' : '⏸ Pause';
    if (!paused && !animId) loop();
});

// ── Helpers ───────────────────────────────────────────────
function getFilterY() { return filterPct * H; }

function updateStats() {
    const pct = totalPM > 0 ? Math.round((captured / totalPM) * 100) : 0;
    document.getElementById('captureRate').textContent = pct + '%';
    document.getElementById('capturedCount').textContent = captured;
}

// ── Spawn a particle ──────────────────────────────────────
function spawnParticle() {
    const isPM = Math.random() < 0.38;
    const x = 80 + Math.random() * (W - 160);
    return {
        x, y: 8,
        vx: (x - W / 2) * 0.003 + (Math.random() - 0.5) * 0.3,
        vy: 0.5 + Math.random() * 0.35,
        isPM,
        captured: false,
        capX: 0, capY: 0,
        r: isPM ? (psizeVal <= 2 ? 2.8 : psizeVal === 3 ? 2.8 : 2.2) : 2.2,
        alpha: 0.9,
        trail: []
    };
}

// ── Draw helpers ──────────────────────────────────────────
function drawBackground() {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    // subtle grid
    ctx.strokeStyle = 'rgba(30,42,58,0)';
    ctx.lineWidth = 0.5;
    for (let x = 0; x < W; x += 30) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y < H; y += 30) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
}

function drawZoneLabels() {
    const fy = getFilterY();
    ctx.font = '9px Courier New';
    ctx.fillStyle = 'rgba(0, 0, 0, 1)';
    ctx.letterSpacing = '2px';
    ctx.fillText('ROTOR DOWNWASH ZONE', 8, 24);
    ctx.fillText('CAPTURE ZONE', 8, fy - 14);
    ctx.fillText('CLEAN AIR ZONE', 8, Math.min(fy + 20, H - 8));
    ctx.letterSpacing = '0px';
}

function drawDownwashArrows() {
    const fy = getFilterY();
    const intensity = speedVal / 5;
    ctx.globalAlpha = 0.12 + intensity * 0.12;

    for (let x = 100; x <= W - 100; x += 26) {
        const spread = (x - W / 2) * 0.55;
        const tx = x + spread * 0.85;
        const ty = fy - 12;

        ctx.strokeStyle = '#378ADD';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(x, 58);
        ctx.lineTo(tx, ty);
        ctx.stroke();

        // arrowhead
        ctx.fillStyle = '#378ADD';
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(tx, ty + 8);
        ctx.lineTo(tx - 3, ty);
        ctx.lineTo(tx + 3, ty);
        ctx.closePath();
        ctx.fill();
    }

    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
}

function drawFilter() {
    const fy = getFilterY();
    const fx = 55, fw = W - 110;

    // glow
    ctx.shadowColor = '#EF9F27';
    ctx.shadowBlur = 2;
    ctx.fillStyle = 'rgba(196,127,0,0.75)';
    ctx.beginPath();
    ctx.roundRect(fx, fy - 5, fw, 10, 3);
    ctx.fill();
    ctx.shadowBlur = 0;

    // mesh lines
    ctx.strokeStyle = 'rgba(186,117,23,0.6)';
    ctx.lineWidth = 0.5;
    for (let x = fx + 8; x < fx + fw; x += 9) {
        ctx.beginPath(); ctx.moveTo(x, fy - 5); ctx.lineTo(x, fy + 5); ctx.stroke();
    }

    ctx.font = '9px Courier New';
    ctx.fillStyle = '#c47f00';
    ctx.fillText('[ electrostatic filter mesh ]', fx + 4, fy - 8);
}

function drawDrone() {
    const cx = W / 2, cy = 40;

    // body
    ctx.fillStyle = '#1e2a3a';
    ctx.beginPath();
    ctx.roundRect(cx - 64, cy - 9, 128, 18, 5);
    ctx.fill();
    ctx.strokeStyle = '#2e4060';
    ctx.lineWidth = 0.5;
    ctx.stroke();

    // camera pod
    ctx.fillStyle = '#0d1520';
    ctx.beginPath();
    ctx.roundRect(cx - 12, cy + 6, 24, 16, 4);
    ctx.fill();

    // rotors + spin
    const rotorX = [cx - 58, cx - 18, cx + 18, cx + 58];
    rotorX.forEach((rx, i) => {
        ctx.fillStyle = 'rgba(46,64,96,0.5)';
        ctx.beginPath();
        ctx.ellipse(rx, cy - 14, 21, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // spinning blade
        const angle = frame * 0.22 * (i % 2 === 0 ? 1 : -1);
        ctx.save();
        ctx.translate(rx, cy - 14);
        ctx.rotate(angle);
        ctx.strokeStyle = 'rgba(90,143,207,0.7)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-21, 0); ctx.lineTo(21, 0);
        ctx.moveTo(0, -4.5); ctx.lineTo(0, 4.5);
        ctx.stroke();
        ctx.restore();

        // rotor post
        ctx.fillStyle = '#2e4060';
        ctx.fillRect(rx - 1.5, cy - 14, 3, 20);
    });

    // LED blink
    if (Math.floor(frame / 20) % 2 === 0) {
        ctx.fillStyle = '#E24B4A';
        ctx.shadowColor = '#E24B4A';
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.arc(cx - 64, cy, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
    }
}

function drawParticles() {
    particles.forEach(p => {
        if (p.captured) {
            // stuck on filter
            ctx.globalAlpha = 0.85;
            ctx.fillStyle = '#63b521';
            ctx.shadowColor = '#63b521';
            ctx.shadowBlur = 4;
            ctx.beginPath();
            ctx.arc(p.capX, p.capY, p.r + 0.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.globalAlpha = 1;
            return;
        }

        // trail
        if (p.trail.length > 1) {
            ctx.globalAlpha = 0.18;
            ctx.strokeStyle = p.isPM ? '#E24B4A' : '#378ADD';
            ctx.lineWidth = 1;
            ctx.beginPath();
            p.trail.forEach((pt, i) => i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
            ctx.stroke();
            ctx.globalAlpha = 1;
        }

        // particle body
        ctx.fillStyle = p.isPM ? '#E24B4A' : '#378ADD';
        ctx.shadowColor = p.isPM ? '#E24B4A' : '#378ADD';
        ctx.shadowBlur = p.isPM ? 5 : 2;
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;
    });
}

// ── Physics update ────────────────────────────────────────
function update() {
    const fy = getFilterY();
    const spd = speedVal * 0.85;

    // spawn
    const spawnEvery = Math.max(1, 6 - speedVal);
    if (frame % spawnEvery === 0 && particles.length < 140) {
        const p = spawnParticle();
        particles.push(p);
        if (p.isPM) totalPM++;
    }

    // move
    particles.forEach(p => {
        if (p.captured) return;

        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > 9) p.trail.shift();

        const drift = (p.x - W / 2) * 0.005 * spd;
        p.vy += 0.048 * spd;
        p.vx += drift * 0.008;
        p.vx *= 0.98;
        p.x += p.vx;
        p.y += p.vy;

        // filter collision
        if (p.isPM && Math.abs(p.y - fy) < 9 && p.x > 55 && p.x < W - 55) {
            const baseChance = 0.50 + speedVal * 0.06 - (psizeVal === 4 ? 0.12 : 0);
            if (Math.random() < baseChance) {
                p.captured = true;
                p.capX = p.x;
                p.capY = fy;
                captured++;
                updateStats();
            }
        }
    });

    // remove off-screen
    particles = particles.filter(p =>
        p.captured || (p.y < H + 12 && p.x > -12 && p.x < W + 12)
    );
}

// ── Main loop ─────────────────────────────────────────────
function loop() {
    animId = null;
    if (paused) return;

    drawBackground();
    drawDownwashArrows();
    drawZoneLabels();
    drawParticles();
    drawFilter();
    drawDrone();

    // watermark
    ctx.font = '9px Courier New';
    ctx.fillStyle = 'rgba(0, 0, 0, 1)';
    ctx.fillText('SKYLUNGS CFD VISUALIZATION v1.0 BRICS 2026', W / 2 - 140, H - 7);

    frame++;
    update();
    animId = requestAnimationFrame(loop);
}

// ── Init ──────────────────────────────────────────────────
document.getElementById('flowSpeed').textContent = velocityMap[speedVal].toFixed(1) + ' m/s';
loop();