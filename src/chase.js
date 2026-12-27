// Keep steering in a fixed frame for the duration of a turn. Feeding the
// auto-rotated camera back into the stick would make a held turn spin forever.
export const chasePitch = 0.57
const offset = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
export class FollowLook {
  constructor() {
    this.reset()
  }
  reset() {
    this.align(0)
  }
  align(yaw) {
    this.yaw = this.frame = this.goal = yaw
    this.pitch = chasePitch
    this.turning = false
    this.manual = 0
  }
  release() {
    this.turning = false
    this.goal = this.frame = this.yaw
  }
  orbit(yaw, pitch = 0) {
    this.yaw += yaw
    this.pitch = Math.max(0.16, Math.min(1.23, this.pitch + pitch))
    this.release()
    this.manual = 0.62
  }
  drive(dt, side, forward, follow) {
    this.manual = Math.max(0, this.manual - dt)
    if (!follow || this.manual > 0) {
      this.release()
      return this.yaw
    }
    const moving = Math.hypot(side, forward) > 0.075
    if (!moving) {
      this.turning = false
      this.frame = this.yaw
    } else if (Math.abs(side) > 0.05 && forward >= -0.035) {
      if (!this.turning) this.frame = this.yaw
      this.turning = true
      this.goal = this.frame + Math.atan2(side, Math.max(forward, 0))
    } else {
      // Forward continues where the camera now faces. Backing up never
      // flips it 180 degrees. A tap to dodge only changes yaw a little.
      this.release()
    }
    const gap = offset(this.yaw, this.goal)
    const cap = dt * 3.0
    this.yaw += Math.abs(gap) < 0.0005 ? gap : Math.max(-cap, Math.min(cap, gap * (1 - Math.exp(-dt * 5.6))))
    return this.frame
  }
}
// This exact angle keeps the point on the bird centred even though the
// camera itself follows the vertical movement more slowly on jumps.
export function chaseAngle(eyeY, focusY, back) {
  return Math.atan2(eyeY - focusY, back)
}
