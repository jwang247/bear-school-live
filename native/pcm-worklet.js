// The Windows stage is the only audible process. Feed 40 ms stereo blocks
// to its WinMM output. The WebView's own hardware output stays silent.
class SchoolMixer extends AudioWorkletProcessor {
  constructor() {
    super()
    this.block = new Int16Array(3840)
    this.offset = 0
  }
  process(inputs) {
    const [left, right = left] = inputs[0]
    if (!left) return true
    for (let i = 0; i < left.length; i++) {
      this.block[this.offset++] = Math.round(Math.max(-1, Math.min(1, left[i])) * 32767)
      this.block[this.offset++] = Math.round(Math.max(-1, Math.min(1, right[i])) * 32767)
      if (this.offset === this.block.length) {
        this.port.postMessage(this.block.buffer, [this.block.buffer])
        this.block = new Int16Array(3840)
        this.offset = 0
      }
    }
    return true
  }
}
registerProcessor('school-mixer', SchoolMixer)
