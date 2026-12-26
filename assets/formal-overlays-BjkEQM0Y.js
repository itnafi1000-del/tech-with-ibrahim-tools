const y=[{id:"none",label:"No Outfit Overlay",jacketColor:"transparent",lapelColor:"transparent",shirtColor:"transparent",tieColor:null},{id:"navy-suit-red-tie",label:"Navy Suit + Crimson Tie",jacketColor:"#172554",lapelColor:"#1e3a8a",shirtColor:"#f8fafc",tieColor:"#b91c1c",tieStripe:"#fecaca"},{id:"charcoal-suit-blue-tie",label:"Charcoal Suit + Royal Tie",jacketColor:"#1f2937",lapelColor:"#374151",shirtColor:"#ffffff",tieColor:"#1d4ed8",tieStripe:"#bfdbfe"},{id:"black-blazer-white-shirt",label:"Black Blazer (Open Collar)",jacketColor:"#111827",lapelColor:"#1f2937",shirtColor:"#f8fafc",tieColor:null},{id:"white-collar-shirt",label:"Formal White Shirt + Navy Tie",jacketColor:"#f1f5f9",lapelColor:"#e2e8f0",shirtColor:"#ffffff",tieColor:"#1e3a8a",tieStripe:"#93c5fd"}];function p(o){if(o.id==="none")return"";const n=o.id==="white-collar-shirt";return`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120">
    <!-- Shoulders & torso -->
    <path d="M 4 120 L 14 54 Q 20 34 52 24 L 74 16 L 100 52 L 126 16 L 148 24 Q 180 34 186 54 L 196 120 Z" fill="${o.jacketColor}"/>
    <!-- Inner shirt V -->
    <polygon points="73,16 100,98 127,16 112,8 100,14 88,8" fill="${o.shirtColor}"/>
    <!-- Left & Right Collar -->
    <polygon points="74,16 100,32 82,42" fill="#e2e8f0"/>
    <polygon points="126,16 100,32 118,42" fill="#e2e8f0"/>
    ${o.tieColor?`
    <!-- Tie knot & blade -->
    <polygon points="94,24 106,24 104,35 96,35" fill="${o.tieColor}"/>
    <polygon points="96,35 104,35 108,88 100,98 92,88" fill="${o.tieColor}"/>
    ${o.tieStripe?`<line x1="95" y1="54" x2="105" y2="48" stroke="${o.tieStripe}" stroke-width="2" opacity="0.7"/>`:""}
    ${o.tieStripe?`<line x1="94" y1="70" x2="106" y2="64" stroke="${o.tieStripe}" stroke-width="2" opacity="0.7"/>`:""}
    `:`
    <!-- Open collar line -->
    <line x1="100" y1="28" x2="100" y2="48" stroke="#cbd5e1" stroke-width="1.5"/>
    `}
    ${n?`
    <line x1="100" y1="36" x2="100" y2="120" stroke="#cbd5e1" stroke-width="1.2"/>
    `:`
    <!-- Jacket lapels -->
    <polygon points="74,16 58,42 74,48 64,62 100,104 88,68" fill="${o.lapelColor}"/>
    <polygon points="126,16 142,42 126,48 136,62 100,104 112,68" fill="${o.lapelColor}"/>
    <line x1="74" y1="16" x2="100" y2="104" stroke="#0f172a" stroke-opacity="0.25" stroke-width="1.5"/>
    <line x1="126" y1="16" x2="100" y2="104" stroke="#0f172a" stroke-opacity="0.25" stroke-width="1.5"/>
    `}
  </svg>`}function d(o,n,t,f,a,s){const i=y.find(r=>r.id===n);if(!i||i.id==="none")return;const T=i.id==="white-collar-shirt",h=t-a/2,C=f,l=r=>h+r/200*a,e=r=>C+r/120*s;o.save(),o.beginPath(),o.moveTo(l(4),e(120)),o.lineTo(l(14),e(54)),o.quadraticCurveTo(l(20),e(34),l(52),e(24)),o.lineTo(l(74),e(16)),o.lineTo(l(100),e(52)),o.lineTo(l(126),e(16)),o.lineTo(l(148),e(24)),o.quadraticCurveTo(l(180),e(34),l(186),e(54)),o.lineTo(l(196),e(120)),o.closePath(),o.fillStyle=i.jacketColor,o.fill(),o.beginPath(),o.moveTo(l(73),e(16)),o.lineTo(l(100),e(98)),o.lineTo(l(127),e(16)),o.lineTo(l(112),e(8)),o.lineTo(l(100),e(14)),o.lineTo(l(88),e(8)),o.closePath(),o.fillStyle=i.shirtColor,o.fill(),o.fillStyle="#e2e8f0",o.beginPath(),o.moveTo(l(74),e(16)),o.lineTo(l(100),e(32)),o.lineTo(l(82),e(42)),o.closePath(),o.fill(),o.beginPath(),o.moveTo(l(126),e(16)),o.lineTo(l(100),e(32)),o.lineTo(l(118),e(42)),o.closePath(),o.fill(),i.tieColor&&(o.fillStyle=i.tieColor,o.beginPath(),o.moveTo(l(94),e(24)),o.lineTo(l(106),e(24)),o.lineTo(l(104),e(35)),o.lineTo(l(96),e(35)),o.closePath(),o.fill(),o.beginPath(),o.moveTo(l(96),e(35)),o.lineTo(l(104),e(35)),o.lineTo(l(108),e(88)),o.lineTo(l(100),e(98)),o.lineTo(l(92),e(88)),o.closePath(),o.fill(),i.tieStripe&&(o.strokeStyle=i.tieStripe,o.lineWidth=Math.max(1,a*.01),o.globalAlpha=.7,o.beginPath(),o.moveTo(l(95),e(54)),o.lineTo(l(105),e(48)),o.moveTo(l(94),e(70)),o.lineTo(l(106),e(64)),o.stroke(),o.globalAlpha=1)),T||(o.fillStyle=i.lapelColor,o.beginPath(),o.moveTo(l(74),e(16)),o.lineTo(l(58),e(42)),o.lineTo(l(74),e(48)),o.lineTo(l(64),e(62)),o.lineTo(l(100),e(104)),o.lineTo(l(88),e(68)),o.closePath(),o.fill(),o.beginPath(),o.moveTo(l(126),e(16)),o.lineTo(l(142),e(42)),o.lineTo(l(126),e(48)),o.lineTo(l(136),e(62)),o.lineTo(l(100),e(104)),o.lineTo(l(112),e(68)),o.closePath(),o.fill()),o.restore()}export{y as F,p as b,d};
