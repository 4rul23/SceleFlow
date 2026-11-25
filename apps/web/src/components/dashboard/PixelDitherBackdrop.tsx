import { useEffect, useRef } from "react";

interface PixelCell {
  x: number;
  y: number;
  size: number;
  tone: "soft" | "mist" | "knockout";
  baseAlpha: number;
  phase: number;
  speed: number;
}

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function hash2D(ix: number, iy: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function valueNoise2D(x: number, y: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2D(x0, y0);
  const b = hash2D(x0 + 1, y0);
  const c = hash2D(x0, y0 + 1);
  const d = hash2D(x0 + 1, y0 + 1);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number): number {
  return (
    0.65 * valueNoise2D(x, y) +
    0.35 * valueNoise2D(x * 2.1 + 7.3, y * 2.1 + 3.1)
  );
}

interface MonochromeBluePalette {
  mist: string;
  soft: string;
  azure: string;
  knockout: string;
  auraCore: string;
  auraEdge: string;
  maxRestAlpha: number;
}

function getPalette(isDark: boolean): MonochromeBluePalette {
  if (isDark) {
    return {
      mist: "30, 58, 95",
      soft: "59, 130, 246",
      azure: "56, 189, 248",
      knockout: "27, 35, 53",
      auraCore: "23, 37, 84",
      auraEdge: "59, 130, 246",
      maxRestAlpha: 0.2,
    };
  }

  return {
    mist: "219, 234, 254",
    soft: "147, 197, 253",
    azure: "59, 130, 246",
    knockout: "255, 255, 255",
    auraCore: "219, 234, 254",
    auraEdge: "147, 197, 253",
    maxRestAlpha: 0.16,
  };
}

/**
 * Whisper-subtle monochromatic pale-blue pixel dissolve confined to the far
 * top-right viewport corner on tablet/desktop viewports (>= 768px).
 */
export function PixelDitherBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduceMotion = motionQuery.matches;
    let isDark = document.documentElement.classList.contains("dark");

    let width = 0;
    let height = 0;
    let dpr = 1;
    let cells: PixelCell[] = [];
    let auraBuffer: HTMLCanvasElement | null = null;
    let rafId = 0;
    const startTime = performance.now();

    const pointer = { x: -9999, y: -9999, active: false };

    function buildAuraLayer(palette: MonochromeBluePalette) {
      if (!auraBuffer) {
        auraBuffer = document.createElement("canvas");
      }
      auraBuffer.width = Math.max(1, Math.floor(width * dpr));
      auraBuffer.height = Math.max(1, Math.floor(height * dpr));
      const actx = auraBuffer.getContext("2d");
      if (!actx) return;

      actx.setTransform(dpr, 0, 0, dpr, 0, 0);
      actx.clearRect(0, 0, width, height);

      if (width < 768) return;

      const cx = width * 0.96;
      const cy = height * 0.04;
      const radius = Math.min(width * 0.34, 420);
      const grad = actx.createRadialGradient(cx, cy, 0, cx, cy, radius);

      const peakAlpha = isDark ? 0.18 : 0.24;
      const midAlpha = isDark ? 0.06 : 0.08;

      grad.addColorStop(0, `rgba(${palette.auraCore}, ${peakAlpha.toFixed(3)})`);
      grad.addColorStop(0.5, `rgba(${palette.auraEdge}, ${midAlpha.toFixed(3)})`);
      grad.addColorStop(1, `rgba(${palette.auraCore}, 0)`);

      actx.fillStyle = grad;
      actx.beginPath();
      actx.arc(cx, cy, radius, 0, Math.PI * 2);
      actx.fill();
    }

    function rebuildField() {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas!.width = Math.max(1, Math.floor(width * dpr));
      canvas!.height = Math.max(1, Math.floor(height * dpr));

      const palette = getPalette(isDark);
      buildAuraLayer(palette);

      // Keep mobile (< 768px) completely pure and uncluttered
      if (width < 768) {
        cells = [];
        return;
      }

      // 8px grid with 5px crisp squares, tightly feathered along the far top-right edge
      const step = 8;
      const squareSize = 5;
      const rxReach = Math.min(width * 0.29, 390);
      const ryReach = Math.min(height * 0.29, 250);
      const startCol = Math.max(0, Math.floor((width - rxReach) / step));
      const endCol = Math.ceil(width / step);
      const endRow = Math.min(Math.ceil(height / step), Math.ceil(ryReach / step));

      const nextCells: PixelCell[] = [];

      for (let gy = 0; gy < endRow; gy++) {
        const py = gy * step;
        const dy = py;

        for (let gx = startCol; gx < endCol; gx++) {
          const px = gx * step;
          const dx = width - px;

          const normDist = Math.hypot(dx / rxReach, dy / ryReach);
          if (normDist >= 1) continue;

          const t = 1 - normDist;
          const falloff = t * t * t;
          if (falloff < 0.04) continue;

          const cluster = fbm(gx * 0.16, gy * 0.16);
          const bayer = (BAYER_4X4[gy & 3][gx & 3] + 0.5) / 16;
          const density = falloff * (0.62 + 0.68 * cluster);

          if (density < bayer * 0.85 + 0.12) continue;

          const rnd = hash2D(gx + 31, gy + 73);
          const tone: PixelCell["tone"] =
            rnd < 0.22 && falloff > 0.25
              ? "knockout"
              : rnd > 0.52
                ? "soft"
                : "mist";

          const rawAlpha =
            (0.05 + falloff * (isDark ? 0.16 : 0.13)) *
            (tone === "knockout" ? 0.85 : 1);

          nextCells.push({
            x: px,
            y: py,
            size: squareSize,
            tone,
            baseAlpha: Math.min(palette.maxRestAlpha, rawAlpha),
            phase: rnd * Math.PI * 2,
            speed: 0.45 + hash2D(gx + 97, gy + 17) * 0.55,
          });
        }
      }

      cells = nextCells;
    }

    function drawFrame(now: number) {
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      if (width < 768) return;

      const palette = getPalette(isDark);
      const elapsed = (now - startTime) * 0.001;

      if (auraBuffer) {
        ctx.drawImage(auraBuffer, 0, 0, width, height);
      }

      const hoverRadius = 135;
      const hoverRadiusSq = hoverRadius * hoverRadius;

      for (let i = 0; i < cells.length; i++) {
        const cell = cells[i];
        const shimmer = reduceMotion
          ? 1
          : 0.82 + 0.18 * Math.sin(elapsed * cell.speed + cell.phase);

        let boost = 0;
        if (pointer.active && !reduceMotion) {
          const dx = cell.x - pointer.x;
          const dy = cell.y - pointer.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < hoverRadiusSq) {
            const proximity = 1 - Math.sqrt(distSq) / hoverRadius;
            boost = proximity * proximity * (isDark ? 0.09 : 0.08);
          }
        }

        const alpha = Math.min(
          palette.maxRestAlpha + (boost > 0 ? 0.08 : 0),
          cell.baseAlpha * shimmer + boost
        );
        if (alpha <= 0.008) continue;

        let rgb: string;
        if (cell.tone === "knockout") {
          rgb = palette.knockout;
        } else if (boost > 0.03) {
          rgb = palette.azure;
        } else {
          rgb = cell.tone === "soft" ? palette.soft : palette.mist;
        }

        ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
        ctx.fillRect(cell.x, cell.y, cell.size, cell.size);
      }
    }

    function startLoop() {
      cancelAnimationFrame(rafId);
      if (reduceMotion) {
        drawFrame(performance.now());
        return;
      }
      const tick = (now: number) => {
        if (!document.hidden) {
          drawFrame(now);
        }
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    }

    let resizeTimer = 0;
    function handleResize() {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        rebuildField();
        if (reduceMotion) {
          drawFrame(performance.now());
        }
      }, 120);
    }

    function handlePointerMove(event: PointerEvent) {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.active = true;
    }

    function handlePointerLeave() {
      pointer.active = false;
    }

    function handleMotionChange(event: MediaQueryListEvent) {
      reduceMotion = event.matches;
      startLoop();
    }

    const themeObserver = new MutationObserver(() => {
      const nextDark = document.documentElement.classList.contains("dark");
      if (nextDark !== isDark) {
        isDark = nextDark;
        rebuildField();
        if (reduceMotion) {
          drawFrame(performance.now());
        }
      }
    });

    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    rebuildField();
    startLoop();

    window.addEventListener("resize", handleResize);
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerleave", handlePointerLeave);
    window.addEventListener("blur", handlePointerLeave);
    motionQuery.addEventListener("change", handleMotionChange);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(resizeTimer);
      themeObserver.disconnect();
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerleave", handlePointerLeave);
      window.removeEventListener("blur", handlePointerLeave);
      motionQuery.removeEventListener("change", handleMotionChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 hidden h-full w-full md:block"
    />
  );
}
