// Generates ../assets/xcp-ng-animation.svg — run: node tools/xcp-ng-animation.gen.js
// Layout follows the "General design" diagram of docs.xcp-ng.org, animated with
// the real XCP-ng data paths (split drivers, VDI chain, snapshot/backup/coalesce).
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "../assets");

const C = {
  box: 'fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.28)"',
  inner: 'fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.28)"',
  text: "#c6d2e1",
  muted: "#7a8699",
  xen: "#ef7f18",
  vm: "#56c288",
  write: "#f0716a",
  net: "#5ac8c8",
  api: "#6aabf0",
  backup: "#e0a94a",
};
const rgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};
const fmt = (n) => +n.toFixed(4);

// ---- motion helper: legs are [{pts, t0, t1}] chained end to end, pauses in between
function motion({ legs, dur, label, color, w = 44, h = 16, fs = 9 }) {
  const pts = [legs[0].pts[0]];
  const bounds = [0];
  let total = 0;
  const seg = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (const leg of legs) {
    for (let i = 1; i < leg.pts.length; i++) {
      total += seg(leg.pts[i - 1], leg.pts[i]);
      pts.push(leg.pts[i]);
    }
    bounds.push(total);
  }
  const keyTimes = [0];
  const keyPoints = [0];
  legs.forEach((leg, i) => {
    keyTimes.push(leg.t0 / dur, leg.t1 / dur);
    keyPoints.push(bounds[i] / total, bounds[i + 1] / total);
  });
  keyTimes.push(1);
  keyPoints.push(1);
  const start = legs[0].t0;
  const stop = legs[legs.length - 1].t1;
  const fade = 0.25;
  const op = [
    [0, 0],
    [Math.max(start - fade, 0.001), 0],
    [start, 1],
    [stop, 1],
    [Math.min(stop + fade, dur - 0.001), 0],
    [dur, 0],
  ];
  const d = "M" + pts.map((p) => p.join(",")).join(" L");
  return `  <g class="schema-packet" opacity="0">
    <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="4" fill="${rgba(color, 0.2)}" stroke="${color}"/>
    <text x="0" y="${fs / 3}" font-size="${fs}" fill="${color}" text-anchor="middle">${label}</text>
    <animateMotion dur="${dur}s" repeatCount="indefinite" calcMode="linear" path="${d}" keyPoints="${keyPoints.map(fmt).join(";")}" keyTimes="${keyTimes.map(fmt).join(";")}"/>
    <animate attributeName="opacity" dur="${dur}s" repeatCount="indefinite" values="${op.map((o) => o[1]).join(";")}" keyTimes="${op.map((o) => fmt(o[0] / dur)).join(";")}"/>
  </g>`;
}

// the storage story (writes, snapshot, backup, coalesce) loops on one shared timeline
const STORY = 24;
const END = STORY - 0.001;
const frames = (list) =>
  `values="${list.map((f) => f[1]).join(";")}" keyTimes="${list.map((f) => fmt(f[0] / STORY)).join(";")}"`;
const anim = (attr, list) =>
  `<animate attributeName="${attr}" dur="${STORY}s" repeatCount="indefinite" ${frames(list)}/>`;
const shift = (list) =>
  `<animateTransform attributeName="transform" type="translate" dur="${STORY}s" repeatCount="indefinite" ${frames(list)}/>`;

// ---- geometry
const VM1 = 408, VM2 = 582; // guest VM centers
const NIC = 75, DISK = 127; // hardware chips driven by dom0 device drivers
const GAP = 160; // gap between device drivers and QEMU: the path up to the backends
const BACK_Y = 159, XAPI_Y = 117, BUS_Y = 400, LEAF_Y = 424;
const SLOT = [330, 422, 514, 606]; // VDI chain slots
const STEP = SLOT[1] - SLOT[0];

// storage story timings (s)
const T = {
  snapApi: [11.5, 12.5], snapPause: 13.2, snapEnd: 15,
  pop: 15, backup: [16.2, 19.4], backupPause: 19.9, backupEnd: 20.8,
  fade: [21.6, 22.1], shift: [22.2, 23.6],
};
const writePath = (slot) => [
  [VM1, 195], [VM1, 280], [GAP, 280], [GAP, BACK_Y], [DISK, BACK_Y], [DISK, BUS_Y], [slot, BUS_Y], [slot, LEAF_Y],
];

const LOOK = {
  base: { stroke: "rgba(255,255,255,0.28)", fill: "rgba(255,255,255,0.06)", color: C.muted, label: "base" },
  snap: { stroke: "rgba(255,255,255,0.28)", fill: "rgba(255,255,255,0.06)", color: C.muted, label: "snapshot" },
  active: { stroke: C.write, fill: rgba(C.write, 0.14), color: C.write, label: "active leaf" },
};
const leaf = (x, kind) => {
  const l = LOOK[kind];
  return `<rect x="${x - 40}" y="${LEAF_Y - 14}" width="80" height="28" rx="5" fill="${l.fill}" stroke="${l.stroke}"/>
      <text x="${x}" y="${LEAF_Y + 4}" font-size="10.5" fill="${l.color}" text-anchor="middle">${l.label}</text>`;
};
// each child VDI points back to its parent
const link = (x) =>
  `<line x1="${x - 52}" y1="${LEAF_Y}" x2="${x - 40}" y2="${LEAF_Y}" stroke="${C.muted}" stroke-width="1.4"/>`;

const parts = [];

// ---- static layers
parts.push(`
  <!-- dark backdrop so the page's bitfield doesn't show through and hurt readability -->
  <rect x="0" y="0" width="680" height="470" rx="14" fill="rgba(26,27,56,0.88)" stroke="rgba(255,255,255,0.1)"/>

  <!-- management plane -->
  <rect x="20" y="10" width="280" height="36" rx="8" fill="${rgba(C.api, 0.12)}" stroke="${C.api}"/>
  <text x="160" y="33" font-size="12.5" fill="${C.api}" text-anchor="middle">Xen Orchestra · xe CLI · API</text>
  <text x="660" y="33" font-size="11" fill="${C.muted}" text-anchor="end">XCP-ng · what runs where</text>
  <line class="schema-flow" x1="${GAP}" y1="46" x2="${GAP}" y2="100" stroke="${C.api}" stroke-width="1.6" stroke-dasharray="5 4"/>

  <!-- domains -->
  <g ${C.box}>
    <rect x="20" y="62" width="280" height="182" rx="8"/>
    <rect x="330" y="62" width="156" height="182" rx="8"/>
    <rect x="504" y="62" width="156" height="182" rx="8"/>
  </g>
  <text x="36" y="88" font-size="14.5" fill="${C.text}">dom0</text>
  <text x="284" y="88" font-size="11" fill="${C.muted}" text-anchor="end">control domain</text>
  <rect x="36" y="100" width="248" height="34" rx="5" fill="${rgba(C.xen, 0.14)}" stroke="${C.xen}" stroke-opacity="0.85"/>
  <text x="160" y="122" font-size="13" fill="${C.xen}" text-anchor="middle">XAPI toolstack</text>
  <g ${C.inner}>
    <rect x="36" y="144" width="248" height="30" rx="5"/>
    <rect x="36" y="184" width="118" height="46" rx="5"/>
    <rect x="166" y="184" width="118" height="46" rx="5"/>
  </g>
  <text x="160" y="163" font-size="11" fill="${C.muted}" text-anchor="middle">I/O backends · tapdisk · netback</text>
  <text x="95" y="211" font-size="11.5" fill="${C.muted}" text-anchor="middle">device drivers</text>
  <text x="225" y="206" font-size="11.5" fill="${C.muted}" text-anchor="middle">QEMU</text>
  <text x="225" y="220" font-size="9" fill="${C.muted}" text-anchor="middle">device emulation</text>
`);
for (const [c, os] of [[VM1, "Linux"], [VM2, "Windows"]]) {
  parts.push(`  <text x="${c}" y="88" font-size="14.5" fill="${C.text}" text-anchor="middle">guest VM <tspan font-size="11" fill="${C.muted}">· ${os}</tspan></text>
  <rect x="${c - 62}" y="100" width="124" height="50" rx="5" fill="${rgba(C.vm, 0.14)}" stroke="${C.vm}" stroke-opacity="0.8"/>
  <text x="${c}" y="130" font-size="12" fill="${C.vm}" text-anchor="middle">your apps</text>
  <rect x="${c - 62}" y="160" width="124" height="70" rx="5" ${C.inner}/>
  <text x="${c}" y="186" font-size="12" fill="${C.muted}" text-anchor="middle">guest OS</text>
  <text x="${c}" y="203" font-size="10" fill="${C.muted}" text-anchor="middle">+ XCP-ng VM tools</text>
  <text x="${c}" y="219" font-size="9" fill="${C.muted}" text-anchor="middle">PV drivers</text>`);
}
parts.push(`
  <!-- split-driver channels down to Xen and the hardware -->
  <g class="schema-flow" stroke="${C.muted}" stroke-width="1.4" stroke-dasharray="5 4" fill="none">
    <line x1="${VM1}" y1="244" x2="${VM1}" y2="266"/>
    <line x1="${VM2}" y1="244" x2="${VM2}" y2="266"/>
    <line x1="${GAP}" y1="244" x2="${GAP}" y2="266"/>
    <line x1="${NIC}" y1="244" x2="${NIC}" y2="266"/>
    <line x1="${DISK}" y1="244" x2="${DISK}" y2="266"/>
    <line x1="${NIC}" y1="310" x2="${NIC}" y2="324"/>
    <line x1="${DISK}" y1="310" x2="${DISK}" y2="324"/>
    <line x1="${NIC}" y1="368" x2="${NIC}" y2="392"/>
    <polyline points="${DISK},368 ${DISK},${BUS_Y} 140,${BUS_Y}"/>
  </g>

  <rect x="20" y="266" width="640" height="44" rx="8" fill="${rgba(C.xen, 0.14)}" stroke="${C.xen}" stroke-opacity="0.85"/>
  <text x="36" y="293" font-size="15" fill="${C.xen}">Xen hypervisor</text>
  <text x="644" y="293" font-size="11" fill="${C.muted}" text-anchor="end">type-1 · shared rings · event channels</text>

  <rect x="20" y="324" width="640" height="44" rx="8" ${C.box}/>
  <g ${C.inner}>
    <rect x="${NIC - 22}" y="335" width="44" height="22" rx="4"/>
    <rect x="${DISK - 22}" y="335" width="44" height="22" rx="4"/>
    <rect x="370" y="335" width="44" height="22" rx="4"/>
    <rect x="422" y="335" width="44" height="22" rx="4"/>
    <rect x="474" y="335" width="44" height="22" rx="4"/>
  </g>
  <g font-size="11" fill="${C.muted}" text-anchor="middle">
    <text x="${NIC}" y="349">NICs</text>
    <text x="${DISK}" y="349">disks</text>
    <text x="392" y="349">CPU</text>
    <text x="444" y="349">RAM</text>
    <text x="496" y="349">GPU</text>
  </g>
  <text x="644" y="351" font-size="15" fill="${C.text}" text-anchor="end">Hardware</text>

  <!-- outside world -->
  <rect x="20" y="392" width="100" height="64" rx="8" ${C.box}/>
  <text x="70" y="420" font-size="13" fill="${C.text}" text-anchor="middle">LAN</text>
  <text x="70" y="437" font-size="10" fill="${C.muted}" text-anchor="middle">network</text>
  <rect x="140" y="392" width="520" height="64" rx="8" ${C.box}/>
  <text x="156" y="425" font-size="12" fill="${C.text}">Storage repository</text>
  <text x="156" y="441" font-size="10" fill="${C.muted}">VDI chain · VHD / QCOW2</text>
`);

// ---- VDI chain: base <- snapshot <- active leaf.
// A snapshot adds a new active leaf, the previous leaf is exported as a delta backup,
// then the older snapshot is coalesced and the chain slides back to its starting shape.
const slide = shift([[0, "0 0"], [T.shift[0], "0 0"], [T.shift[1], `${-STEP} 0`], [END, `${-STEP} 0`], [STORY, "0 0"]]);
const appear = anim("opacity", [[0, 0], [T.pop, 0], [T.pop + 0.5, 1], [END, 1], [STORY, 0]]);
const vanish = anim("opacity", [[0, 1], [T.pop, 1], [T.pop + 0.5, 0], [END, 0], [STORY, 1]]);
parts.push(`  <g>${leaf(SLOT[0], "base")}</g>
  <g>
    ${anim("opacity", [[0, 1], [T.fade[0], 1], [T.fade[1], 0], [END, 0], [STORY, 1]])}
    ${link(SLOT[1])}
    ${leaf(SLOT[1], "snap")}
  </g>
  <g>
    ${slide}
    ${link(SLOT[2])}
    <g>${vanish}
      ${leaf(SLOT[2], "active")}</g>
    <g opacity="0">${appear}
      ${leaf(SLOT[2], "snap")}</g>
  </g>
  <g opacity="0">
    ${appear}
    <g>${slide}
      ${link(SLOT[3])}
      ${leaf(SLOT[3], "active")}</g>
  </g>
  <text x="${SLOT[1]}" y="${LEAF_Y - 19}" font-size="9" fill="${C.backup}" text-anchor="middle" opacity="0">coalesce
    ${anim("opacity", [[0, 0], [T.fade[0], 0], [T.fade[0] + 0.3, 1], [T.shift[1], 1], [T.shift[1] + 0.3, 0], [STORY, 0]])}
  </text>`);

// ---- packets
const writes = [
  [0.5, 3.5, SLOT[2]], [4.5, 7.5, SLOT[2]], [8.5, 11.4, SLOT[2]],
  [15.8, 18.6, SLOT[3]], [18.8, 21.6, SLOT[3]],
];
for (const [t0, t1, slot] of writes) {
  parts.push(motion({ legs: [{ pts: writePath(slot), t0, t1 }], dur: STORY, label: "write", color: C.write, w: 40 }));
}
parts.push(motion({
  dur: STORY, label: "snapshot", color: C.api, w: 52,
  legs: [
    { pts: [[GAP, 28], [GAP, XAPI_Y]], t0: T.snapApi[0], t1: T.snapApi[1] },
    { pts: [[GAP, XAPI_Y], [GAP, BACK_Y], [DISK, BACK_Y], [DISK, BUS_Y], [SLOT[3], BUS_Y], [SLOT[3], LEAF_Y]], t0: T.snapPause, t1: T.snapEnd },
  ],
}));
parts.push(motion({
  dur: STORY, label: "delta backup", color: C.backup, w: 64,
  legs: [
    { pts: [[SLOT[2], LEAF_Y], [SLOT[2], BUS_Y], [DISK, BUS_Y], [DISK, BACK_Y], [GAP, BACK_Y], [GAP, XAPI_Y]], t0: T.backup[0], t1: T.backup[1] },
    { pts: [[GAP, XAPI_Y], [GAP, 28]], t0: T.backupPause, t1: T.backupEnd },
  ],
}));
// network: the Windows VM transmits to the LAN, then a reply comes back up to its apps
const txPath = [[VM2, 195], [VM2, 298], [GAP, 298], [GAP, BACK_Y], [NIC, BACK_Y], [NIC, 424]];
const rxPath = [...txPath].reverse().slice(0, -1).concat([[VM2, 125]]);
parts.push(motion({ legs: [{ pts: txPath, t0: 0.3, t1: 3.8 }], dur: 8, label: "tx", color: C.net, w: 30, h: 14 }));
parts.push(motion({ legs: [{ pts: rxPath, t0: 4.3, t1: 7.8 }], dur: 8, label: "rx", color: C.net, w: 30, h: 14 }));

// ---- assemble, reusing the embedded Poppins subset from the XO animation
const xo = fs.readFileSync(path.join(ROOT, "vates-vms-animation.svg"), "utf8");
const fontFace = xo.match(/@font-face \{[\s\S]*?\}/)[0];
const aria =
  "XCP-ng architecture: the Xen hypervisor runs on the hardware; the dom0 control domain runs the XAPI toolstack, the I/O backends and the device drivers; guest VMs send disk writes and network packets through their PV drivers and Xen shared rings to the dom0 backends, which reach the disks and NICs. Xen Orchestra calls XAPI to snapshot a VM: a new active leaf is added to the VDI chain, the previous one is exported as a delta backup, then the older snapshot is coalesced.";
const svg = `<svg viewBox="0 0 680 470" role="img" aria-label="${aria}" xmlns="http://www.w3.org/2000/svg">
  <style>
    ${fontFace}
    text { font-family: "Poppins", sans-serif; }
    .schema-flow { animation: schema-dash 1.4s linear infinite; }
    @keyframes schema-dash { 0% { stroke-dashoffset: 0; } to { stroke-dashoffset: -9px; } }
    @media (prefers-reduced-motion: reduce) {
      .schema-flow { animation: none; }
      .schema-packet { display: none; }
    }
  </style>
${parts.join("\n")}
</svg>
`;
fs.writeFileSync(path.join(ROOT, "xcp-ng-animation.svg"), svg);
console.log("ok", svg.length);
