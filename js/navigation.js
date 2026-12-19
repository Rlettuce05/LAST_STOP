'use strict';

// The 24 px spacing aligns this grid with both directions of the traffic lanes.
// Buildings stay fixed. Copy the grid for a trip so parked cars can move between trips.
const roadStep = 24;
let roadGrid, routeCache;
function guidanceGrid() {
  if (roadGrid) return roadGrid;
  const w = WW / roadStep + 1,
    h = WH / roadStep + 1;
  const grid = new Uint8Array(w * h),
    walking = new Uint8Array(w * h),
    points = [];
  // On an axis-aligned edge, a facade at least one cell wide has a nearest point at
  // an endpoint. This lets both lanes of the 52px clock-shop alley stay walkable.
  const clearance = buildings.every(b => b.w >= roadStep && b.h >= roadStep) ? 14 : 17;
  for (let i = 0; i < grid.length; i++) {
    const x = (i % w) * roadStep,
      y = Math.floor(i / w) * roadStep;
    // The outermost lanes run just 24 px from the city limits. Cars have a 23 px radius.
    grid[i] = +!cityOutdoorFree(x, y, 23.5);
    walking[i] = grid[i] && !cityOutdoorFree(x, y, clearance) ? 1 : 0;
    const offX = x - Math.round(x / S) * S,
      offY = y - Math.round(y / S) * S;
    const point = { x, y, offX, offY };
    point.surface = groundAt(point);
    points.push(point);
  }
  roadGrid = { w, h, grid, walking, points };
  return roadGrid;
}
function drivingCost(index, dx, dy) {
  const point = roadGrid.points[index];
  if (point.surface === 'grass') return 8;
  if (point.surface !== 'road') return 5;
  const offset = point.offY * dx - point.offX * dy;
  // Prefer the same side of the road as through traffic. Allow crossing and pulling over.
  if (offset === 24 || Math.max(Math.abs(point.offX), Math.abs(point.offY)) <= 48) return 1;
  return offset === 0 || offset === 48 ? 2 : 3;
}
// The outer row of 24 px grid points runs through the painted stripes,
// 72 px to either side of an intersection. Prefer the pavement and crossings
// without forcing a long detour when the destination is in the road.
function walkingCost(index, dx, dy) {
  const { surface, offX, offY, x, y } = roadGrid.points[index];
  if (surface !== 'road') return 1;
  const interior = x >= S - 72 && y >= S - 72 && x <= WW - S + 72 && y <= WH - S + 72;
  if (
    interior &&
    ((dx && Math.abs(offY) === 72 && Math.abs(offX) <= 72) ||
      (dy && Math.abs(offX) === 72 && Math.abs(offY) <= 72))
  )
    return 2;
  return 4;
}
function streetRoute(start, target, car, leading = false) {
  const base = guidanceGrid();
  const { w, h, points } = base;
  const grid = (car ? base.grid : base.walking).slice();
  const parked = cars.filter(
    v =>
      v !== car &&
      !v.dead &&
      Math.abs(v.speed) < 1 &&
      (v.traffic ? !car && v.stopped > 0.3 : car || !v.driver)
  );
  function nearby(q, r, visit) {
    const x = Math.round(q.x / roadStep),
      y = Math.round(q.y / roadStep);
    for (let j = Math.max(0, y - r); j <= Math.min(h - 1, y + r); j++)
      for (let i = Math.max(0, x - r); i <= Math.min(w - 1, x + r); i++) {
        const id = j * w + i;
        if (!grid[id]) visit(id, dist(points[id], q));
      }
  }
  for (const v of parked)
    nearby(v, 2, (id, d) => {
      if (d < (car ? 42 : 36)) grid[id] = 1;
    });
  // The first and last short segments may be off the grid, e.g. leaving a parking space.
  function clear(a, b) {
    const steps = Math.ceil(dist(a, b) / 3);
    for (let i = 1; i <= steps; i++) {
      const x = a.x + ((b.x - a.x) * i) / steps,
        y = a.y + ((b.y - a.y) * i) / steps;
      if (!cityOutdoorFree(x, y, car ? car.r : 12)) return false;
      if (parked.some(v => (car ? Math.hypot(v.x - x, v.y - y) < 39 : footContact(v, x, y)))) return false;
    }
    return true;
  }
  function closest(q, departing) {
    let best = -1,
      distance = Infinity;
    nearby(q, departing ? 3 : 9, (id, d) => {
      if (d >= distance || (departing && !clear(q, points[id]))) return;
      best = id;
      distance = d;
    });
    return best;
  }
  const s = closest(start, true),
    t = closest(target, false);
  if (s < 0 || t < 0) return [];
  const path = gridPath({ w, h, grid }, s, t, car ? drivingCost : walkingCost);
  if (!path.length && s !== t) return [];
  const route = [points[s], ...path.map(z => points[z])];
  const last = points[t],
    remaining = dist(last, target);
  // Shop doors sit closer to the wall than a car fits. Leave the last few metres to walk.
  for (let gap = 0; gap < remaining && gap < 40; gap += 6) {
    const q = {
      x: target.x + ((last.x - target.x) * gap) / remaining,
      y: target.y + ((last.y - target.y) * gap) / remaining
    };
    if (clear(last, q)) {
      route.push(q);
      break;
    }
  }
  // Leave room for someone following a few steps behind to round narrow corners.
  // Never shift shared grid points or move a path into a parked vehicle.
  if (leading) {
    for (let i = 0; i + 1 < route.length; i++) {
      const point = route[i];
      if (cityOutdoorFree(point.x, point.y, 20)) continue;
      for (const [dx, dy] of [
        [8, 0],
        [-8, 0],
        [0, 8],
        [0, -8]
      ]) {
        const q = { x: point.x + dx, y: point.y + dy };
        if (cityOutdoorFree(q.x, q.y, 20) && clear(route[i - 1] || start, q) && clear(q, route[i + 1])) {
          route[i] = q;
          break;
        }
      }
    }
  }
  return route;
}

function guidance(start, target) {
  const car = !scene && p.car;
  const key = [Math.round(start.x / roadStep), Math.round(start.y / roadStep), target.x, target.y].join('/');
  if (routeCache?.key === key && routeCache.car === car && time >= routeCache.at && time - routeCache.at < 1)
    return routeCache.path;
  const path = streetRoute(start, target, car);
  routeCache = { key, car, path, at: time };
  return path;
}

function navigationTarget() {
  return waypoint || mission?.target || (shift && (shift.target.inside ? careerSite().door : shift.target));
}

let mapView = { x: 0, y: 0, zoom: 1 },
  dragMap = null;
function mapCenter(q, zoom) {
  mapView.zoom = zoom;
  mapView.x = clamp(q.x - WW / (zoom * 2), 0, WW - WW / zoom);
  mapView.y = clamp(q.y - WH / (zoom * 2), 0, WH - WH / zoom);
}
function redrawMap() {
  const { x, y, zoom } = mapView;
  const start = position(),
    target = navigationTarget();
  mapg.save();
  mapg.scale(zoom, zoom);
  mapg.translate((-x * map.width) / WW, (-y * map.height) / WH);
  drawMap(mapg, map.width, map.height, true);
  mapg.restore();
  $('mapZoom').textContent = zoom === 1 ? '拡大' : '全体';
  $('mapZoom').setAttribute('aria-pressed', String(zoom > 1));
  $('mapClear').disabled = !waypoint;
  $('mapHint').textContent =
    'クリック・タップ・矢印で目的地を設定　' + (zoom > 1 ? 'ドラッグで移動' : '時間停止中');
  const type = p.car ? '車の経路' : '徒歩経路';
  let label = quarterAt(blockId(start)).name + '　' + (p.car ? '運転中' : '徒歩');
  if (target) {
    const path = guidance(start, target);
    const site =
      nearest(
        facilities.map(b => ({ ...b.door, name: b.name })),
        55,
        target
      ) ||
      nearest(
        landmarks.filter(o => life.street.discoveries.includes('seen-' + o.i)),
        55,
        target
      );
    const metres = Math.round(path.reduce((sum, q, i) => sum + dist(q, path[i - 1] || start), 0) / 3);
    const title = site?.name || quarterAt(blockId(target)).name;
    const approach = p.car && path.length && dist(path.at(-1), target) > 5 ? '　付近で降車' : '';
    label = title + '　' + type + (path.length ? ' 約' + metres + 'm' + approach : 'を表示できません');
  }
  $('routeLegend').textContent = label;
}

$('mapZoom').onclick = () => {
  mapCenter(navigationTarget() || position(), mapView.zoom === 1 ? 3 : 1);
  redrawMap();
};
$('mapLocate').onclick = () => {
  mapCenter(position(), 3);
  redrawMap();
};
$('mapClear').onclick = () => {
  waypoint = null;
  mapCenter(position(), mapView.zoom);
  redrawMap();
};
map.onpointerdown = e => {
  if (!e.isPrimary || e.button !== 0) return;
  map.setPointerCapture(e.pointerId);
  dragMap = { id: e.pointerId, x: e.clientX, y: e.clientY, left: mapView.x, top: mapView.y };
};
map.onpointermove = e => {
  if (!dragMap || dragMap.id !== e.pointerId) return;
  const dx = e.clientX - dragMap.x,
    dy = e.clientY - dragMap.y;
  if (!dragMap.moved && Math.hypot(dx, dy) < 6) return;
  dragMap.moved = true;
  if (mapView.zoom === 1) return;
  const r = map.getBoundingClientRect(),
    w = WW / mapView.zoom,
    h = WH / mapView.zoom;
  mapView.x = clamp(dragMap.left - (dx / r.width) * w, 0, WW - w);
  mapView.y = clamp(dragMap.top - (dy / r.height) * h, 0, WH - h);
  redrawMap();
};
map.onpointerup = e => {
  if (mode !== 'map' || dragMap?.id !== e.pointerId || dragMap.moved) return;
  const r = map.getBoundingClientRect();
  waypoint = {
    x: clamp(mapView.x + (((e.clientX - r.left) / r.width) * WW) / mapView.zoom, 20, WW - 20),
    y: clamp(mapView.y + (((e.clientY - r.top) / r.height) * WH) / mapView.zoom, 20, WH - 20)
  };
  const building = buildings.find(
    b => waypoint.x >= b.x && waypoint.x <= b.x + b.w && waypoint.y >= b.y && waypoint.y <= b.y + b.h
  );
  if (building) waypoint = { ...building.door };
  redrawMap();
};
map.onlostpointercapture = e => {
  if (dragMap?.id === e.pointerId) dragMap = null;
};
