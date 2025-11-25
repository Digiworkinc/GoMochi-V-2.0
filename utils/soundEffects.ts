
export const playSystemSound = (type: 'startup' | 'shutdown') => {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new AudioContextClass();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;

    if (type === 'startup') {
      // Startup: Rising pitch with harmonic overtones (Sci-Fi Boot)
      osc.type = 'sawtooth';
      
      // Frequency sweep: Low to High
      osc.frequency.setValueAtTime(100, now);
      osc.frequency.exponentialRampToValueAtTime(2000, now + 0.8);
      
      // Volume envelope: Fade in -> Sustain -> Fade out
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.1, now + 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);

      osc.start(now);
      osc.stop(now + 0.8);

      // Add a secondary sine wave for "hum"
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.frequency.setValueAtTime(200, now);
      osc2.frequency.linearRampToValueAtTime(600, now + 1);
      gain2.gain.setValueAtTime(0, now);
      gain2.gain.linearRampToValueAtTime(0.2, now + 0.1);
      gain2.gain.linearRampToValueAtTime(0, now + 1.2);
      osc2.start(now);
      osc2.stop(now + 1.2);

    } else {
      // Shutdown: Falling pitch (Power Down)
      osc.type = 'triangle';
      
      // Frequency sweep: High to Low
      osc.frequency.setValueAtTime(800, now);
      osc.frequency.exponentialRampToValueAtTime(50, now + 0.8);
      
      // Volume envelope
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);

      osc.start(now);
      osc.stop(now + 0.8);
    }
  } catch (e) {
    console.error("Audio effect error", e);
  }
};

export const playBatteryTone = (step: number) => {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new AudioContextClass();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    
    // LOW OCTAVE FREQUENCIES (Deep Bass / Heavy Mech)
    // Starting from A2 (110Hz) climbing up in a Major chord
    // 110, 138(C#), 164(E), 220(A), 277(C#)
    const freqs = [110, 138, 165, 220, 277]; 
    const freq = freqs[Math.min(step, freqs.length - 1)];

    // Use Sawtooth for a "buzzy/heavy" mechanical feel (better than square for bass)
    osc.type = 'sawtooth'; 
    osc.frequency.setValueAtTime(freq, now);
    
    // Envelope
    gain.gain.setValueAtTime(0, now);
    // Increased volume slightly (0.15) because low frequencies are harder to hear
    gain.gain.linearRampToValueAtTime(0.15, now + 0.1); 
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7); // Longer decay for bass resonance

    osc.start(now);
    osc.stop(now + 0.7);

  } catch (e) {
    console.error("Battery sound error", e);
  }
};
