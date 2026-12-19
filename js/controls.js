'use strict';

// A physical key and several fingers may all be holding the same action.
const keyboard = new Set();
const touches = new Map();
const stick = $('stick');
const pad = { id: null, x: 0, y: 0, walk: 0, run: false };
let aimPointer = null;

function keyboardDown(key) {
  keyboard.add(key);
  keys.add(key);
}

function releaseKey(key) {
  if (keyboard.has(key)) return;
  for (const touch of touches.values()) if (touch.key === key) return;
  keys.delete(key);
}

function keyboardUp(key) {
  keyboard.delete(key);
  releaseKey(key);
}

function releaseButton(id) {
  const touch = touches.get(id);
  if (!touch) return;
  touches.delete(id);
  releaseKey(touch.key);
  for (const other of touches.values()) if (other.button === touch.button) return;
  touch.button?.classList.remove('held');
}

function stopStick() {
  if (pad.id == null) return;
  Object.assign(pad, { id: null, x: 0, y: 0, walk: 0, run: false });
  stick.firstElementChild.style.transform = '';
  stick.classList.remove('held', 'running');
}

function stopAttack() {
  aimPointer = null;
  mouse.down = mouse.active = false;
  for (const [id, touch] of touches) if (touch.key === 'fire') releaseButton(id);
  keys.delete('fire');
}

function clearControls() {
  stopAttack();
  stopStick();
  for (const id of touches.keys()) releaseButton(id);
  keyboard.clear();
  keys.clear();
}

function movementInput() {
  if (pad.walk) return pad;
  const x = +(keys.has('d') || keys.has('arrowright')) - +(keys.has('a') || keys.has('arrowleft'));
  const y = +(keys.has('s') || keys.has('arrowdown')) - +(keys.has('w') || keys.has('arrowup'));
  return { x, y, walk: 1, run: false };
}

function updateStick(e) {
  if (pad.id !== e.pointerId) return;
  const box = stick.getBoundingClientRect(),
    x = e.clientX - box.left - box.width / 2,
    y = e.clientY - box.top - box.height / 2,
    radius = box.width * 0.38,
    distance = Math.hypot(x, y),
    scale = radius / Math.max(radius, distance);
  // Allow full acceleration and full steering together, with room to steer straight.
  const axis = v => Math.sign(v) * clamp((Math.abs(v) - 7) / (radius - 7), 0, 1);
  pad.x = p.car ? axis(x) : (x * scale) / radius;
  pad.y = p.car ? axis(y) : (y * scale) / radius;
  pad.walk = clamp((distance - 7) / (radius * 0.68 - 7), 0, 1);
  pad.run = !p.car && distance >= radius * 0.9;
  stick.firstElementChild.style.transform = 'translate(' + x * scale + 'px,' + y * scale + 'px)';
  stick.classList.toggle('running', pad.run);
  if (!mouse.down) mouse.active = false;
}

function setAim(e) {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  mouse.active = true;
}

canvas.addEventListener('pointermove', e => {
  if (mode !== 'play' || p.car) return;
  if (aimPointer === e.pointerId || (aimPointer == null && e.pointerType === 'mouse' && !e.buttons))
    setAim(e);
});
canvas.addEventListener('pointerdown', e => {
  if (e.button !== 0 || mode !== 'play' || p.car || p.evade || aimPointer != null) return;
  stopAttack();
  aimPointer = e.pointerId;
  setAim(e);
  mouse.down = true;
  canvas.setPointerCapture(e.pointerId);
  if (!p.kite) pressAttack();
});
canvas.addEventListener('contextmenu', e => e.preventDefault());

function captureTouch(element, start) {
  // Do not let a tap click through to a menu that opened on pointerdown.
  element.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
  element.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (mode !== 'play' || e.button !== 0) return;
    element.setPointerCapture(e.pointerId);
    start(e);
  });
}

captureTouch(stick, e => {
  if (pad.id != null) return;
  pad.id = e.pointerId;
  stick.classList.add('held');
  updateStick(e);
});
stick.addEventListener('pointermove', updateStick);

const arrows = new Set(['w', 'a', 's', 'd']);
function holdButton(id, button, key, direction) {
  touches.set(id, { button, key, direction });
  if (!button) return;
  button.classList.add('held');
  keys.add(key);
}
for (const button of document.querySelectorAll('[data-key]')) {
  const slot = button.dataset.key;
  captureTouch(button, e => {
    const binding = touchBindings[slot];
    const key = p.kite && slot === 'fire' ? 'reel' : (p.car ? binding?.key : binding?.foot) || slot;
    if (key === 'fire') {
      if (mouse.down || p.evade || !assistAttack(true)) return;
    }
    holdButton(e.pointerId, button, key, arrows.has(slot));
    keyAction(key);
  });
  if (!arrows.has(slot)) continue;
  button.addEventListener('pointermove', e => {
    const old = touches.get(e.pointerId);
    if (!old?.direction) return;
    const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest('#touch .pad button');
    const next = arrows.has(hit?.dataset.key) ? hit : null;
    if (next === old.button) return;
    releaseButton(e.pointerId);
    holdButton(e.pointerId, next, next?.dataset.key, true);
  });
}
function endPointer(e) {
  if (e.pointerId === pad.id) stopStick();
  if (e.pointerId === aimPointer) {
    aimPointer = null;
    mouse.down = false;
    if (e.pointerType !== 'mouse' || e.type === 'pointercancel') mouse.active = false;
  }
  releaseButton(e.pointerId);
}
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) addEventListener(type, endPointer);
