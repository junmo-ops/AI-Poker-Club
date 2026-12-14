import type { SeatPoint } from '@/lib/tableSeats'

const point = (x: number, y: number): SeatPoint => ({ left: `${x}%`, top: `${y}%` })

// Clockwise from the player's left. Each station owns its wager target,
// including when its cards are turned over or the seat has folded.
function station(x: number, y: number, betX: number, betY: number) {
  return { seat: point(x, y), bet: point(betX, betY) }
}
const arc = [station(19, 14, 28, 29), station(50, 9, 50, 24), station(81, 14, 72, 29)]
export function clubStations(count: number) {
  if (count === 1) return [arc[1]]
  if (count === 2) return [station(26, 13, 32, 28), station(74, 13, 68, 28)]
  if (count === 3) return arc
  if (count === 4) return [station(12, 45, 20, 57), arc[0], arc[2], station(88, 45, 80, 57)]
  return [station(12, 45, 20, 57), ...arc, station(88, 45, 80, 57)]
}
export const clubCenter = {
  board: point(50, 45),
  pot: point(50, 55),
  hero: point(50, 89),
  heroBet: point(76, 76),
}
