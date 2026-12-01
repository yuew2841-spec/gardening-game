// Sunnypatch Garden — input: mouse position, clicks and keyboard.
// The renderer owns every clickable rectangle (buildHitAreas); this module only
// turns browser events into game actions, so layout lives in one place.

export function attachInput(canvas, handlers) {
  const toGame = (e) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  canvas.addEventListener('mousemove', (e) => {
    const p = toGame(e);
    handlers.onMove(p.x, p.y);
  });
  canvas.addEventListener('mouseleave', () => handlers.onMove(-1, -1));
  canvas.addEventListener('click', (e) => {
    const p = toGame(e);
    handlers.onClick(p.x, p.y);
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    handlers.onKey(e.key.toLowerCase());
  });
}

/** Plot rectangle for a bed index, in canvas pixels. */
export function plotRect(index, garden) {
  const col = index % 6;
  const row = Math.floor(index / 6);
  return {
    x: garden.x + col * (garden.plot + garden.gap),
    y: garden.y + row * (garden.plot + garden.gap),
    w: garden.plot,
    h: garden.plot,
  };
}

export function pointInRect(x, y, r) {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}
