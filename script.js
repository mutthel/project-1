/* ============================================
   GRAVITY — a vanilla JS particle playground
   ============================================ */

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

let width, height;
function resize() {
  width = canvas.width = window.innerWidth;
  height = canvas.height = window.innerHeight;
}
resize();
window.addEventListener('resize', resize);

// ---------- State ----------
const mouse = { x: width / 2, y: height / 2, down: false, active: false };
let mode = 'attract';
let particleCount = 500;
let trailAlpha = (100 - 85) / 100; // derived from slider (inverted: higher = longer trail)
let hue = 160;

const colorByMode = {
  attract: () => `hsl(160, 100%, 70%)`,
  repel: () => `hsl(330, 100%, 70%)`,
  vortex: () => `hsl(260, 100%, 75%)`,
  explode: () => `hsl(30, 100%, 60%)`,
  rainbow: () => `hsl(${(hue++) % 360}, 100%, 65%)`
};

// ---------- Particle class ----------
class Particle {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = Math.random() * width;
    this.y = Math.random() * height;
    this.vx = (Math.random() - 0.5) * 0.5;
    this.vy = (Math.random() - 0.5) * 0.5;
    this.size = Math.random() * 1.8 + 0.6;
    this.baseColor = colorByMode[mode]();
    this.life = 1;
  }

  update() {
    if (mouse.active) {
      const dx = mouse.x - this.x;
      const dy = mouse.y - this.y;
      const distSq = dx * dx + dy * dy;
      const dist = Math.sqrt(distSq) || 1;

      if (mode === 'attract') {
        const force = Math.min(2000 / distSq, 0.9);
        this.vx += (dx / dist) * force;
        this.vy += (dy / dist) * force;
      } else if (mode === 'repel') {
        const force = Math.min(3000 / distSq, 1.4);
        this.vx -= (dx / dist) * force;
        this.vy -= (dy / dist) * force;
      } else if (mode === 'vortex') {
        const force = Math.min(2200 / distSq, 1.1);
        // tangential force for swirl
        this.vx += (-dy / dist) * force;
        this.vy += (dx / dist) * force;
        // slight inward pull so it doesn't fly apart
        this.vx += (dx / dist) * force * 0.15;
        this.vy += (dy / dist) * force * 0.15;
      } else if (mode === 'explode') {
        if (dist < 250) {
          const force = (250 - dist) / 250 * 2.2;
          this.vx -= (dx / dist) * force;
          this.vy -= (dy / dist) * force;
        }
      } else if (mode === 'rainbow') {
        const force = Math.min(1800 / distSq, 0.8);
        this.vx += (dx / dist) * force;
        this.vy += (dy / dist) * force;
        this.baseColor = colorByMode.rainbow();
      }
    }

    // gentle drag so things settle
    this.vx *= 0.985;
    this.vy *= 0.985;

    this.x += this.vx;
    this.y += this.vy;

    // wrap around edges
    if (this.x < 0) this.x = width;
    if (this.x > width) this.x = 0;
    if (this.y < 0) this.y = height;
    if (this.y > height) this.y = 0;
  }

  draw() {
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fillStyle = this.baseColor;
    ctx.fill();
  }
}

// ---------- Particle system ----------
let particles = [];
function buildParticles(n) {
  particles = [];
  for (let i = 0; i < n; i++) {
    particles.push(new Particle());
  }
  document.getElementById('stat-count').textContent = n;
}
buildParticles(particleCount);

// ---------- Mouse / touch events ----------
canvas.addEventListener('mousemove', (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  mouse.active = true;
});

canvas.addEventListener('mouseleave', () => {
  mouse.active = false;
});

canvas.addEventListener('mousedown', () => { mouse.down = true; });
window.addEventListener('mouseup', () => { mouse.down = false; });

canvas.addEventListener('touchmove', (e) => {
  e.preventDefault();
  const t = e.touches[0];
  mouse.x = t.clientX;
  mouse.y = t.clientY;
  mouse.active = true;
}, { passive: false });

canvas.addEventListener('touchend', () => {
  mouse.active = false;
});

// ---------- Keyboard shortcuts ----------
window.addEventListener('keydown', (e) => {
  const map = { '1': 'attract', '2': 'repel', '3': 'vortex', '4': 'explode', '5': 'rainbow' };
  if (map[e.key]) {
    setMode(map[e.key]);
  }
});

// ---------- UI wiring ----------
function setMode(newMode) {
  mode = newMode;
  document.getElementById('stat-mode').textContent = newMode;
  document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mode === newMode);
  });
}

document.querySelectorAll('.mode-btn').forEach(btn => {
  btn.addEventListener('click', () => setMode(btn.dataset.mode));
});

document.getElementById('countSlider').addEventListener('input', (e) => {
  particleCount = parseInt(e.target.value, 10);
  buildParticles(particleCount);
});

document.getElementById('trailSlider').addEventListener('input', (e) => {
  const val = parseInt(e.target.value, 10);
  trailAlpha = (100 - val) / 100;
});

document.getElementById('resetBtn').addEventListener('click', () => {
  buildParticles(particleCount);
  // little screen flash for feedback
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(0, 0, width, height);
});

// ---------- FPS counter ----------
let lastFrameTime = performance.now();
let frameCount = 0;
let fpsAccum = 0;

function updateFps(now) {
  const delta = now - lastFrameTime;
  lastFrameTime = now;
  frameCount++;
  fpsAccum += 1000 / delta;
  if (frameCount >= 15) {
    const avg = Math.round(fpsAccum / frameCount);
    document.getElementById('stat-fps').textContent = avg;
    frameCount = 0;
    fpsAccum = 0;
  }
}

// ---------- Main loop ----------
function animate(now) {
  ctx.fillStyle = `rgba(5, 5, 10, ${1 - trailAlpha})`;
  ctx.fillRect(0, 0, width, height);

  // draw a soft glow where the mouse is
  if (mouse.active) {
    const grad = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 80);
    grad.addColorStop(0, 'rgba(255,255,255,0.06)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(mouse.x, mouse.y, 80, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < particles.length; i++) {
    particles[i].update();
    particles[i].draw();
  }

  updateFps(now);
  requestAnimationFrame(animate);
}

requestAnimationFrame(animate);

// fade hint after first interaction
canvas.addEventListener('mousemove', function fadeHint() {
  const hint = document.getElementById('hint');
  if (hint) {
    hint.style.transition = 'opacity 1s ease';
    hint.style.opacity = '0';
    setTimeout(() => hint.remove(), 1000);
  }
  canvas.removeEventListener('mousemove', fadeHint);
}, { once: true });
