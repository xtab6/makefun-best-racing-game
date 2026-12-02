// Solar Sprint — input: keyboard state plus mouse position and clicks,
// consumed by the menu screens and the pause overlay.

function makeInput() {
  const input = {
    keys: {},
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
  };

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    input.keys[k] = true;
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => {
    input.keys[e.key.toLowerCase()] = false;
  });
  window.addEventListener('blur', () => {
    input.keys = {};
  });

  function trackMouse(e) {
    const rect = document.getElementById('game').getBoundingClientRect();
    const scaleX = VIEW_W / rect.width;
    const scaleY = VIEW_H / rect.height;
    input.mouse.x = (e.clientX - rect.left) * scaleX;
    input.mouse.y = (e.clientY - rect.top) * scaleY;
  }
  window.addEventListener('mousemove', trackMouse);
  window.addEventListener('mousedown', (e) => {
    trackMouse(e);
    input.mouse.clicked = true;
    input.mouse.clickX = input.mouse.x;
    input.mouse.clickY = input.mouse.y;
  });

  input.drive = function drive() {
    const k = input.keys;
    const steer =
      (k.arrowleft || k.a ? -1 : 0) + (k.arrowright || k.d ? 1 : 0);
    return {
      steer,
      throttle: k.arrowup || k.w ? 1 : 0,
      brake: k.arrowdown || k.s ? 1 : 0,
      drift: !!k[' '],
    };
  };

  input.pressed = function pressed(key) {
    if (input.keys[key]) {
      input.keys[key] = false;
      return true;
    }
    return false;
  };

  input.consumeClick = function consumeClick() {
    if (!input.mouse.clicked) return null;
    input.mouse.clicked = false;
    return { x: input.mouse.clickX, y: input.mouse.clickY };
  };

  input.inRect = function inRect(x, y, w, h) {
    const m = input.mouse;
    return m.x >= x && m.x <= x + w && m.y >= y && m.y <= y + h;
  };

  return input;
}
