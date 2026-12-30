// Every product is drawn in a 200 x 200 box and stands on the line y = 180.
// Light comes from the top left. The desk on the front page uses the same drawings.
// The two darkest colours are lighter at night, so the shapes stay visible on a dark wall.
const INK = 'var(--art-ink)';
const INK_LIGHT = 'var(--art-ink-light)';
const LILAC = '#b8a6ff';
const LILAC_DARK = '#9682ea';
const ORANGE = '#ff6a3d';
const ORANGE_DARK = '#e04f24';
const YELLOW = '#ffd166';
const YELLOW_DARK = '#eab33c';
const MINT = '#7fd1b4';
const MINT_DARK = '#56ae8f';
const PAPER = '#fff8f0';
const PAPER_DARK = '#e6dbe6';

const rows = (count, draw) => Array.from({ length: count }, (_, index) => draw(index));

const DRAWINGS = {
  keyboard: (
    <>
      <path d="M22 118 178 118 194 166 Q196 176 186 176 L14 176 Q4 176 6 166Z" fill={INK} />
      <path d="M26 114 174 114 188 160 12 160Z" fill={INK_LIGHT} />
      {rows(4, (row) => {
        const y = 119 + row * 10.2;
        const inset = 9 - row * 2.6;
        const keys = row === 3 ? [2, 6, 2, 1, 1] : [1, 1, 1, 1, 1, 1, 1, 1, 1, 1.6];
        const units = keys.reduce((sum, key) => sum + key, 0);
        const left = 22 + inset;
        const unit = (156 - inset * 2 + 0) / units;
        let x = left;
        return keys.map((key, index) => {
          const start = x;
          x += key * unit;
          const color = row === 0 && index === 0 ? ORANGE : row === 3 && index === 1 ? LILAC : PAPER;
          return <rect key={`${row}-${index}`} x={start + 1} y={y} width={key * unit - 2} height="8" rx="2" fill={color} />;
        });
      })}
    </>
  ),
  mouse: (
    <>
      <ellipse cx="100" cy="176" rx="50" ry="7" fill={INK} opacity=".25" />
      <path d="M52 174 Q48 112 100 106 Q152 112 148 174 Q148 180 140 180 L60 180 Q52 180 52 174Z" fill={PAPER} />
      <path d="M100 106 Q152 112 148 174 Q148 180 140 180 L118 180 Q132 140 100 106Z" fill={PAPER_DARK} />
      <path d="M100 106 V142" stroke={INK} strokeWidth="2.5" />
      <rect x="94" y="116" width="12" height="20" rx="6" fill={ORANGE} />
      <path d="M53 150 Q100 134 147 150" stroke={INK} strokeWidth="2" fill="none" opacity=".35" />
    </>
  ),
  monitor: (
    <>
      <path d="M62 180 Q62 170 74 170 H126 Q138 170 138 180Z" fill={INK_LIGHT} />
      <path d="M90 132 H110 L114 172 H86Z" fill={INK} />
      <rect x="8" y="24" width="184" height="114" rx="9" fill={INK} />
      <rect x="14" y="30" width="172" height="98" rx="4" fill="#5b3df0" />
      <path d="M14 104 Q56 74 96 100 T186 84 V124 Q186 128 182 128 H18 Q14 128 14 124Z" fill={ORANGE} />
      <path d="M14 118 Q66 92 112 114 T186 106 V124 Q186 128 182 128 H18 Q14 128 14 124Z" fill={YELLOW} />
      <circle cx="140" cy="58" r="15" fill={YELLOW} />
      <path d="M14 34 Q14 30 18 30 H76 L36 104 Q24 100 14 104Z" fill="#fff" opacity=".12" />
    </>
  ),
  webcam: (
    <>
      <path d="M66 180 Q66 164 82 164 H118 Q134 164 134 180Z" fill={INK} />
      <rect x="92" y="126" width="16" height="42" fill={INK_LIGHT} />
      <rect x="30" y="62" width="140" height="72" rx="36" fill={INK} />
      <path d="M66 62 H134 Q170 64 170 98 Q160 74 128 72 H66 Q40 74 30 98 Q32 64 66 62Z" fill={INK_LIGHT} />
      <circle cx="100" cy="98" r="29" fill={PAPER} />
      <circle cx="100" cy="98" r="22" fill={INK} />
      <circle cx="100" cy="98" r="13" fill="#5b3df0" />
      <circle cx="94" cy="91" r="5" fill="#fff" opacity=".85" />
      <circle cx="148" cy="98" r="4.5" fill={ORANGE} />
    </>
  ),
  headphones: (
    <>
      <path d="M34 122 V96 Q34 30 100 30 Q166 30 166 96 V122" fill="none" stroke={INK} strokeWidth="15" strokeLinecap="round" />
      <path d="M46 78 Q56 42 100 40" fill="none" stroke={INK_LIGHT} strokeWidth="5" strokeLinecap="round" />
      <rect x="18" y="102" width="42" height="74" rx="20" fill={ORANGE} />
      <rect x="140" y="102" width="42" height="74" rx="20" fill={ORANGE_DARK} />
      <rect x="50" y="108" width="19" height="62" rx="9.5" fill={PAPER} />
      <rect x="131" y="108" width="19" height="62" rx="9.5" fill={PAPER_DARK} />
      <path d="M28 124 Q28 112 38 111" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".6" />
    </>
  ),
  speakers: (
    <>
      {[[16, YELLOW, YELLOW_DARK], [108, YELLOW, YELLOW_DARK]].map(([x, light, shade]) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <rect x="0" y="50" width="76" height="126" rx="10" fill={light} />
          <path d="M62 50 H66 Q76 50 76 60 V166 Q76 176 66 176 H58 Q66 110 62 50Z" fill={shade} />
          <rect x="10" y="174" width="12" height="6" fill={INK} /><rect x="54" y="174" width="12" height="6" fill={INK} />
          <circle cx="36" cy="82" r="13" fill={INK} /><circle cx="36" cy="82" r="5" fill={LILAC} />
          <circle cx="36" cy="132" r="26" fill={INK} /><circle cx="36" cy="132" r="17" fill={INK_LIGHT} /><circle cx="36" cy="132" r="7" fill={LILAC} />
        </g>
      ))}
    </>
  ),
  chair: (
    <>
      <path d="M100 126 V158 M100 156 L58 172 M100 156 L142 172 M100 156 V174" stroke={INK} strokeWidth="7" strokeLinecap="round" />
      {[56, 100, 144].map((x) => <circle key={x} cx={x} cy="174" r="6.5" fill={INK_LIGHT} />)}
      <path d="M60 20 Q100 8 140 20 Q148 60 138 104 Q100 112 62 104 Q52 60 60 20Z" fill={MINT} />
      <path d="M122 15 Q132 17 140 20 Q148 60 138 104 Q128 107 118 108 Q132 60 122 15Z" fill={MINT_DARK} />
      <path d="M66 42 Q100 34 134 42 M65 62 Q100 55 135 62 M66 82 Q100 76 134 82" stroke={INK} strokeWidth="2" opacity=".28" fill="none" />
      <path d="M36 74 H52 M44 74 V112 M148 74 H164 M156 74 V112" stroke={INK} strokeWidth="7" strokeLinecap="round" />
      <path d="M42 110 H158 Q168 110 164 122 Q160 134 148 134 H52 Q40 134 36 122 Q32 110 42 110Z" fill={INK} />
      <path d="M44 110 H156 Q164 110 163 117 H37 Q36 110 44 110Z" fill={INK_LIGHT} />
    </>
  ),
  desk: (
    <>
      <path d="M38 98 H50 V172 H38Z M150 98 H162 V172 H150Z" fill={INK} />
      <path d="M41 98 H47 V140 H41Z M153 98 H159 V140 H153Z" fill={LILAC} />
      <path d="M24 172 H64 V180 H24Z M136 172 H176 V180 H136Z" fill={INK_LIGHT} />
      <path d="M22 72 H178 L194 92 H6Z" fill={ORANGE} />
      <path d="M6 92 H194 V101 Q194 104 191 104 H9 Q6 104 6 101Z" fill={ORANGE_DARK} />
      <rect x="112" y="104" width="30" height="8" rx="3" fill={INK} /><circle cx="120" cy="108" r="2" fill={YELLOW} /><circle cx="128" cy="108" r="2" fill={MINT} />
      <path d="M100 18 L88 34 H96 V54 H88 L100 68 112 54 H104 V34 H112Z" fill={LILAC} />
    </>
  ),
  lamp: (
    <>
      <path className="lamp-light" d="M112 62 L20 180 H212 L164 82Z" />
      <ellipse cx="66" cy="176" rx="34" ry="7" fill={INK} /><ellipse cx="66" cy="172" rx="34" ry="7" fill={INK_LIGHT} />
      <path d="M66 170 L44 96 L106 46" fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="44" cy="96" r="8" fill={ORANGE} />
      <path className="lamp-bulb" d="M118 66 Q124 92 150 86 Q160 82 158 72Z" fill={YELLOW} />
      <path d="M100 34 Q112 24 126 30 L170 78 Q140 62 108 78 L94 50 Q92 40 100 34Z" fill={ORANGE} />
      <path d="M126 30 L170 78 Q158 71 146 69 L112 30 Q120 27 126 30Z" fill={ORANGE_DARK} />
    </>
  ),
  'laptop-stand': (
    <>
      <path d="M40 180 L92 118 H108 L160 180 H142 L100 132 58 180Z" fill={LILAC_DARK} />
      <path d="M28 116 H172 L180 126 H20Z" fill={LILAC} />
      <path d="M14 104 H186 Q186 116 176 116 H24 Q14 116 14 104Z" fill={PAPER_DARK} />
      <rect x="34" y="22" width="132" height="84" rx="7" fill={INK} />
      <rect x="40" y="28" width="120" height="72" rx="3" fill={MINT} />
      <path d="M52 42 H96 M52 54 H122 M52 66 H84" stroke={INK} strokeWidth="5" strokeLinecap="round" opacity=".7" />
      <rect x="112" y="68" width="36" height="22" rx="4" fill={ORANGE} />
      <rect x="84" y="104" width="32" height="4" rx="2" fill={INK} opacity=".3" />
    </>
  ),
  plant: (
    <>
      <path d="M96 130 Q60 96 66 34 Q96 74 100 130Z" fill={MINT_DARK} />
      <path d="M102 130 Q92 66 112 12 Q132 70 112 130Z" fill={MINT} />
      <path d="M108 130 Q110 84 148 44 Q148 100 116 130Z" fill={MINT_DARK} />
      <path d="M98 130 Q78 104 42 88 Q54 126 94 134Z" fill={MINT} />
      <path d="M111 122 Q108 70 112 26" stroke={PAPER} strokeWidth="2.5" fill="none" opacity=".6" />
      <path d="M62 126 H146 L136 174 Q135 180 128 180 H80 Q73 180 72 174Z" fill={ORANGE} />
      <path d="M122 126 H146 L136 174 Q135 180 128 180 H112 Q122 154 122 126Z" fill={ORANGE_DARK} />
      <rect x="56" y="120" width="96" height="14" rx="5" fill={ORANGE} /><path d="M124 120 H147 Q152 120 152 127 T147 134 H124Z" fill={ORANGE_DARK} />
    </>
  ),
  mug: (
    <>
      <path className="steam" d="M80 74 Q70 62 80 50 T80 28 M106 74 Q96 62 106 50 T106 28" stroke={LILAC_DARK} strokeWidth="5" fill="none" strokeLinecap="round" opacity=".7" />
      <path d="M136 104 H150 Q170 104 170 126 T146 150 H132" fill="none" stroke={LILAC_DARK} strokeWidth="12" />
      <path d="M46 88 H140 V158 Q140 180 118 180 H68 Q46 180 46 158Z" fill={LILAC} />
      <path d="M120 88 H140 V158 Q140 180 118 180 H102 Q124 172 120 88Z" fill={LILAC_DARK} />
      <ellipse cx="93" cy="88" rx="47" ry="9" fill={PAPER} /><ellipse cx="93" cy="89" rx="39" ry="6" fill="#6b3b2a" />
      <circle cx="78" cy="132" r="14" fill={YELLOW} />
    </>
  ),
};

// Products that an admin adds later have no drawing of their own.
const box = (
  <>
    <path d="M30 78 100 52 170 78 100 104Z" fill={YELLOW} />
    <path d="M30 78 100 104 V180 L30 152Z" fill={ORANGE} />
    <path d="M170 78 100 104 V180 L170 152Z" fill={ORANGE_DARK} />
    <path d="M62 66 132 92 V112 L118 107 V87 L48 72Z" fill={PAPER} opacity=".9" />
  </>
);

export const artShapes = (id) => DRAWINGS[id] ?? box;

export default function ProductArt({ id, ...rest }) {
  return <svg className="art" viewBox="0 0 200 200" aria-hidden="true" {...rest}>{artShapes(id)}</svg>;
}
