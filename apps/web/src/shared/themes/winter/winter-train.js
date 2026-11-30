export const trainWidth = 364
export const trainHeight = 86

export function paintTrain(ctx) {
  function box(x, y, width, height, radius, color) {
    ctx.fillStyle = color
    ctx.beginPath()
    if (ctx.roundRect) ctx.roundRect(x, y, width, height, radius)
    else ctx.rect(x, y, width, height)
    ctx.fill()
  }

  function circle(x, y, radius, color) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fill()
  }

  function line(points, color, width) {
    ctx.beginPath()
    ctx.moveTo(...points[0])
    for (const point of points.slice(1)) ctx.lineTo(...point)
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke()
  }

  const brass = '#ebb675'
  const axle = '#192130'
  function wheel(x, y, radius) {
    circle(x, y, radius + 2, '#101826')
    circle(x, y, radius, '#713747')
    circle(x, y, radius - 2, '#222a39')
    for (let spoke = 0; spoke < 8; spoke++) {
      const angle = (spoke * Math.PI) / 4
      line(
        [
          [x, y],
          [x + Math.cos(angle) * (radius - 2), y + Math.sin(angle) * (radius - 2)],
        ],
        '#bd625a',
        1.2,
      )
    }
    circle(x, y, 2.5, brass)
  }

  function window(x, y, width, height) {
    box(x - 1, y - 1, width + 2, height + 2, 2, '#523744')
    const light = ctx.createLinearGradient(x, y, x, y + height)
    light.addColorStop(0, '#ffe6a7')
    light.addColorStop(1, '#c37544')
    box(x, y, width, height, 1, light)
    box(x + width / 2 - 0.6, y, 1.2, height, 0, '#724b53')
  }

  function carriage(x, color) {
    box(x + 3, 35, 96, 34, 3, color)
    box(x + 5, 58, 92, 10, 2, '#1c2837')
    box(x, 30, 102, 8, 4, '#243446')
    box(x + 4, 30, 94, 2, 1, '#c7d1dc')
    box(x + 3, 55, 96, 1.5, 0, brass)
    for (let n = 0; n < 4; n++) window(x + 11 + n * 22, 40, 15, 13)
    box(x + 15, 68, 72, 4, 1, axle)
    wheel(x + 19, 75, 7)
    wheel(x + 83, 75, 7)
  }

  box(5, 70, 351, 5, 2, axle)
  carriage(8, '#824454')
  carriage(118, '#315957')
  circle(10, 46, 3, '#ee826c')

  box(221, 63, 128, 10, 2, '#583443')
  box(230, 24, 45, 41, 4, '#853948')
  box(225, 21, 54, 8, 4, '#222d41')
  box(229, 21, 46, 2, 1, '#d6dde6')
  window(238, 33, 26, 19)
  box(235, 56, 130, 2, 1, brass)

  const boiler = ctx.createLinearGradient(273, 35, 273, 65)
  boiler.addColorStop(0, '#c77465')
  boiler.addColorStop(0.42, '#9f4c4c')
  boiler.addColorStop(1, '#62313f')
  box(267, 35, 79, 28, 10, boiler)
  box(312, 35, 3, 28, 1, '#d49764')
  box(331, 34, 15, 29, 6, '#364155')
  box(323, 12, 9, 24, 2, '#384456')
  box(318, 11, 19, 6, 2, '#596176')
  box(290, 28, 12, 8, 3, brass)
  box(341, 38, 12, 12, 4, '#3a3d49')
  circle(351, 43, 5, '#ffc77e')
  circle(351, 43, 2.5, '#fff0ba')
  line(
    [
      [343, 63],
      [361, 73],
      [343, 73],
    ],
    '#b66a62',
    3,
  )
  wheel(241, 74, 9)
  wheel(270, 72, 11)
  wheel(301, 72, 11)
  wheel(329, 75, 7)
  line(
    [
      [270, 75],
      [301, 75],
    ],
    '#d98c74',
    2,
  )

  box(74, 23, 12, 7, 1, '#68587c')
  box(79, 23, 2, 7, 0, brass)
  box(85, 26, 17, 4, 1, '#9b5762')
  box(93, 26, 2, 4, 0, '#f4c890')
}
