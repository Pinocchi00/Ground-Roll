/** Encode les .wav en AAC avec le Chrome installé, lisible par tous les téléphones.
 * Usage : node encoder.mjs <playwright-core> <dossier des .wav> <dossier de sortie> */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, parse, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const [pw, de, vers] = process.argv.slice(2);
const { chromium } = await import(pathToFileURL(resolve(pw, 'index.mjs')).href);
const b = await chromium.launch({ channel: 'chrome', headless: true }), p = await b.newPage();
await p.goto(pathToFileURL(resolve('index.html')).href);
let total = 0;
for (const f of readdirSync(de).filter((x) => x.endsWith('.wav')).sort()) {
  const r = await p.evaluate(async (s) => {
    const u = Uint8Array.from(atob(s), (c) => c.charCodeAt(0)), x = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(u.buffer), pcm = x.getChannelData(0);
    const config = { codec: 'mp4a.40.2', sampleRate: 44100, numberOfChannels: 1, bitrate: 96000, aac: { format: 'adts' } };
    if (!(await AudioEncoder.isConfigSupported(config)).supported) throw new Error('AAC indisponible');
    const bouts = [];
    const e = new AudioEncoder({ output: (c) => { const o = new Uint8Array(c.byteLength); c.copyTo(o); bouts.push(o); }, error: (err) => { throw err; } });
    e.configure(config);
    e.encode(new AudioData({ format: 'f32', sampleRate: 44100, numberOfFrames: pcm.length, numberOfChannels: 1, timestamp: 0, data: pcm }));
    await e.flush();
    const tout = new Uint8Array(bouts.reduce((n, o) => n + o.length, 0));
    let i = 0;
    for (const o of bouts) { tout.set(o, i); i += o.length; }
    let t = '';
    for (let k = 0; k < tout.length; k += 32768) t += String.fromCharCode(...tout.subarray(k, k + 32768));
    const y = (await new OfflineAudioContext(1, 1, 44100).decodeAudioData(tout.buffer.slice(0))).getChannelData(0);
    const debut = (z) => { const m = z.reduce((a, v) => Math.max(a, Math.abs(v)), 0); return z.findIndex((v) => Math.abs(v) > m * 0.05); };
    return { t: btoa(t), avant: pcm.length, apres: y.length, retard: debut(y) - debut(pcm) };
  }, readFileSync(join(de, f)).toString('base64'));
  const o = Buffer.from(r.t, 'base64');
  writeFileSync(join(vers, `${parse(f).name}.aac`), o);
  total += o.length;
  console.log(`${parse(f).name} ${(o.length / 1024).toFixed(1)} Ko, ${r.avant} -> ${r.apres}, retard ${r.retard}`);
}
console.log(`total ${(total / 1024).toFixed(0)} Ko`);
await b.close();
