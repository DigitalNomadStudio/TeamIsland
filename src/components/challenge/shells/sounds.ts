/**
 * The beach out loud: waves, a spade in sand and a drum. Made on the phone, so there's nothing
 * to download. Started from a tap, which is the only time a phone lets a page make a noise, and
 * everything here works the same with the sound off.
 */
export interface BeachSounds {
  dig: () => void;
  crack: () => void;
  drum: () => void;
  stop: () => void;
}

export function startBeachSounds(): BeachSounds | null {
  if (typeof AudioContext === "undefined") return null;
  const audio = new AudioContext();

  // Two seconds of hiss. Waves, sand and cracking shell are all this, filtered.
  const hiss = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
  const samples = hiss.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  function noise(filter: BiquadFilterType, pitch: number, loud: number, seconds: number, after = 0) {
    const at = audio.currentTime + after;
    const source = new AudioBufferSourceNode(audio, { buffer: hiss });
    const shape = new BiquadFilterNode(audio, { type: filter, frequency: pitch });
    const volume = new GainNode(audio, { gain: 0 });
    volume.gain.setValueAtTime(loud, at);
    volume.gain.exponentialRampToValueAtTime(0.001, at + seconds);
    source.connect(shape).connect(volume).connect(audio.destination);
    source.start(at);
    source.stop(at + seconds);
  }

  const waves = new AudioBufferSourceNode(audio, { buffer: hiss, loop: true });
  const waveShape = new BiquadFilterNode(audio, { type: "lowpass", frequency: 420 });
  const waveVolume = new GainNode(audio, { gain: 0.05 });
  // In and out, about every seven seconds.
  const tide = new OscillatorNode(audio, { frequency: 0.14 });
  tide.connect(new GainNode(audio, { gain: 0.035 })).connect(waveVolume.gain);
  waves.connect(waveShape).connect(waveVolume).connect(audio.destination);
  waves.start();
  tide.start();

  return {
    dig() {
      noise("bandpass", 1500, 0.3, 0.16);
      noise("bandpass", 1100, 0.35, 0.22, 0.2);
    },
    crack() {
      noise("highpass", 2600, 0.35, 0.07);
      noise("highpass", 1800, 0.25, 0.09, 0.06);
    },
    drum() {
      const at = audio.currentTime;
      const skin = new OscillatorNode(audio, { frequency: 130 });
      const volume = new GainNode(audio, { gain: 0.8 });
      skin.frequency.exponentialRampToValueAtTime(45, at + 0.3);
      volume.gain.exponentialRampToValueAtTime(0.001, at + 0.9);
      skin.connect(volume).connect(audio.destination);
      skin.start(at);
      skin.stop(at + 0.9);
    },
    stop() {
      void audio.close();
    },
  };
}
