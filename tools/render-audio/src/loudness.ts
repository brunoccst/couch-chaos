import { SAMPLE_RATE } from './synth.ts';

/** K-weighting from ITU-R BS.1770, as two biquads worked out for our sample rate. */
function biquad(b: [number, number, number], a: [number, number]) {
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  return (x: number) => {
    const y = b[0] * x + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    return y;
  };
}

function shelf() {
  const k = Math.tan((Math.PI * 1681.9744509555319) / SAMPLE_RATE);
  const q = 0.7071752369554193;
  const gain = 10 ** (3.999843853973347 / 20);
  const vb = gain ** 0.4996667741545416;
  const a0 = 1 + k / q + k * k;
  return biquad(
    [
      (gain + (vb * k) / q + k * k) / a0,
      (2 * (k * k - gain)) / a0,
      (gain - (vb * k) / q + k * k) / a0,
    ],
    [(2 * (k * k - 1)) / a0, (1 - k / q + k * k) / a0],
  );
}

function highpass() {
  const k = Math.tan((Math.PI * 38.13547087602444) / SAMPLE_RATE);
  const q = 0.5003270373238773;
  const a0 = 1 + k / q + k * k;
  return biquad([1, -2, 1], [(2 * (k * k - 1)) / a0, (1 - k / q + k * k) / a0]);
}

/** Integrated loudness in LUFS. */
export function loudness(channels: Float32Array[]): number {
  const weighted = channels.map((channel) => {
    const first = shelf();
    const second = highpass();
    return channel.map((sample) => second(first(sample)));
  });
  const block = Math.round(SAMPLE_RATE * 0.4);
  const hop = Math.round(SAMPLE_RATE * 0.1);
  const powers: number[] = [];
  const length = weighted[0]!.length;
  for (let start = 0; start === 0 || start + block <= length; start += hop) {
    let power = 0;
    for (const channel of weighted) {
      let sum = 0;
      for (let i = start; i < Math.min(start + block, length); i++) sum += channel[i]! ** 2;
      power += sum / Math.min(block, length);
    }
    powers.push(power);
  }
  const level = (power: number) => -0.691 + 10 * Math.log10(power);
  const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
  const audible = powers.filter((power) => level(power) > -70);
  const gate = level(mean(audible)) - 10;
  return level(mean(audible.filter((power) => level(power) > gate)));
}

export function peak(channels: Float32Array[]): number {
  let max = 0;
  for (const channel of channels) for (const value of channel) max = Math.max(max, Math.abs(value));
  return max;
}
