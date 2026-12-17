import common from './shaders/common.glsl?raw';
import world from './shaders/world.frag.glsl?raw';
import ink from './shaders/ink.frag.glsl?raw';
import compose from './shaders/compose.frag.glsl?raw';

const head = 'precision highp float;\n' + common + '\n';

export const vertex = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
export const worldFrag = head + world;
export const inkFrag = head + ink;
export const composeFrag = head + compose;
