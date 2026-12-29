// Small illustrated signs for the counter and the field guide.
const icon = (w, h, body, stroke = '#133e4f') =>
  '<svg aria-hidden="true" viewBox="0 0 ' +
  w +
  ' ' +
  h +
  '" stroke="' +
  stroke +
  '" stroke-width="3.2">' +
  body +
  '</svg>'
export const sign = icon(
  58,
  52,
  `
<path d="M8 13h42v34H8z" fill="#9e5735"/><path d="M12 20h34v24H12z" fill="#ffdb83" stroke="none"/>
<path d="M19 45V28h18v17" fill="#9c5134"/><path d="M19 45V28h18v17" fill="#1f8992"/>
<path d="M4 14 10 4h38l6 10v4q-6 8-13 0-6 8-12 0-7 8-13 0-6 8-12 0z" fill="#fb6950"/>
<path d="M16 17 19 5h7l2 12q-6 7-12 0m25 0L38 5h-8v12q5 7 11 0" fill="#fff6d1" stroke="none"/>
<path d="M4 46h50v4H4z" fill="#ffb641"/><path d="m28 31 1.8 4 4 .9-4 2-1.8 4-1.7-4-4-2 4-.9z" fill="#fff9b6" stroke="none"/>`,
)
const round =
  `<path stroke-width="7" d="M8 36 29 16m63 20L71 16M39 33q11-10 22 0"/>
<path stroke="#ffbf3b" d="M8 36 29 16m63 20L71 16M39 33q11-10 22 0" stroke-width="3"/>` +
  [28, 72]
    .map(
      (x) => `<circle cx="${x}" cy="36" r="19" fill="#ffaf28"/>
<circle cx="${x}" cy="36" r="14" fill="#76dce7" stroke="#98542b" stroke-width="1.6"/>
<path d="M${x - 11} 38q-1-10 10-13" stroke="#fffbd7" stroke-width="3.6"/>
<path d="M${x + 1} 46  ${x + 9} 38" stroke="white" opacity=".5"/>`,
    )
    .join('')
export const pictures = {
  round: icon(100, 66, round),
  aviator: icon(
    100,
    66,
    `<rect x="3" y="21" width="94" height="22" rx="6" fill="#a25833"/>
  <path d="M10 18Q43 5 86 17q10 3 8 16l-4 13q-2 10-17 9L51 43 33 54Q13 60 9 41Q4 22 10 18Z" fill="#ffcf68"/>
  <path d="M19 24q9-6 23-2l-1 12-13 11q-8 3-11-9t2-12Zm62 0q-9-6-23-2l1 12 13 11q8 3 11-9t-2-12Z" fill="#168dca"/>
  <path d="m24 35 7-9m38 11 7-9m-3 11 5-6" stroke="#a4f7ff" stroke-width="4"/>
  <path d="M50 23v8" stroke="#ae6730"/>`,
  ),
  bow: icon(
    100,
    66,
    `<path fill="#dc3041" d="M48 34 31 62l-3-11-14-2 16-24m23 10 18 27 2-11 13-2-20-27"/>
  <path fill="#ff5f67" d="M48 29Q8-13 7 21 1 63 41 40l9-7 9 7q40 23 34-19Q92-13 52 29Z"/>
  <path d="m28 26 14 7m30-7-14 7" stroke="#bf2438" stroke-width="5"/>
  <g fill="#fff8dd" stroke="none">${[
    [17, 16],
    [29, 20],
    [17, 31],
    [26, 40],
    [83, 16],
    [71, 20],
    [83, 31],
    [74, 40],
  ]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.4"/>`)
    .join('')}</g>
  <rect x="40" y="20" width="20" height="24" rx="8" fill="#eb3447"/><path d="m45 28 2-2" stroke="#ffcab9"/>`,
    '#702033',
  ),
  crown: icon(
    100,
    66,
    `<path fill="#ffcc36" d="m9 17 11 38h60l11-38-24 14L50 7 33 31Z"/>
  <path fill="#ff9526" stroke="none" d="m18 32 17 10 15-15 15 15 17-10-5 19H23Z"/>
  <rect x="16" y="47" width="68" height="11" rx="5" fill="#fff281"/>
  <path d="m50 22 4 8 9 2-7 6 1 9-7-5-8 5 2-9-7-6 9-2z" fill="#fa6262" stroke-width="2"/>
  <g fill="#fff89b"><circle cx="9" cy="17" r="5"/><circle cx="50" cy="8" r="5"/><circle cx="91" cy="17" r="5"/></g>`,
    '#98512c',
  ),
}
const eyes =
  '<g fill="#17374b" stroke="none"><ellipse cx="32" cy="43" rx="3.6" ry="5"/><ellipse cx="56" cy="43" rx="3.6" ry="5"/><circle cx="33" cy="41" r="1.4" fill="white"/><circle cx="57" cy="41" r="1.4" fill="white"/></g>'
const face = '<ellipse cx="44" cy="44" rx="27" ry="21"/>'
const smile = '<path d="M39 53q5 6 10 0" stroke="#60343a" stroke-width="2.5"/>'
export const portraits = {
  mouse: icon(
    88,
    74,
    `<g fill="#b67244"><circle cx="18" cy="23" r="14"/><circle cx="70" cy="23" r="14"/><g fill="#ffa68c" stroke="none"><circle cx="18" cy="23" r="9"/><circle cx="70" cy="23" r="9"/></g>${face}</g>
 <path d="M18 39Q26 29 44 35Q63 29 70 39L68 48Q59 56 44 49Q29 56 20 48Z" fill="#4b91bf"/>${eyes}<ellipse cx="44" cy="55" rx="15" ry="9" fill="#ffe4ad" stroke="none"/><ellipse cx="44" cy="51" rx="5" ry="3" fill="#48313b"/>`,
  ),
  ants: icon(
    88,
    74,
    `<path d="M37 30Q32 9 19 10m32 20Q56 9 69 10"/><g fill="#dc673f"><circle cx="18" cy="10" r="5"/><circle cx="70" cy="10" r="5"/>${face}</g>${eyes}${smile}<path d="M25 33 32 30" stroke="#ffc38b"/>`,
  ),
  hare: icon(
    88,
    74,
    `<g fill="#ecfbff"><ellipse cx="30" cy="25" rx="10" ry="23" transform="rotate(-17 30 25)"/><ellipse cx="57" cy="25" rx="10" ry="23" transform="rotate(17 57 25)"/>${face}</g>${eyes}<path d="m41 51 3 2 3-2m-20-39 3 11m30-11-3 11" stroke="#ff9096" stroke-width="5"/><path d="M27 62q19 9 37 0" stroke="#ec5351" stroke-width="7"/>`,
  ),
  crab: icon(
    88,
    74,
    `<path d="M31 51 15 62m18-7L24 67m31-16 16 11m-18-7 11 12"/><g fill="#ff7151"><path d="M23 42Q0 46 5 18l10 10 7-16Q38 27 23 42Zm42 0q23 4 18-24L73 28l-7-16Q50 27 65 42Z"/><ellipse cx="44" cy="47" rx="26" ry="15"/></g><g fill="white"><circle cx="32" cy="35" r="9"/><circle cx="56" cy="35" r="9"/></g><g transform="translate(0 -7)">${eyes}</g>${smile}`,
  ),
}
// The same pattern and swatches drive both the model and the closet illustrations.
// No SVG IDs are shared between a shelf item and its matching preview chip.
const glyph = (path) => icon(32, 32, '<path d="' + path + '"/>', 'currentColor')
export const icons = {
  all: glyph('M4 4h9v9H4ZM19 4h9v9h-9ZM4 19h9v9H4ZM19 19h9v9h-9Z'),
  eyes: glyph(
    'M13 17a5.7 5.7 0 1 1-11.4 0a5.7 5.7 0 1 1 11.4 0m6 0a5.7 5.7 0 1 1 11.4 0a5.7 5.7 0 1 1-11.4 0m-6 0q3-3 6 0M2 15l3-7m25 7-3-7',
  ),
  head: glyph('M3 10l7 6 6-10 6 10 7-6-3 15H6ZM7 20h18'),
  neck: glyph(
    'M5 12q0-6 11-6t11 6-11 6T5 12Zm0 0v6q0 5 7 5m8 0q7-1 7-5v-6m-15 11a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
  ),
  body: glyph('M11 5q5 8 10 0l8 5-3 7-3-1v11H9V16l-3 1-3-7Z'),
  plumage: glyph('M4 28 21 11M8 24Q5 13 17 6q13-6 10 5-2 8-7 8h-3l1 2q-3 5-10 3Z'),
}

const ink = '#203e50'
const swatch = (v) => '#' + v.toString(16).padStart(6, '0')
const path = (d, fill, stroke = ink, width = 2.7) =>
  '<path d="' + d + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + width + '"/>'
const dot = (x, y, r, c, stroke = ink, width = 2.2) =>
  '<circle cx="' +
  x +
  '" cy="' +
  y +
  '" r="' +
  r +
  '" fill="' +
  c +
  '" stroke="' +
  stroke +
  '" stroke-width="' +
  width +
  '"/>'
const line = (d, c, width = 3) => path(d, 'none', c, width)
const fill = (d, c) => path(d, c, 'none')
const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('')
const leftRight = (body) => body + '<g transform="translate(100 0) scale(-1 1)">' + body + '</g>'
const star = 'M50 36l4 8 9 1-7 7 2 9-8-4-8 4 2-9-7-7 9-1z'

function shades(shape, a, b, c) {
  const rim = {
    square: 'M9 21q0-4 4-4h28q5 0 5 5l-3 24q0 7-7 7H19q-6 0-7-7Z',
    heart: 'M27 55C-14 24 16 3 27 21 40 3 64 24 27 55Z',
    star: 'M26 10 33 25 49 26 37 39 41 55 26 47 11 55 14 39 3 26 19 25Z',
    cat: 'M6 14Q21 23 32 21Q54 21 43 43C31 62 11 49 10 36Z',
    aviator: 'M8 22Q10 14 39 16Q52 18 43 36L31 50Q18 62 12 45Z',
    round: 'M7 35a20 20 0 1 0 40 0 20 20 0 1 0-40 0',
  }[shape]
  return (
    line('M8 32 25 12m67 20L75 12M36 33q14-12 28 0', ink, 8) +
    line('M8 32 25 12m67 20L75 12M36 33q14-12 28 0', a, 4) +
    leftRight(
      path(rim, a) +
        '<g transform="translate(27 33) scale(.72) translate(-27 -33)">' +
        path(rim, c, ink, 1.5) +
        '</g>' +
        line('M20 34l5-5m2 9 8-8', '#fffaf3', 3.5) +
        dot(12, 28, 1.8, b, 'none'),
    )
  )
}
function hat(shape, a, b, c) {
  const base = path('M20 45Q17 12 50 12T80 45Z', a)
  switch (shape) {
    case 'bow':
      return (
        leftRight(
          path('M45 21Q9-9 7 22T45 42L39 62 12 52 28 46Q46 40 47 31Z', a) +
            line('M30 23 43 30 28 36', b, 4) +
            dot(17, 18, 3, b, 'none') +
            dot(20, 32, 3, b, 'none'),
        ) + dot(50, 30, 10, c)
      )
    case 'laurel':
      return (
        leftRight(
          path('M48 49Q12 49 9 13Q16 35 48 41Z', b) +
            path(
              'M19 32Q3 28 5 9Q23 13 19 32 M30 42Q13 48 5 34Q19 27 30 42 M25 33Q15 19 29 9Q39 20 25 33 M40 42Q29 30 42 20Q51 31 40 42',
              a,
            ),
        ) +
        dot(50, 44, 12, b) +
        dot(50, 44, 7, c)
      )
    case 'crown':
      return (
        path('M12 16 32 31 50 7 68 31 88 16 79 55H21Z', a) +
        path('M20 47H80V57H20Z', b) +
        dot(12, 16, 5, b) +
        dot(50, 8, 5, b) +
        dot(88, 16, 5, b) +
        path('M50 19 60 33 50 44 40 33Z', c)
      )
    case 'flower':
      return (
        path('M41 45Q68 30 89 31Q86 58 50 53M36 36Q14 28 8 40Q13 60 45 55Z', c) +
        repeat(
          8,
          (i) =>
            '<ellipse cx="50" cy="18" rx="8" ry="14" fill="' +
            a +
            '" transform="rotate(' +
            i * 45 +
            ' 50 33)" stroke-width="2.2"/>',
        ) +
        dot(50, 33, 11, b) +
        dot(46, 29, 3, '#fffdde', 'none')
      )
    case 'cap':
      return (
        base +
        line('M47 13Q29 23 35 42m11-29q18 10 18 28', c, 2) +
        dot(49, 12, 4, c) +
        path('M19 41Q63 35 81 42L92 52Q91 63 39 54L18 48Z', c) +
        line('M43 48 84 53', b) +
        dot(47, 29, 9, b)
      )
    case 'beanie':
      return (
        base +
        dot(50, 10, 8, b) +
        line('M29 37 37 25 49 34 61 25 71 37', b, 5) +
        path('M18 41Q50 38 82 41L83 55Q46 53 17 56Z', b) +
        repeat(9, (i) => line('M' + (23 + 6.5 * i) + ' 44v7', a, 2.6))
      )
    case 'beret':
      return (
        path('M47 21Q55-7 59 8L57 22Z', c) +
        path('M19 51Q1 46 14 27T71 15Q99 21 82 39L75 48Z', a) +
        path('M18 44 80 38 77 49 21 55Z', c) +
        dot(36, 29, 8, b) +
        line('M14 38Q14 27 28 22', b)
      )
  }
}
function necklace(shape, a, b, c) {
  if (shape === 'pearls')
    return (
      repeat(15, (i) =>
        dot(50 + 33 * Math.cos((i * 2 * Math.PI) / 15), 24 + 14 * Math.sin((i * 2 * Math.PI) / 15), 6, a),
      ) + path('M50 34Q72 58 50 61Q28 58 50 34Z', c, b, 4)
    )
  if (shape === 'tie')
    return (
      path('M47 19 36 47 50 62 64 47 54 19Z', a) +
      line('M45 31l11-5M42 43l17-8M42 52l18-9', b, 5) +
      path('M16 9 50 13 84 9 72 33 50 21 28 33Z', c) +
      path('M36 10 64 10 56 26H44Z', a)
    )
  const top =
    path('M14 23C14 6 86 6 86 23L86 38 14 38Z', c) + path('M14 22C14 33 86 33 86 22V39C85 53 15 53 14 39Z', a)
  if (shape === 'scarf')
    return (
      path('M28 28 12 55 36 62 51 34M58 33 65 62 89 56 73 28Z', a) +
      line('M19 50l17 6m32 0 14-4', b, 5) +
      path('M12 12Q50 20 88 12L86 32Q42 49 14 34Z', a) +
      line('M20 20Q54 28 81 20', b, 5) +
      path('M50 14 66 11 71 32 55 38Z', b)
    )
  if (shape === 'bandana')
    return (
      path('M11 15Q50 7 89 15L84 26 50 59 16 26Z', a) +
      line('M24 26 50 49 76 26M16 17q34 8 68 0', b) +
      dot(50, 32, 5, c)
    )
  if (shape === 'medal')
    return (
      path('M16 8H35L59 37H41ZM65 8H84L59 37H41Z', a) +
      line('M26 12 48 35m26-23L52 35', b) +
      dot(50, 44, 17, b) +
      path('M50 30l5 9 9 1-7 7 2 9-9-4-9 4 2-9-7-7 9-1z', c, 'none')
    )
  return (
    top +
    line('M20 33Q50 43 80 33', b, 3) +
    dot(50, 45, 12, b) +
    dot(50, 45, 7, c) +
    dot(47, 42, 2.6, '#fff9d1', 'none')
  )
}
function suit(shape, a, b, c) {
  const tee = path('M36 7Q50 17 64 7L86 18 77 34 69 30V59H31V30L23 34 14 18Z', a)
  switch (shape) {
    case 'jersey':
      return tee + line('M37 9Q50 28 63 9M20 24l9 5m51-5-9 5M37 54h26', b, 4) + line('M42 28h17L48 46', c, 6)
    case 'vest':
      return (
        path('M24 11 39 6 50 22 61 6 76 11Q63 27 75 35V58H25V35Q37 27 24 11Z', a) +
        line('M50 24v33', c) +
        leftRight(path('M29 33H44V49H29Z', b) + line('M29 38H44', c, 2) + dot(37, 42, 2, c, 'none'))
      )
    case 'tux':
      return (
        tee +
        path('M35 9 65 9 50 46Z', b) +
        leftRight(path('M33 9 39 7 50 42 31 22 36 20Z', a) + path('M40 10 50 15 40 20Z', c)) +
        dot(50, 15, 3, c) +
        dot(50, 50, 2, b, 'none')
      )
    case 'cardigan':
      return (
        tee +
        line('M37 9 50 27 63 9M50 27V57M21 27l7 4m51-4-7 4M34 52h32', b, 5) +
        repeat(3, (i) => dot(50, 29 + 9 * i, 2.6, c, 'none'))
      )
    case 'dress':
      return (
        path('M38 7Q50 17 62 7L75 14 66 30 83 54Q50 66 17 54L34 30 25 14Z', a) +
        line('M34 29H66M25 50q25 7 50 0', b, 5) +
        leftRight(path('M39 21 50 29 39 37Z', c)) +
        dot(50, 29, 4, b)
      )
    case 'raincoat':
      return (
        path('M30 22Q31 3 50 3T70 22L88 51 13 51Z', a) +
        path('M39 12Q50 2 61 12L56 27H44Z', b) +
        path('M30 18 50 29 70 18 81 57H19Z', a) +
        line('M26 49H74M50 28V55', b, 4) +
        repeat(3, (i) => dot(50, 31 + 9 * i, 2.4, c, 'none'))
      )
  }
}
function plume(_, a, b, c) {
  return [c, a, b]
    .map(
      (color, i) =>
        '<g transform="rotate(' +
        [-28, 16, 53][i] +
        ' 41 55)">' +
        path('M40 53Q13 30 44 4Q68 17 55 37L49 39 54 40Q50 49 40 53Z', color) +
        line('M36 60Q44 41 43 20', ink, 2.5) +
        line('M31 30Q30 19 40 12', '#fff9', 4) +
        '</g>',
    )
    .join('')
}
const draw = { eyes: shades, head: hat, neck: necklace, body: suit, plumage: plume }
export function illustration(p) {
  return pictures[p.id] || icon(100, 66, draw[p.slot](p.shape, ...p.colors.map(swatch)), ink)
}
