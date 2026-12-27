// Small, self-contained illustrations shared by the tasks and medal cabinet.
// No fragment IDs: multiple copies may appear on one card or in a sequence.
const ink = '#462a41',
  paper = '#fff9e3',
  shine = '#fff',
  gold = '#ffbf1d',
  sun = '#ffe84e'
const orange = '#f58118',
  berry = '#ff3554',
  cherry = '#ca1745',
  pink = '#ff67ac'
const blue = '#299bfa',
  navy = '#294683',
  ice = '#90edff',
  mint = '#19ceac'
const green = '#75ce35',
  lime = '#cbf94b',
  pine = '#168656'
const path = (d, fill, stroke = ink, w = 3.6) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`
const patch = (d, c) => path(d, c, 'none')
const line = (d, c = ink, w = 3) => path(d, 'none', c, w)
const oval = (x, y, rx, ry, c, s = 'none', w = 3.6) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" stroke="${s}" stroke-width="${w}"/>`
const dot = (x, y, r, c, s, w) => oval(x, y, r, r, c, s, w)
const place = (x, y, a, k, body) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">${body}</g>`
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
const sparkle = (x, y, r, c = sun) =>
  place(x, y, 0, r / 10, patch('M0-12 Q1-1 10 0 Q1 1 0 12 Q-1 1-10 0 Q-1-1 0-12', c))
function smile(x, y, k = 1) {
  return place(
    x,
    y,
    0,
    k,
    oval(-13, 4, 4, 2.6, '#ff8390') +
      oval(13, 4, 4, 2.6, '#ff8390') +
      oval(-9, -1, 2.6, 3.65, ink) +
      oval(9, -1, 2.6, 3.65, ink) +
      dot(-9.6, -2.3, 0.88, shine) +
      dot(8.4, -2.3, 0.88, shine) +
      line('M-4 2Q0 8 4 2', ink, 2.6),
  )
}
function strawberry() {
  return (
    path('M-28-13C-34 5-12 35 0 35S35 4 28-13C23-26-21-27-28-13Z', berry, ink, 3.8) +
    patch('M-17 17C-1 26 20 6 21-20Q34-9 22 12Q10 33 0 33Q-7 33-17 17Z', cherry) +
    path(
      'M-4-25Q-16-35-22-29L-13-21Q-26-20-30-10Q-18-8-8-12Q-9-5-2-1Q4-4 6-13Q14-7 26-9Q22-19 12-22L21-30Q13-35 4-27L3-34L-4-35Z',
      green,
      ink,
      3,
    ) +
    patch('M-19-16L-8-19L-14-24L-3-20L3-14L-3-7L-5-15Z', lime) +
    [
      [-17, 3],
      [-8, 13],
      [1, 22],
      [7, 5],
      [16, -1],
      [0, 2],
      [12, 12],
    ]
      .map(([x, y]) => oval(x, y, 1.65, 2.65, '#ffe572'))
      .join('') +
    line('M-19-5Q-24-3-21 4', shine, 3.6)
  )
}

function cake() {
  return (
    oval(48, 77, 41, 11, ice, ink) +
    oval(48, 74, 38, 8, paper) +
    path('M14 38H82V69C81 85 15 85 14 69Z', '#ffa546') +
    patch('M16 49Q47 63 80 49V63Q48 77 16 63Z', berry) +
    patch('M16 50Q48 65 80 50V57Q48 72 16 57Z', paper) +
    path(
      'M11 37C13 17 84 19 85 37V46C85 55 73 55 72 48V52Q66 65 59 53V50Q53 45 48 52V55C48 67 34 64 34 54Q31 49 27 51C24 61 11 55 11 47Z',
      paper,
    ) +
    line('M15 37C25 46 68 50 81 37', '#ffc3c9', 3) +
    place(29, 28, -16, 0.43, strawberry()) +
    place(67, 28, 15, 0.43, strawberry()) +
    place(48, 22, 0, 0.57, strawberry()) +
    sparkle(8, 21, 5) +
    sparkle(85, 14, 7)
  )
}
function mushroom() {
  return (
    path('M41 82Q15 89 11 65Q28 63 41 82M56 83Q75 86 84 63Q64 60 56 83', green) +
    path('M31 41Q35 57 29 66C18 93 77 93 67 66Q60 53 65 41Z', '#fff1bf') +
    patch('M33 54Q35 60 33 66C32 83 57 84 65 74C63 86 28 88 29 72Z', '#ffcd83') +
    smile(48, 68, 0.84) +
    path('M9 45Q11 11 47 9Q82 10 87 44C92 64 4 64 9 45Z', berry) +
    patch('M11 43C26 54 72 53 82 34Q91 49 72 53Q44 60 16 51Q9 49 11 43', cherry) +
    oval(30, 31, 9, 11, paper) +
    oval(62, 23, 8, 7, paper) +
    dot(54, 44, 5.6, paper) +
    dot(78, 40, 4, paper) +
    line('M30 17Q20 21 17 32', shine, 3.6) +
    sparkle(10, 13, 6) +
    sparkle(86, 16, 8)
  )
}
function gift() {
  return (
    path('M48 33C6 36 16-4 36 12Q44 18 48 33C72-23 93 31 48 33Z', berry) +
    line('M31 20L41 28M65 20L55 28', '#ffb690', 4) +
    path('M16 40H80V79Q80 84 74 84H22Q16 84 16 78Z', mint) +
    patch('M18 45H78V54H18ZM64 54H78V79L74 82H64Z', '#049e9e') +
    path('M11 34Q11 30 16 30H80Q85 30 85 35V45Q85 49 80 49H16Q11 49 11 45Z', '#38e0cf') +
    path('M40 31H56V83H40Z', gold, ink, 2.5) +
    line('M44 33V46M44 53V79', sun, 4) +
    dot(48, 28, 8, gold, ink, 3) +
    dot(46, 25, 3, shine) +
    path('M68 53L72 60L80 61L74 68L76 76L68 72L60 76L61 68L55 61L64 60Z', sun, ink, 2.5) +
    line('M17 37H32', shine, 3.5) +
    sparkle(13, 16, 7) +
    sparkle(85, 21, 5)
  )
}
function boat() {
  return (
    line('M46 10V66', ink, 5) +
    path('M47 9Q59 6 71 13L47 21Z', berry, ink, 3) +
    path('M40 21Q18 39 10 59Q24 54 40 57Z', paper) +
    patch('M38 28V39L21 46L25 40Z', berry) +
    path('M52 24Q77 35 84 57Q69 53 52 58Q59 41 52 24Z', gold) +
    patch('M56 29L77 51L56 44Z', sun) +
    line('M68 39L75 47', paper, 3.4) +
    path('M9 63Q45 66 87 60Q81 76 65 81L30 82Q15 80 9 63Z', berry) +
    line('M17 68Q44 71 78 66', paper, 3) +
    dot(33, 75, 2.6, gold) +
    dot(47, 75, 2.6, gold) +
    dot(61, 74, 2.6, gold) +
    path('M7 78Q15 86 27 77Q36 85 47 77Q58 85 68 77Q78 85 89 76Q86 91 48 89Q11 91 7 78Z', blue, ink, 2.9)
  )
}

function egg() {
  return (
    path('M17 55C17 32 33 9 48 9S79 32 79 55Q79 85 48 85Q17 85 17 55Z', '#fff1c8') +
    patch('M21 66Q26 79 48 81Q74 80 76 55Q77 39 64 24Q76 57 57 68Q39 80 21 66Z', '#edaf66') +
    line('M33 24Q26 32 25 42', shine, 6) +
    smile(48, 53, 1.23) +
    dot(49, 22, 1.9, '#e9b877') +
    dot(55, 26, 1.5, '#e9b877')
  )
}
function milk() {
  return (
    path('M34 16V27C34 35 23 35 23 47V78Q23 85 31 85H65Q73 85 73 78V47C73 35 62 35 62 27V16Z', paper) +
    patch('M60 23Q57 34 64 41V76Q63 80 42 83H65Q71 83 71 78V46Q69 38 61 30V23Z', '#abdff9') +
    path('M31 11Q31 8 35 8H61Q65 8 65 12V20H31Z', blue) +
    line('M37 13H53', ice, 3) +
    path('M24 44Q48 48 72 44V73Q48 76 24 73Z', blue, ink, 2.4) +
    path('M48 50C73 73 23 73 48 50Z', paper, 'none') +
    line('M30 40L37 33', shine, 4)
  )
}
function cream() {
  return (
    path('M16 54Q8 40 25 33Q23 24 36 19Q52 15 47 7Q72 12 69 31Q87 35 80 54Z', '#fff2cb') +
    line('M28 33Q49 36 66 25M18 47Q45 53 73 36', '#e9ad71', 3.5) +
    line('M33 26Q48 26 56 17', shine, 5) +
    path('M14 51H82L73 78Q71 85 64 85H32Q25 85 23 78Z', pink) +
    patch('M65 59V72Q63 81 42 83H65Q70 83 72 77L78 58Z', '#d92a68') +
    path('M12 48Q12 45 16 45H80Q84 45 84 49V56H12Z', paper) +
    smile(48, 69)
  )
}
function leaf() {
  return (
    path('M22 73Q-1 29 77 10Q93 84 22 73Z', green) +
    patch('M24 71Q63 75 75 23Q57 56 24 71Z', pine) +
    line('M12 85Q45 56 65 31M38 60L36 40M47 51L63 49', ink, 4) +
    line('M23 46Q27 36 43 29', lime, 6)
  )
}
function fish() {
  return (
    path('M32 33Q34 13 58 16L55 33M33 66L52 64L55 80Q38 81 33 66M65 47L87 30L82 48L87 69L64 55Z', gold) +
    path('M8 51Q19 21 47 27Q62 29 74 49Q60 72 38 72Q17 72 8 51Z', blue) +
    patch('M13 56Q45 71 67 52Q39 86 13 56Z', ice) +
    path('M41 51Q52 42 57 49Q51 61 41 56Z', orange, ink, 2.7) +
    dot(28, 45, 7.2, paper, ink, 2.7) +
    dot(26, 45, 3.8, ink) +
    line('M16 54Q20 60 26 55', ink, 2.4) +
    line('M37 34L47 35', ice, 4) +
    dot(12, 26, 5.1, ice, ink, 2.4) +
    dot(22, 13, 3, blue)
  )
}
function flower(which) {
  const daisy = which === 'gold',
    n = daisy ? 11 : 5
  const stem =
    line('M48 45Q46 65 49 86', pine, 6) +
    path('M47 84Q29 85 22 67Q42 66 47 84ZM50 83Q53 64 75 68Q68 84 50 83Z', green, ink, 3.1)
  if (which === 'blue')
    return (
      stem +
      line('M48 62Q46 7 68 16Q83 22 64 48', pine, 5) +
      place(67, 49, 18, 0.64, bellflower()) +
      place(32, 37, -13, 1, bellflower())
    )
  const d = daisy ? 'M0 2Q-17-29 0-36Q17-29 0 2' : 'M0 0C-39-23-16-45 0-31C19-46 36-20 0 0Z'
  const petals = repeat(n, (i) =>
    place(
      48,
      40,
      (i * 360) / n,
      1,
      path(d, daisy ? gold : pink, ink, 3) + patch('M-4-19Q0-32 4-20L1-10Z', daisy ? sun : '#ffa6cb'),
    ),
  )
  return (
    stem +
    petals +
    dot(48, 40, daisy ? 17 : 14, daisy ? '#ac5620' : gold, ink, 3) +
    (daisy
      ? repeat(8, (i) => dot(48 + 10 * cosTurn(i, 8), 40 + 10 * cosTurn(i - 2, 8), 2.1, '#ffb22d'))
      : dot(43, 35, 4, paper))
  )
}
function cosTurn(i, n) {
  return Math.cos((2 * Math.PI * i) / n)
}
function bellflower() {
  return (
    dot(0, 22, 6, gold, ink, 3) +
    path('M-24 17Q-18 7-18-4Q-18-22 0-23Q18-22 18-4Q18 7 24 17Q17 24 10 17Q2 27-7 17Q-19 24-24 17Z', blue) +
    path('M-14-19Q0-33 14-19L6-20L0-13L-6-20Z', green, ink, 2.4) +
    line('M-8-11L-12 6', ice, 5)
  )
}
function cookie() {
  return (
    path(
      'M83 48C89 56 78 79 68 78Q60 91 41 84Q22 84 20 72Q5 64 12 44Q9 29 25 22Q34 6 52 12Q69 9 77 25Q89 34 83 48Z',
      '#e38c39',
    ) +
    patch('M14 58Q29 83 59 72Q75 66 81 40Q88 68 67 76Q59 88 42 82Q20 78 14 58', '#ab5028') +
    smile(47, 47, 1.17) +
    [
      [26, 34, 4],
      [48, 23, 6],
      [71, 31, 4],
      [62, 66, 5],
      [31, 65, 6],
      [76, 54, 3],
    ]
      .map(([x, y, r]) => dot(x, y, r, '#6b3020'))
      .join('') +
    line('M25 26L33 21', '#ffdf82', 4)
  )
}
function star() {
  return (
    path(
      'M42 11Q48 2 54 11L64 30L84 33Q95 36 87 44L72 59L75 80Q75 89 65 84L48 75L29 84Q20 88 21 78L24 59L9 44Q1 35 13 33L33 30Z',
      gold,
    ) +
    patch('M15 36L36 33L48 10L51 30L43 54L24 75L27 57Z', sun) +
    patch('M71 81L49 71L26 82Q56 58 84 42L69 59Z', orange) +
    smile(48, 48, 1.14) +
    line('M43 25L47 18', shine, 4)
  )
}
function bell() {
  return (
    dot(48, 19, 10, gold, ink) +
    dot(48, 19, 4, paper, ink, 2) +
    dot(48, 75, 11, orange, ink) +
    path('M14 70Q24 60 24 46Q25 24 48 24Q71 24 72 46Q72 60 82 70Z', gold) +
    patch('M51 29Q65 40 62 66H76Q70 56 70 44Q68 30 51 29Z', orange) +
    path('M12 70Q12 66 17 66H79Q84 66 84 71V76H12Z', sun) +
    line('M34 43L31 55', paper, 6) +
    path('M48 27Q19 1 18 26Q14 48 48 30Q83 49 78 24Q77 2 48 27Z', berry) +
    dot(48, 29, 8, berry, ink, 3)
  )
}
function flag(which) {
  const blueFlag = which === 'flagBlue',
    goldFlag = which === 'flagGold'
  const pole = path('M19 16H26V85H19Z', '#e99536') + dot(22, 14, 7, gold, ink)
  const fly = goldFlag
    ? 'M27 20L87 43L27 66Z'
    : blueFlag
      ? 'M26 20Q43 12 57 20T86 20L74 42L86 61Q72 69 56 61T26 61Z'
      : 'M26 20Q42 12 57 20T86 20V61Q71 69 56 61T26 61Z'
  const symbol = goldFlag
    ? patch('M44 30L56 43L44 55L34 43Z', paper)
    : blueFlag
      ? path('M49 27L64 53H35Z', paper, 'none')
      : dot(53, 40, 12, paper)
  return (
    pole +
    path(fly, goldFlag ? gold : blueFlag ? blue : berry) +
    symbol +
    line(goldFlag ? 'M32 27L42 31' : 'M33 26L44 23', shine, 3)
  )
}
function duck() {
  return (
    path('M34 45C17 21 40 7 55 13Q76 16 70 44Q70 53 75 60C82 89 12 96 10 47Q21 54 34 45Z', gold) +
    patch('M34 42C16 18 67 3 68 34C61 55 44 57 34 42Z', sun) +
    path('M64 35Q82 31 86 39Q81 50 65 46Z', orange) +
    dot(56, 29, 4.9, ink) +
    dot(54, 27, 1.7, shine) +
    oval(46, 40, 6, 4, '#ff8665') +
    path('M23 55Q43 49 53 62Q41 77 23 55Z', sun, '#dd740b', 2.9) +
    line('M17 77Q26 84 34 78T53 78T73 78T88 77', blue, 5)
  )
}
function car() {
  return (
    path('M10 65V48Q11 40 22 40L32 24Q37 18 44 18H57Q64 18 69 27L76 41Q87 42 87 53V67H10Z', berry) +
    path('M30 41L38 26H47V41ZM54 26H60L69 41H54Z', ice, ink, 2.8) +
    line('M17 59H78', orange, 4) +
    dot(80, 50, 4.5, sun) +
    [27, 68].map((x) => dot(x, 67, 12, navy, ink) + dot(x, 67, 5, paper)).join('') +
    line('M23 47H32', paper, 3)
  )
}
function ball() {
  return (
    dot(48, 48, 38, paper, ink) +
    patch('M16 32Q30 27 45 15Q61 10 72 22Q51 25 31 40Z', berry) +
    patch('M30 39Q62 26 84 47Q86 64 70 76Q63 46 30 39Z', blue) +
    patch('M29 39Q60 56 47 84Q28 84 17 67Q40 61 29 39Z', gold) +
    dot(29, 38, 9, mint, ink, 2.8) +
    oval(51, 22, 10, 4, shine) +
    path('M11 52Q27 91 79 60Q66 90 36 82Q15 76 11 52', '#452e6029', 'none')
  )
}
function candle() {
  return (
    oval(48, 80, 27, 7, blue, ink) +
    path('M34 41H62V78Q46 85 34 78Z', pink) +
    patch('M36 52L60 43V52L36 61ZM36 70L60 61V70L36 78Z', paper) +
    line('M48 29V44', ink, 4) +
    path('M48 36C19 32 44 12 46 5Q77 31 48 36Z', '#ff6515', ink, 3.1) +
    path('M48 34Q36 30 48 16Q61 31 48 34Z', sun, 'none') +
    path(
      'M31 40Q33 36 39 38Q46 42 54 38Q68 35 65 45Q62 53 54 46Q49 42 46 51Q40 58 37 48Q28 49 31 40Z',
      paper,
      ink,
      2.7,
    ) +
    sparkle(17, 28, 10) +
    sparkle(78, 39, 11) +
    sparkle(72, 13, 6, orange)
  )
}
function lamp() {
  return (
    patch('M33 27L5 12L5 51L33 35M63 27L91 12V51L63 35', sun) +
    line('M9 30H25M71 30H87', paper, 4) +
    path('M29 27L48 10L67 27Z', berry) +
    line('M48 9V6', ink, 4) +
    path('M33 26H63V43H33Z', gold) +
    dot(48, 34, 7, shine) +
    path('M33 41H63L71 82H25Z', paper) +
    patch('M32 48L62 45L65 57L29 62ZM28 71L67 65L69 77L26 81Z', berry) +
    path('M26 41H70V47H26Z', navy, ink, 3) +
    path('M42 81V69Q48 59 54 69V81Z', blue, ink, 3) +
    line('M11 83Q21 89 31 83T51 83T70 83T88 83', blue, 5)
  )
}

const pictures = {
  cake,
  mushroom,
  gift,
  boat,
  egg,
  milk,
  cream,
  berry: () => place(48, 48, 10, 1.09, strawberry()),
  leaf,
  fish,
  pink: flower,
  blue: flower,
  gold: flower,
  cookie,
  star,
  bell,
  flagPink: flag,
  flagBlue: flag,
  flagGold: flag,
  duck,
  car,
  ball,
  candle,
  lamp,
}
export function sticker(name) {
  const draw = Object.hasOwn(pictures, name) ? pictures[name] : star
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" class="sticker" aria-hidden="true" focusable="false" viewBox="0 0 96 96" stroke="none" style="stroke:none" stroke-linejoin="round" stroke-linecap="round">` +
    oval(48, 84, 30, 5, '#37183e2e') +
    `<g style="filter:drop-shadow(0 2px 0 #391d4d45)">${draw(name)}</g></svg>`
  )
}
