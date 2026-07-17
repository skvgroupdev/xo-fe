import type { Symbol } from '../types'

type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext }

let audioContext: AudioContext | null = null
let masterGain: GainNode | null = null

function getAudioContext() {
  if (audioContext) return audioContext
  const AudioContextClass = window.AudioContext ?? (window as AudioWindow).webkitAudioContext
  if (!AudioContextClass) return null
  audioContext = new AudioContextClass()
  masterGain = audioContext.createGain()
  masterGain.gain.value = 0.55
  masterGain.connect(audioContext.destination)
  return audioContext
}

function scheduleScratch(context: AudioContext, startAt: number, duration: number, frequency: number, volume: number) {
  if (!masterGain) return
  const frameCount = Math.ceil(context.sampleRate * duration)
  const buffer = context.createBuffer(1, frameCount, context.sampleRate)
  const samples = buffer.getChannelData(0)

  for (let index = 0; index < frameCount; index += 1) {
    const progress = index / frameCount
    const texture = 0.62 + Math.sin(progress * Math.PI * 18) * 0.18
    samples[index] = (Math.random() * 2 - 1) * texture
  }

  const source = context.createBufferSource()
  const highPass = context.createBiquadFilter()
  const bandPass = context.createBiquadFilter()
  const gain = context.createGain()
  const endAt = startAt + duration

  source.buffer = buffer
  highPass.type = 'highpass'
  highPass.frequency.value = 650
  bandPass.type = 'bandpass'
  bandPass.frequency.setValueAtTime(frequency, startAt)
  bandPass.frequency.exponentialRampToValueAtTime(frequency * 0.72, endAt)
  bandPass.Q.value = 0.8
  gain.gain.setValueAtTime(0.0001, startAt)
  gain.gain.exponentialRampToValueAtTime(volume, startAt + 0.008)
  gain.gain.setValueAtTime(volume, Math.max(startAt + 0.009, endAt - 0.018))
  gain.gain.exponentialRampToValueAtTime(0.0001, endAt)

  source.connect(highPass)
  highPass.connect(bandPass)
  bandPass.connect(gain)
  gain.connect(masterGain)
  source.start(startAt)
  source.stop(endAt)
}

function playX(context: AudioContext) {
  const startAt = context.currentTime + 0.012
  scheduleScratch(context, startAt, 0.075, 2_500, 0.17)
  scheduleScratch(context, startAt + 0.09, 0.08, 1_900, 0.16)
}

function playO(context: AudioContext) {
  const startAt = context.currentTime + 0.012
  const frequencies = [1_650, 1_900, 2_150, 1_850, 1_550]
  frequencies.forEach((frequency, index) => {
    scheduleScratch(context, startAt + index * 0.035, 0.07, frequency, 0.075)
  })
}

function scheduleTone(context: AudioContext, startAt: number, duration: number, frequency: number, volume: number) {
  if (!masterGain) return
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  const endAt = startAt + duration

  oscillator.type = 'sine'
  oscillator.frequency.setValueAtTime(frequency, startAt)
  oscillator.frequency.exponentialRampToValueAtTime(frequency * 1.01, endAt)
  gain.gain.setValueAtTime(0.0001, startAt)
  gain.gain.exponentialRampToValueAtTime(volume, startAt + 0.018)
  gain.gain.exponentialRampToValueAtTime(0.0001, endAt)
  oscillator.connect(gain)
  gain.connect(masterGain)
  oscillator.start(startAt)
  oscillator.stop(endAt)
}

function playWin(context: AudioContext) {
  const startAt = context.currentTime + 0.24
  const notes = [523.25, 659.25, 783.99, 1_046.5]
  notes.forEach((frequency, index) => {
    scheduleTone(context, startAt + index * 0.085, index === notes.length - 1 ? 0.34 : 0.2, frequency, 0.16)
  })
}

function playLoss(context: AudioContext) {
  const startAt = context.currentTime + 0.24
  const notes = [392, 329.63, 261.63]
  notes.forEach((frequency, index) => {
    scheduleTone(context, startAt + index * 0.13, index === notes.length - 1 ? 0.34 : 0.24, frequency, 0.11)
  })
}

export function prepareGameAudio() {
  const context = getAudioContext()
  if (context?.state === 'suspended') void context.resume()
}

export function playStoneSound(symbol: Symbol) {
  const context = getAudioContext()
  if (!context) return
  const play = () => symbol === 'X' ? playX(context) : playO(context)
  if (context.state === 'suspended') void context.resume().then(play)
  else play()
}

export function playResultSound(didWin: boolean) {
  const context = getAudioContext()
  if (!context) return
  const play = () => didWin ? playWin(context) : playLoss(context)
  if (context.state === 'suspended') void context.resume().then(play)
  else play()
}
