/** A small frame counter, toggled with the P key. It counts the browser's own frames, so it works over any screen. */
export function bindFps(): void {
  const box = document.getElementById('fps')!;
  let on = false;
  let frames = 0;
  let last = performance.now();
  let slowest = 0;
  let previous = last;

  const tick = (now: number) => {
    requestAnimationFrame(tick);
    if (!on) return;
    frames++;
    slowest = Math.max(slowest, now - previous);
    previous = now;
    if (now - last < 500) return;
    box.textContent = `${Math.round((frames * 1000) / (now - last))} fps  worst ${slowest.toFixed(1)} ms`;
    frames = 0;
    slowest = 0;
    last = now;
  };

  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyP' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    on = !on;
    box.hidden = !on;
    frames = 0;
    last = previous = performance.now();
  });
  requestAnimationFrame(tick);
}
