export const tau = 2 * Math.PI;
export const rad = Math.PI / 180;
export const wrap = (number, limit) => ((number % limit) + limit) % limit;
export const clamp = (number, min, max) => Math.max(min, Math.min(max, number));
export const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
export const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
export const unit = vector => {const length = Math.hypot(...vector); return vector.map(value => value / length);};
export const angle = (a, b) => Math.acos(clamp(dot(a, b), -1, 1));
export const alt = direction => Math.asin(clamp(direction[2], -1, 1));
export const az = direction => wrap(Math.atan2(direction[0], direction[1]), tau);
export const point = (bearing, altitude) => [Math.sin(bearing)*Math.cos(altitude), Math.cos(bearing)*Math.cos(altitude), Math.sin(altitude)];
export const smooth = (a,b,value) => {
  const x=clamp((value-a)/(b-a),0,1);
  return x*x*(3-2*x);
};
export const mix = (a,b,f) => a+(b-a)*f;
export const hash = (x,y) => {
  let value = Math.imul(x,374761393)+Math.imul(y,668265263);
  value = Math.imul(value ^ value>>>13,1274126177);
  return ((value ^ value>>>16)>>>0)/4294967296;
};
export function noise(x,y) {
  const i=Math.floor(x), j=Math.floor(y);
  const u=x-i, v=y-j;
  const a=u*u*(3-2*u), b=v*v*(3-2*v);
  return mix(mix(hash(i,j),hash(i+1,j),a),mix(hash(i,j+1),hash(i+1,j+1),a),b);
}
export function cloud(x,y) {
  return .59*noise(x,y)+.27*noise(x*2.07,y*2.07)+.10*noise(x*4.15,y*4.15)+.04*noise(x*8.2,y*8.2);
}
