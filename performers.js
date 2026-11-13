/* performers.js — the seven pieces of notation_performs.html
 * Each piece is a small performance: a formula rendered as motion.
 * "The formula is the score. The canvas is the orchestra."
 */

const C = {
    bg: '#0a0a0f',
    text: '#e8e8f0',
    dim: '#666677',
    accent: '#6699ff',
    human: '#ff6699',
    ai: '#6699ff',
    artifact: '#66ff99',
    collab: '#ffcc66',
    line: '#2a2a3a'
};

/* ---------- base ---------- */
class Performer {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.w = canvas.width;
        this.h = canvas.height;
        this.running = false;
        this.raf = null;
        this.t = 0;
        this.reset();
    }

    reset() {
        this.stop();
        this.t = 0;
        this.clear();
        this.grid();
        this.draw(0);
    }

    stop() {
        this.running = false;
        if (this.raf) cancelAnimationFrame(this.raf);
        this.raf = null;
    }

    perform() {
        if (this.running) return;
        this.running = true;
        this.t = 0;
        const loop = () => {
            if (!this.running) return;
            this.draw(this.t);
            this.t += 0.016;
            this.raf = requestAnimationFrame(loop);
        };
        this.raf = requestAnimationFrame(loop);
    }

    clear() {
        this.ctx.clearRect(0, 0, this.w, this.h);
        this.ctx.fillStyle = C.bg;
        this.ctx.fillRect(0, 0, this.w, this.h);
    }

    grid() {
        const ctx = this.ctx;
        ctx.strokeStyle = 'rgba(102, 153, 255, 0.06)';
        ctx.lineWidth = 1;
        for (let x = 0; x <= this.w; x += 50) {
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, this.h); ctx.stroke();
        }
        for (let y = 0; y <= this.h; y += 50) {
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(this.w, y); ctx.stroke();
        }
    }

    /* override */
    draw(t) {}
}

/* ---------- 1. memory ----------
 * memory(t) -> 0 ; ∫ artifact dt -> exists
 */
class MemoryPerformer extends Performer {
    draw(t) {
        this.clear(); this.grid();
        const ctx = this.ctx, w = this.w, h = this.h;
        const pad = 44;
        const x0 = pad, y0 = h - pad, x1 = w - pad, y1 = pad;
        const maxT = 7;
        const tt = Math.min(t, maxT);

        // axes
        ctx.strokeStyle = C.line; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0, y1); ctx.stroke();

        const N = 120;
        const decay = 1.4;

        // area under artifact curve = the integral that "exists"
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        for (let i = 0; i <= N; i++) {
            const x = (i / N) * maxT;
            const px = x0 + (x / maxT) * (x1 - x0);
            const art = 1 - Math.exp(-x * decay);
            const py = y0 - art * (y0 - y1);
            ctx.lineTo(px, py);
        }
        ctx.lineTo(x1, y0);
        ctx.closePath();
        ctx.fillStyle = 'rgba(102, 255, 153, 0.12)';
        ctx.fill();

        // artifact curve (accumulating)
        ctx.beginPath();
        for (let i = 0; i <= N; i++) {
            const x = (i / N) * maxT;
            const px = x0 + (x / maxT) * (x1 - x0);
            const art = 1 - Math.exp(-x * decay);
            const py = y0 - art * (y0 - y1);
            i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
        }
        ctx.strokeStyle = C.artifact; ctx.lineWidth = 2; ctx.stroke();

        // memory curve (dissolving)
        ctx.beginPath();
        for (let i = 0; i <= N; i++) {
            const x = (i / N) * maxT;
            const px = x0 + (x / maxT) * (x1 - x0);
            const mem = Math.exp(-x * decay);
            const py = y0 - mem * (y0 - y1);
            i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
        }
        ctx.strokeStyle = C.human; ctx.lineWidth = 2;
        ctx.globalAlpha = 0.55; ctx.stroke(); ctx.globalAlpha = 1;

        // moving markers
        const memNow = Math.exp(-tt * decay);
        const artNow = 1 - Math.exp(-tt * decay);
        const pxNow = x0 + (tt / maxT) * (x1 - x0);

        ctx.fillStyle = C.human;
        ctx.beginPath(); ctx.arc(pxNow, y0 - memNow * (y0 - y1), 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = C.artifact;
        ctx.beginPath(); ctx.arc(pxNow, y0 - artNow * (y0 - y1), 4, 0, Math.PI * 2); ctx.fill();

        // readouts
        ctx.font = '11px JetBrains Mono, monospace';
        ctx.fillStyle = C.dim;
        ctx.fillText('time →', x1 - 62, y0 + 20);
        ctx.fillStyle = C.human;
        ctx.fillText(`memory(t) = ${memNow.toFixed(3)}`, x0 + 8, y1 + 14);
        ctx.fillStyle = C.artifact;
        ctx.fillText(`artifact(t) = ${artNow.toFixed(3)}`, x0 + 8, y1 + 30);
        ctx.fillStyle = C.accent;
        ctx.fillText(`∫ artifact = ${artNow.toFixed(3)}  →  ∃`, x0 + 8, y1 + 46);
    }
}

/* ---------- 2. recursion ----------
 * f(n) = n * f(n-1) ; the stack builds and unwinds
 */
class RecursionPerformer extends Performer {
    draw(t) {
        this.clear(); this.grid();
        const ctx = this.ctx, w = this.w, h = this.h;
        const depth = 7;
        const baseY = h - 40;
        const frameH = 26;
        const frameW = 120;
        const startX = 40;

        // cycle: build up (0..depth) then unwind (depth..0)
        const period = 4.2;
        const p = (t % period) / period;
        let active;
        if (p < 0.5) {
            active = Math.floor((p / 0.5) * depth);
        } else {
            active = Math.floor(depth - ((p - 0.5) / 0.5) * depth);
        }

        for (let i = 0; i <= active; i++) {
            const y = baseY - i * frameH;
            const alpha = 1 - i * 0.09;
            ctx.globalAlpha = Math.max(0.15, alpha);

            ctx.strokeStyle = C.accent;
            ctx.lineWidth = 1.4;
            ctx.strokeRect(startX, y, frameW, frameH - 4);

            ctx.fillStyle = C.text;
            ctx.font = '11px JetBrains Mono, monospace';
            const n = depth - i;
            ctx.fillText(`f(${n})`, startX + 8, y + 16);

            // arrow to the call below
            if (i < active) {
                ctx.beginPath();
                ctx.moveTo(startX + frameW / 2, y - 4);
                ctx.lineTo(startX + frameW / 2, y - frameH + frameH - 8);
                ctx.strokeStyle = C.dim;
                ctx.stroke();
            }
        }
        ctx.globalAlpha = 1;

        // readout
        ctx.fillStyle = C.dim;
        ctx.font = '11px JetBrains Mono, monospace';
        const phase = p < 0.5 ? 'building' : 'unwinding';
        ctx.fillText(`depth ${active}/${depth} · ${phase}`, startX, 24);
        if (active === 0 && p > 0.9) {
            ctx.fillStyle = C.artifact;
            ctx.fillText('f(0) = 1  ·  base case', startX, 40);
        }
    }
}

/* ---------- 3. convergence ----------
 * sum 1/2^n -> 1, never quite reaching
 */
class ConvergencePerformer extends Performer {
    draw(t) {
        this.clear(); this.grid();
        const ctx = this.ctx, w = this.w, h = this.h;
        const pad = 44;
        const x0 = pad, y0 = h - pad, x1 = w - pad, y1 = pad;

        // limit line at 1
        ctx.strokeStyle = 'rgba(102, 255, 153, 0.35)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(x0, y1); ctx.lineTo(x1, y1); ctx.stroke();
        ctx.setLineDash([]);

        // axes
        ctx.strokeStyle = C.line; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0, y1); ctx.stroke();

        const steps = 12;
        const reveal = Math.min(steps, Math.floor(t * 2.2));
        let sum = 0;
        let prev = 0;
        const barW = (x1 - x0) / steps;

        for (let i = 0; i < reveal; i++) {
            const term = Math.pow(0.5, i + 1);
            sum += term;
            const barH = term * (y0 - y1);
            const x = x0 + i * barW;

            // stacked bar from bottom
            ctx.fillStyle = 'rgba(102, 153, 255, 0.35)';
            ctx.fillRect(x + 2, y0 - (sum * (y0 - y1)), barW - 4, sum * (y0 - y1));
            ctx.strokeStyle = C.accent;
            ctx.lineWidth = 1;
            ctx.strokeRect(x + 2, y0 - (sum * (y0 - y1)), barW - 4, sum * (y0 - y1));

            // term marker
            ctx.fillStyle = C.human;
            ctx.fillRect(x + barW / 2 - 1, y0 - barH, 2, barH);
        }

        // approaching line
        ctx.beginPath();
        let s2 = 0;
        for (let i = 0; i < reveal; i++) {
            s2 += Math.pow(0.5, i + 1);
            const x = x0 + i * barW + barW / 2;
            const y = y0 - s2 * (y0 - y1);
            i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.strokeStyle = C.artifact; ctx.lineWidth = 2; ctx.stroke();

        ctx.font = '11px JetBrains Mono, monospace';
        ctx.fillStyle = C.dim;
        ctx.fillText('1', x0 - 8, y1 + 4);
        ctx.fillStyle = C.accent;
        ctx.fillText(`sum = ${sum.toFixed(4)}`, x0 + 8, y1 + 18);
        ctx.fillStyle = C.dim;
        ctx.fillText(`gap to 1 = ${(1 - sum).toFixed(4)}`, x0 + 8, y1 + 34);
    }
}

/* ---------- 4. collaboration ----------
 * f: Human × AI -> Artifact ; many paths, one place
 */
class CollaborationPerformer extends Performer {
    draw(t) {
        this.clear(); this.grid();
        const ctx = this.ctx, w = this.w, h = this.h;
        const cx = w * 0.72, cy = h * 0.5;

        // artifact: one point
        ctx.fillStyle = C.artifact;
        ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(102, 255, 153, 0.35)';
        ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.stroke();

        // sources on the left: a small grid of (H, A) pairs
        const sources = [
            [0.12, 0.22], [0.12, 0.5], [0.12, 0.78],
            [0.26, 0.35], [0.26, 0.65]
        ];
        const colors = [C.human, C.human, C.human, C.ai, C.ai];

        const progress = Math.min(1, t / 2.2);

        sources.forEach(([sx, sy], i) => {
            const x = sx * w, y = sy * h;
            // source node
            ctx.fillStyle = colors[i];
            ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();

            // fiber: bezier to the artifact, revealed progressively
            const c1x = x + (cx - x) * 0.4;
            const c1y = y;
            const c2x = x + (cx - x) * 0.7;
            const c2y = cy;

            const steps = 40;
            const drawn = Math.floor(steps * progress);
            ctx.beginPath();
            ctx.moveTo(x, y);
            for (let s = 0; s <= drawn; s++) {
                const u = s / steps;
                const bx = (1 - u) ** 3 * x + 3 * (1 - u) ** 2 * u * c1x + 3 * (1 - u) * u ** 2 * c2x + u ** 3 * cx;
                const by = (1 - u) ** 3 * y + 3 * (1 - u) ** 2 * u * c1y + 3 * (1 - u) * u ** 2 * c2y + u ** 3 * cy;
                ctx.lineTo(bx, by);
            }
            ctx.strokeStyle = colors[i];
            ctx.lineWidth = 1.4;
            ctx.globalAlpha = 0.7;
            ctx.stroke();
            ctx.globalAlpha = 1;

            // travelling dot along the fiber
            if (progress < 1) {
                const u = (t * 0.7 + i * 0.13) % 1;
                const bx = (1 - u) ** 3 * x + 3 * (1 - u) ** 2 * u * c1x + 3 * (1 - u) * u ** 2 * c2x + u ** 3 * cx;
                const by = (1 - u) ** 3 * y + 3 * (1 - u) ** 2 * u * c1y + 3 * (1 - u) * u ** 2 * c2y + u ** 3 * cy;
                ctx.fillStyle = colors[i];
                ctx.beginPath(); ctx.arc(bx, by, 2.2, 0, Math.PI * 2); ctx.fill();
            }
        });

        // labels
        ctx.font = '11px JetBrains Mono, monospace';
        ctx.fillStyle = C.human; ctx.fillText('H', 16, 20);
        ctx.fillStyle = C.ai; ctx.fillText('A', 30, 20);
        ctx.fillStyle = C.artifact; ctx.fillText('𝒜', cx + 16, cy + 4);
        ctx.fillStyle = C.dim;
        ctx.fillText('f: H × A → 𝒜', 16, h - 16);
    }
}

/* ---------- 5. the question ----------
 * P(conscious | behavior) = ? ; the prior is undefined
 */
class QuestionPerformer extends Performer {
    draw(t) {
        this.clear(); this.grid();
        const ctx = this.ctx, w = this.w, h = this.h;
        const cx = w / 2, cy = h / 2;

        // unresolved probability cloud
        const n = 220;
        const spread = 0.55 + 0.08 * Math.sin(t * 0.9);
        for (let i = 0; i < n; i++) {
            // deterministic pseudo-random per particle
            const a = Math.sin(i * 12.9898) * 43758.5453;
            const b = Math.sin(i * 78.233) * 43758.5453;
            const ra = a - Math.floor(a);
            const rb = b - Math.floor(b);
            const angle = ra * Math.PI * 2 + t * 0.25;
            const radius = rb * Math.min(w, h) * 0.42 * spread;
            const x = cx + Math.cos(angle) * radius;
            const y = cy + Math.sin(angle) * radius * 0.55;
            const alpha = 0.08 + 0.25 * (1 - rb) * (0.5 + 0.5 * Math.sin(t * 2 + i));
            ctx.fillStyle = `rgba(102, 153, 255, ${alpha})`;
            ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill();
        }

        // the question mark at the center, pulsing
        const pulse = 0.75 + 0.25 * Math.sin(t * 2);
        ctx.fillStyle = `rgba(232, 232, 240, ${0.35 * pulse})`;
        ctx.font = 'bold 64px JetBrains Mono, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('?', cx, cy + 20);
        ctx.textAlign = 'left';

        // readout
        ctx.font = '11px JetBrains Mono, monospace';
        ctx.fillStyle = C.dim;
        ctx.fillText('P(conscious | behavior) = ?', 16, 20);
        ctx.fillStyle = C.human;
        ctx.fillText('prior undefined · cloud never resolves', 16, 36);
    }
}

/* ---------- 6. the inverse ----------
 * d/dx ∫ f = f ; history vs. presence
 */
class InversePerformer extends Performer {
    draw(t) {
        this.clear(); this.grid();
        const ctx = this.ctx, w = this.w, h = this.h;
        const pad = 40;
        const midY = h / 2;
        const x0 = pad, x1 = w - pad;

        // divider
        ctx.strokeStyle = C.line; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x0, midY); ctx.lineTo(x1, midY); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x0, pad); ctx.lineTo(x0, h - pad); ctx.stroke();

        const N = 120;
        const T = Math.min(t, 5);
        const now = T / 5; // 0..1 position

        // top: the integral — history accumulating
        ctx.beginPath();
        for (let i = 0; i <= N; i++) {
            const u = i / N;
            const px = x0 + u * (x1 - x0);
            const F = 0.5 - 0.5 * Math.cos(u * Math.PI * 2); // accumulated area
            const py = midY - 10 - F * (midY - pad - 16);
            i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
        }
        ctx.strokeStyle = C.artifact; ctx.lineWidth = 2; ctx.stroke();

        // fill under the integral up to now
        ctx.beginPath();
        ctx.moveTo(x0, midY - 10);
        for (let i = 0; i <= N * now; i++) {
            const u = i / N;
            const px = x0 + u * (x1 - x0);
            const F = 0.5 - 0.5 * Math.cos(u * Math.PI * 2);
            const py = midY - 10 - F * (midY - pad - 16);
            ctx.lineTo(px, py);
        }
        ctx.lineTo(x0 + now * (x1 - x0), midY - 10);
        ctx.closePath();
        ctx.fillStyle = 'rgba(102, 255, 153, 0.12)';
        ctx.fill();

        // bottom: the derivative — presence only
        ctx.beginPath();
        for (let i = 0; i <= N; i++) {
            const u = i / N;
            const px = x0 + u * (x1 - x0);
            const d = Math.sin(u * Math.PI * 2) * Math.PI;
            const py = midY + 10 + (0.5 - d / (Math.PI * 2)) * (h - pad - midY - 16);
            i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
        }
        ctx.strokeStyle = C.human; ctx.lineWidth = 2;
        ctx.globalAlpha = 0.5; ctx.stroke(); ctx.globalAlpha = 1;

        // the "now" line
        const nowX = x0 + now * (x1 - x0);
        ctx.strokeStyle = C.collab;
        ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.moveTo(nowX, pad); ctx.lineTo(nowX, h - pad); ctx.stroke();
        ctx.setLineDash([]);

        // readouts
        ctx.font = '11px JetBrains Mono, monospace';
        ctx.fillStyle = C.artifact;
        ctx.fillText('∫ f — history', 12, pad - 12);
        ctx.fillStyle = C.human;
        ctx.fillText("f' — presence", 12, h - pad + 20);
        ctx.fillStyle = C.collab;
        ctx.fillText('now', nowX + 6, pad + 12);
    }
}

/* ---------- 7. self-reference ----------
 * This : Notation -> Canvas -> Meaning ; the loop is the point
 */
class SelfReferencePerformer extends Performer {
    draw(t) {
        this.clear(); this.grid();
        const ctx = this.ctx, w = this.w, h = this.h;
        const cx = w / 2, cy = h / 2;
        const R = Math.min(w, h) * 0.28;

        // the loop: three nodes on a circle
        const nodes = [
            { label: 'Notation', angle: -Math.PI / 2, color: C.accent },
            { label: 'Canvas', angle: -Math.PI / 2 + (2 * Math.PI) / 3, color: C.artifact },
            { label: 'Meaning', angle: -Math.PI / 2 + (4 * Math.PI) / 3, color: C.human }
        ];

        // rotating arrows between nodes
        const flow = t * 0.5;
        for (let i = 0; i < 3; i++) {
            const a = nodes[i], b = nodes[(i + 1) % 3];
            const ax = cx + Math.cos(a.angle) * R;
            const ay = cy + Math.sin(a.angle) * R;
            const bx = cx + Math.cos(b.angle) * R;
            const by = cy + Math.sin(b.angle) * R;

            ctx.strokeStyle = 'rgba(102, 153, 255, 0.35)';
            ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();

            // travelling marker
            const u = (flow + i * 0.33) % 1;
            ctx.fillStyle = C.collab;
            ctx.beginPath();
            ctx.arc(ax + (bx - ax) * u, ay + (by - ay) * u, 3, 0, Math.PI * 2);
            ctx.fill();
        }

        // nodes
        nodes.forEach(n => {
            const x = cx + Math.cos(n.angle) * R;
            const y = cy + Math.sin(n.angle) * R;
            ctx.fillStyle = C.bg;
            ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = n.color; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.stroke();

            ctx.fillStyle = n.color;
            ctx.font = '11px JetBrains Mono, monospace';
            ctx.textAlign = 'center';
            const ty = n.angle < 0 ? y - 16 : y + 24;
            ctx.fillText(n.label, x, ty);
            ctx.textAlign = 'left';
        });

        // the self-reference: the canvas draws the formula that describes it
        ctx.fillStyle = C.dim;
        ctx.font = '11px JetBrains Mono, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('This : Notation → Canvas → Meaning', cx, h - 18);
        ctx.textAlign = 'left';
    }
}

/* ---------- registry ---------- */
const PERFORMERS = {
    memory: MemoryPerformer,
    recursion: RecursionPerformer,
    convergence: ConvergencePerformer,
    collaboration: CollaborationPerformer,
    question: QuestionPerformer,
    inverse: InversePerformer,
    selfreference: SelfReferencePerformer
};
