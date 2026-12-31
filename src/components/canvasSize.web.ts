// Keep drawing coordinates in CSS pixels, including after a browser zoom or
// a move to another display. Only measure layout when the size can change.
export function observeCanvasSize(ctx: CanvasRenderingContext2D, resized: (width: number, height: number) => void) {
  const { canvas } = ctx;
  let resolution: MediaQueryList;
  function resize() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(width * dpr);
    const h = Math.round(height * dpr);
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    ctx.setTransform(w / width, 0, 0, h / height, 0, 0);
    resized(width, height);
  }
  function watchResolution() {
    resolution = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    resolution.addEventListener('change', watchResolution, { once: true });
    resize();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  watchResolution();
  return () => {
    observer.disconnect();
    resolution.removeEventListener('change', watchResolution);
  };
}
