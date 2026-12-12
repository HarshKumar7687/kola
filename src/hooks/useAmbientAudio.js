import { useEffect, useRef, useState } from 'react';

/**
 * Synthesizes gentle ambient soundscapes locally using Web Audio API
 * so there are zero external audio asset dependencies or CORS/network failures.
 */
export function useAmbientAudio() {
  const [activeTrack, setActiveTrack] = useState('none');
  const [volume, setVolume] = useState(0.25);

  const ctxRef = useRef(null);
  const masterGainRef = useRef(null);
  const cleanupRef = useRef(null);

  useEffect(() => {
    if (masterGainRef.current && ctxRef.current) {
      masterGainRef.current.gain.setTargetAtTime(
        activeTrack === 'none' ? 0 : volume,
        ctxRef.current.currentTime,
        0.15
      );
    }
  }, [volume, activeTrack]);

  useEffect(() => {
    if (cleanupRef.current) {
      cleanupRef.current();
      cleanupRef.current = null;
    }

    if (activeTrack === 'none') {
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!ctxRef.current) {
      ctxRef.current = new AudioCtx();
    }
    const ctx = ctxRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const masterGain = ctx.createGain();
    masterGain.gain.value = volume;
    masterGain.connect(ctx.destination);
    masterGainRef.current = masterGain;

    const nodesToDisconnect = [masterGain];
    const intervals = [];
    let sourceNode = null;
    const oscillators = [];

    if (activeTrack === 'rain' || activeTrack === 'brown-noise' || activeTrack === 'cafe') {
      const bufferSize = ctx.sampleRate * 3;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        if (activeTrack === 'brown-noise') {
          data[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = data[i];
          data[i] *= 2.8;
        } else if (activeTrack === 'rain') {
          data[i] = (lastOut + 0.08 * white) / 1.08;
          lastOut = data[i];
          data[i] *= 1.6;
        } else {
          data[i] = (lastOut + 0.04 * white) / 1.04;
          lastOut = data[i];
          data[i] *= 2.1;
        }
      }

      sourceNode = ctx.createBufferSource();
      sourceNode.buffer = buffer;
      sourceNode.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = activeTrack === 'rain' ? 'bandpass' : 'lowpass';
      filter.frequency.value = activeTrack === 'rain' ? 950 : activeTrack === 'cafe' ? 420 : 320;
      filter.Q.value = activeTrack === 'rain' ? 0.6 : 0.9;

      sourceNode.connect(filter);
      filter.connect(masterGain);
      sourceNode.start();
      nodesToDisconnect.push(sourceNode, filter);
    } else if (activeTrack === 'lofi') {
      const chords = [
        [220.0, 261.63, 329.63, 392.0], // Am7
        [174.61, 220.0, 261.63, 329.63], // Fmaj7
        [196.0, 246.94, 293.66, 349.23], // G6/7
        [164.81, 196.0, 246.94, 293.66], // Em7
      ];
      let chordIndex = 0;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 620;
      filter.connect(masterGain);
      nodesToDisconnect.push(filter);

      const chordGain = ctx.createGain();
      chordGain.gain.value = 0.14;
      chordGain.connect(filter);
      nodesToDisconnect.push(chordGain);

      chords[0].forEach((freq) => {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        osc.connect(chordGain);
        osc.start();
        oscillators.push(osc);
      });

      const timer = window.setInterval(() => {
        chordIndex = (chordIndex + 1) % chords.length;
        const nextChord = chords[chordIndex];
        oscillators.forEach((osc, idx) => {
          osc.frequency.setTargetAtTime(nextChord[idx], ctx.currentTime, 0.45);
        });
      }, 4200);
      intervals.push(timer);
    }

    cleanupRef.current = () => {
      intervals.forEach((id) => clearInterval(id));
      oscillators.forEach((osc) => {
        try {
          osc.stop();
          osc.disconnect();
        } catch {
          // ignore
        }
      });
      if (sourceNode) {
        try {
          sourceNode.stop();
          sourceNode.disconnect();
        } catch {
          // ignore
        }
      }
      nodesToDisconnect.forEach((n) => {
        try {
          n.disconnect();
        } catch {
          // ignore
        }
      });
    };

    return () => {
      if (cleanupRef.current) {
        cleanupRef.current();
        cleanupRef.current = null;
      }
    };
  }, [activeTrack]);

  return {
    activeTrack,
    setActiveTrack,
    volume,
    setVolume,
  };
}
