import { useFrame } from '@react-three/fiber';
import { audio } from '../audio/AudioManager';
import { awakening } from '../core/awakening';
import { emitFrame } from '../core/frame';
import { opening } from '../core/opening';
import { damp, lerp, seg } from '../core/math';
import { pointer } from '../core/pointer';
import { signals, updateSignals } from '../core/signals';
import { view } from './CameraController';
import { glassEnergy } from './GlassLayers';
import { U } from './gl/uniforms';

let pulse = 0;

/** Advances the shared state once per frame and hands it to the shaders, the page and the sound. */
export function Director({ progress }: { progress: { land: boolean; ready: boolean } }) {
  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 20);
    updateSignals(dt, { ...progress, pace: opening.pace });
    const s = signals;
    if (view.layout) pointer.update(dt, view.layout);

    U.uTime.value = s.time;
    U.uP.value = s.p;
    U.uLight.value = s.light;
    U.uArtifact.value = s.artifact;
    U.uSweep.value = s.sweep;
    U.uTremor.value = s.tremor;
    U.uTouch.value.set(pointer.ax, pointer.ay, pointer.presence);
    U.uFocus.value = lerp(0.1, 1.55, seg(s.p, 0.2, 0.9));
    U.uWarmth.value = 0.5 + 0.5 * Math.sin(s.time * 0.09);
    U.uEnvLift.value = lerp(0.05, 1, seg(s.intro, 0.9, 2.2));

    if (awakening.sinceContact === 0 || awakening.sinceContact < dt * 1.5) U.uContact.value.set(pointer.ax, pointer.ay, 0, 1);
    U.uContact.value.z = awakening.sinceContact;

    // head lifts through the fracture, posture follows a little behind
    const head = seg(s.p, 0.46, 0.92);
    const stand = seg(s.p, 0.52, 0.97);
    U.uPose.value.set(lerp(0.255, -0.015, head) + 0.006 * Math.sin(s.time * 0.42), lerp(0.05, -0.012, stand), s.breath, s.shoulders);

    const front = lerp(-0.12, 1.15, seg(s.p, 0.16, 0.66));
    const lit = 1 + s.contact * 1.5 + s.discovery * 1.4;
    U.uFracture.value.set(front, lit, s.glint >= 0 ? s.glint : s.p > 0.02 && s.p < 0.6 ? (s.time * 0.75) % 1.4 : -1, s.contact * 0.5 + s.discovery * 1.4);
    U.uRipple.value = s.ripple;
    U.uFlow.value += (lerp(1, 0.3, seg(s.p, 0.72, 1)) - U.uFlow.value) * damp(4, dt);
    U.uAwake.value = s.reveal;
    U.uShrink.value = lerp(0.004, 0, seg(s.p, 0.55, 0.85));
    U.uGrow.value = seg(s.p, 0.5, 0.95);

    // cobalt crosses the chrome once as it wakes, then rarely while it stays
    if (s.p >= 0.97 && pulse === 0) pulse = 1;
    if (s.p > 0.7) pulse = s.p < 0.97 ? Math.max(pulse, seg(s.p, 0.7, 0.99)) : (pulse + dt / 5.5) % 2.2;
    else pulse = 0;
    U.uPulse.value = pulse > 1 ? 0 : pulse;

    audio.update(dt, glassEnergy.value);
    emitFrame(dt);
  }, -2);
  return null;
}
