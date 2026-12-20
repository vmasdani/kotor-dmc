// Controller diagram (SVG): a generic gamepad drawing with every button labelled for the current
// layout (input.js PAD_LAYOUTS A / B). Shown in the Controls panel (H / Options > Controls) and in the Options
// menu while the "Controller layout" row is selected. Buttons that differ between the layouts
// are drawn in orange.

// labels: { lt, chargeName }; layout 'A' | 'B'
export function padDiagram(layout = 'A', chargeName = 'Force Charge') {
  const B = layout === 'B';
  const gun = 'Blaster (hold = charge shot)', fire = 'Gadget switch (Nero: Overture / Punch Line / Gerbera)';
  // [label, side, label y, target x, target y, swapped]
  const L = [
    [chargeName + ' (Nero only)', 'l', 34, 214, 58],
    [B ? gun : fire, 'l', 66, 214, 80, true],
    ['Options (pause)', 'l', 100, 296, 126],
    ['Move', 'l', 134, 232, 136],
    ['Style: ◀ Nero  ▶ Dante  ▲ Yamato  ▼ Force Edge', 'l', 222, 278, 188],
    ['Buster (Nero only)', 'r', 34, 426, 58],
    ['Lock-on (hold) + hand shield', 'r', 66, 426, 80],
    ['Melee', 'r', 100, 410, 113],
    ['Style move (B) · lock-on + B = Snatch (Soresu)', 'r', 128, 432, 135],
    [B ? fire : gun, 'r', 156, 388, 135, true],
    ['Jump', 'r', 184, 410, 157],
    ['Camera', 'r', 222, 362, 188],
    ['Photo mode', 'r', 250, 344, 126],
  ];
  const ORANGE = '#ffb347', TXT = '#e8ecf4', LINE = '#ffffff55';
  let s = `<svg viewBox="-120 0 870 272" width="100%" xmlns="http://www.w3.org/2000/svg" font-family="Segoe UI, sans-serif" font-size="12">`;
  // body: rounded centre + two grips
  s += `<g fill="#232838" stroke="#5a6380" stroke-width="2">
    <path d="M200 92 Q320 76 440 92 Q470 98 478 140 L492 214 Q498 250 466 252 Q440 254 424 222 L404 190 L236 190 L216 222 Q200 254 174 252 Q142 250 148 214 L162 140 Q170 98 200 92 Z"/></g>`;
  // shoulders / triggers
  const sh = (x, y, w, t, hl) => `<rect x="${x - w / 2}" y="${y - 8}" width="${w}" height="14" rx="6" fill="${hl ? '#4a3a20' : '#2c3246'}" stroke="${hl ? ORANGE : '#5a6380'}" stroke-width="1.5"/><text x="${x}" y="${y + 3}" fill="${hl ? ORANGE : TXT}" text-anchor="middle" font-size="10" font-weight="600">${t}</text>`;
  s += sh(214, 58, 46, 'LT') + sh(214, 80, 56, 'LB', true) + sh(426, 58, 46, 'RT') + sh(426, 80, 56, 'RB');
  // sticks
  const stick = (x, y, t) => `<circle cx="${x}" cy="${y}" r="17" fill="#1a1e2a" stroke="#6a7390" stroke-width="2"/><circle cx="${x}" cy="${y}" r="10" fill="#2c3246"/><text x="${x}" y="${y + 4}" fill="#9aa3c0" text-anchor="middle" font-size="10">${t}</text>`;
  s += stick(232, 136, 'L') + stick(362, 188, 'R');
  // d-pad
  s += `<g fill="#1a1e2a" stroke="#6a7390" stroke-width="1.5"><rect x="270" y="170" width="16" height="36" rx="3"/><rect x="260" y="180" width="36" height="16" rx="3"/></g>`;
  // back / start
  s += `<rect x="288" y="121" width="16" height="10" rx="5" fill="#2c3246" stroke="#6a7390"/><rect x="336" y="121" width="16" height="10" rx="5" fill="#2c3246" stroke="#6a7390"/>`;
  s += `<text x="296" y="116" fill="#9aa3c0" text-anchor="middle" font-size="9">Back</text><text x="344" y="116" fill="#9aa3c0" text-anchor="middle" font-size="9">Start</text>`;
  // face buttons (standard colours)
  const face = (x, y, t, c, hl) => `<circle cx="${x}" cy="${y}" r="10" fill="#1a1e2a" stroke="${hl ? ORANGE : c}" stroke-width="${hl ? 2.5 : 2}"/><text x="${x}" y="${y + 4}" fill="${c}" text-anchor="middle" font-weight="700">${t}</text>`;
  s += face(410, 113, 'Y', '#f2d14b') + face(388, 135, 'X', '#4a8cff', true) + face(432, 135, 'B', '#ff5a4a') + face(410, 157, 'A', '#5ad46a');
  // callouts
  for (const [label, side, ly, tx, ty, hl] of L) {
    const lx = side === 'l' ? 150 : 490;
    s += `<polyline points="${lx + (side === 'l' ? 4 : -4)},${ly - 4} ${side === 'l' ? lx + 14 : lx - 14},${ly - 4} ${tx},${ty}" fill="none" stroke="${hl ? ORANGE + 'aa' : LINE}" stroke-width="1"/>`;
    s += `<text x="${lx}" y="${ly}" fill="${hl ? ORANGE : TXT}" text-anchor="${side === 'l' ? 'end' : 'start'}">${label}</text>`;
  }
  s += `<text x="320" y="266" fill="#9aa3c0" text-anchor="middle" font-size="11">Layout ${layout}${B ? ': blaster on LB' : ': blaster on X (DMC style)'} · orange = buttons that swap between layouts</text>`;
  return s + '</svg>';
}
