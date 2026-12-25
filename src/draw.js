const colors = [
  '#182a32',
  '#ff7046',
  '#d4fa77',
  '#22212a',
  '#ffd585',
  '#efa6ae',
  '#23212a',
  '#ff7752',
  '#ffd8eb',
  '#f6a878',
  '#d4fa77',
  '#fff7df',
]
function draw(canvas, i, t = 1, model = cards) {
  let g = canvas.getContext('2d'),
    c = model[i],
    dark = i === 3 || i === 6 || i === 0,
    ink = dark ? '#fff8e8' : '#211f29',
    accent = dark ? '#cbadff' : i === 7 || i === 1 ? '#ffe4a4' : '#ff5930',
    bg = colors[i]
  g.save()
  g.scale(canvas.width / 1080, canvas.width / 1080)
  g.fillStyle = bg
  g.fillRect(0, 0, 1080, 1920)
  function rect(x, y, w, h, color) {
    g.fillStyle = color
    g.fillRect(x, y, w, h)
  }
  function txt(
    str,
    x,
    y,
    size,
    max = 936,
    color = ink,
    bold = true,
    font = 'Arial',
  ) {
    g.fillStyle = color
    g.font = (bold ? 'bold ' : '') + size + 'px ' + font
    g.fillText(String(str), x, y, max)
  }
  function burst(x, y, r) {
    g.save()
    g.translate(x, y)
    for (let j = 0; j < 24 * t; j++) {
      g.rotate(Math.PI / 12)
      rect(-r * 0.078, 0, r * 0.156, r, accent)
    }
    g.restore()
  }
  txt('afterglow', 70, 115, 50)
  txt(
    (preview ? 'DEMO   /   ' : '') + pad(i + 1) + '   —   12',
    680,
    112,
    36,
    330,
  )
  rect(70, 159, 940, 4, ink)
  txt(titles[i].toUpperCase(), 70, 241, 36, 540)
  txt(periodLabel, 655, 241, 33, 355)
  // Each motif is drawn from the public snapshot, never the raw import.
  if (i === 0) {
    g.save()
    g.translate(540, 1350)
    g.rotate(-0.36)
    g.beginPath()
    g.arc(0, 0, 235 * t, 0, Math.PI * 2)
    g.fillStyle = '#ff9058'
    g.fill()
    for (let n = 0; n < 3; n++) {
      g.beginPath()
      g.ellipse(0, 0, 382, 65 + n * 24, 0, 0, Math.PI * 2 * t)
      g.lineWidth = 5
      g.strokeStyle = '#fff2bc'
      g.stroke()
    }
    g.restore()
  } else if (i === 11) {
    for (let j = 0; j < 27; j++)
      rect(74 + 35 * j, 325, 12, 16 + 40 * ((j % 3) + 1) * t, ink)
  } else if (i === 5) burst(937, 368, 68 * t)
  else {
    txt(pad(i + 1), 855, 368, 72, 150, ink)
  }

  const animated =
    i === 1 && /^[0-9,]+$/.test(c.big)
      ? N(Math.round(Number(c.big.replaceAll(',', '')) * t))
      : c.big
  txt(animated, 58, 604, c.big.length > 10 ? 125 : 217, 958)
  txt(c.sub, 70, 705, 68)
  let lines = c.lines.filter(Boolean),
    chart = c.chart
  lines.forEach((x, j) => {
    const reveal = Math.max(0, Math.min(1, t * 1.6 - (j / lines.length) * 0.6))
    g.globalAlpha = reveal
    let y =
      847 +
      (1 - reveal) * 28 +
      j * (chart ? 86 : Math.min(155, 730 / Math.max(1, lines.length - 1)))
    if (i === 10) {
      rect(77, y - 38, 4, 98, ink)
      rect(70, y - 24, 18, 18, ink)
    }
    if (i === 4 && j < 3) {
      rect(71, y - 60, 920 * reveal, 78, '#ffeccc')
    }
    txt(
      x,
      i === 10 ? 116 : 74 + (i === 3 ? 120 * (1 - reveal) : 0),
      y,
      chart ? 43 : 51,
      900,
      ink,
      false,
    )
    if (!chart) {
      g.globalAlpha = 0.25 * reveal
      rect(74, y + 33, 924, 2, ink)
      g.globalAlpha = 1
    }
  })
  g.globalAlpha = 1
  if (i === 11) {
    g.setLineDash([16, 12])
    g.beginPath()
    g.moveTo(70, 1640)
    g.lineTo(70 + 930 * t, 1640)
    g.stroke()
    g.setLineDash([])
  }
  if (i === 8) {
    for (let n = 0; n < 16 * t; n++) rect(74 + n * 58, 1635, 35, 12, ink)
  }
  function bars(rows, y, h) {
    if (!rows.length) return
    let max = Math.max(...rows.map((x) => x[1])),
      bw = 920 / rows.length
    rows.forEach(([d, n], j) => {
      let x = 76 + j * bw
      const height = ((h * n) / max) * t,
        width = Math.max(1, bw * 0.84)
      rect(x, y - height, width, height, ink)
      if (chart.reelMonth)
        rect(
          x,
          y - height,
          width,
          (height * (chart.reelMonth.get(d) || 0)) / n,
          '#fff4d8',
        )
      if (bw > 34) txt(month(d).slice(0, 3), x, y + 40, 26, bw * 0.85)
    })
  }
  if (chart === 'burst' && i !== 0) {
    burst(524, 1375, 292 * t)
    g.beginPath()
    g.arc(524, 1375, 166 * t, 0, 7)
    g.fillStyle = ink
    g.fill()
    txt('✦', 460, 1425, 145, 140, bg)
  }
  if (chart?.monthly) {
    bars(chart.monthly.slice().sort(), 1370, 185)
    let d = new Map(chart.daily),
      last = dayNum(chart.daily.at(-1)?.[0]),
      max = Math.max(1, ...d.values())
    if (d.size) {
      txt('LAST 365 DAYS OF ACTIVITY', 75, 1475, 25)
      for (let n = 0; n < 365 * t; n++) {
        let v = d.get(
          new Date((last - 364 + n) * 86400000).toISOString().slice(0, 10),
        )
        g.globalAlpha = v?.valueOf() ? 0.28 + (0.72 * v) / max : 0.09
        rect(75 + Math.floor(n / 7) * 17.6, 1500 + (n % 7) * 18, 15, 15, ink)
      }
      g.globalAlpha = 1
    }
  }
  if (chart?.wm) bars(chart.wm, 1580, 175)
  if (chart?.hrs) {
    let m = new Map(chart.hrs),
      max = Math.max(1, ...m.values())
    for (let j = 0; j < 24 * t; j++) {
      let angle = (j * Math.PI) / 6,
        r = j < 12 ? 154 : 248,
        x = 540 + Math.sin(angle) * r,
        y = 1360 - Math.cos(angle) * r
      g.beginPath()
      g.arc(x, y, 12 + (26 * (m.get(j) || 0)) / max, 0, 7)
      g.fillStyle = j < 12 ? accent : '#dcfa89'
      g.fill()
      if (!(j % 3) && j >= 12)
        txt(
          j % 12 || 12,
          520 + Math.sin(angle) * 322,
          1372 - Math.cos(angle) * 322,
          32,
        )
    }
  }
  let note = c.note.split(' '),
    str = '',
    y = 1742
  g.font = '34px Arial'
  for (let word of note) {
    if (g.measureText(str + word).width > 926) {
      txt(str, 74, y, 34, 932, ink, false)
      str = ''
      y += 43
    }
    str += word + ' '
  }
  txt(str, 74, y, 34, 932, ink, false)
  rect(74, 1844, 932, 3, ink)
  txt(
    (stats.bad ? 'PARTIAL   /   ' : '') +
      'INSTAGRAM RECAP    •    MADE OFFLINE',
    74,
    1892,
    26,
  )
  g.restore()
  if (t === 1 || !canvas.hasAttribute('aria-label'))
    canvas.setAttribute(
      'aria-label',
      [titles[i], c.big, c.sub, ...lines, c.note].join('. '),
    )
}
