import type { TerrainProfile } from '../core/visual-analysis.ts';

export function drawProfile(canvas: HTMLCanvasElement, profile: TerrainProfile, verticalUnit: string | null): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.max(320, canvas.clientWidth), height = Math.max(90, canvas.clientHeight);
  canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d'); if (!ctx) return;
  ctx.scale(dpr, dpr); ctx.clearRect(0, 0, width, height);
  const valid = profile.samples.filter(s => s.elevation !== null);
  if (valid.length < 2) { ctx.fillStyle = '#aaa'; ctx.fillText('Profile crosses NoData; select another line.', 12, 22); return; }
  const min = Math.min(...valid.map(s => s.elevation!)), max = Math.max(...valid.map(s => s.elevation!));
  const range = Math.max(max-min, 1), left = 38, right = width-12, top = 10, bottom = height-22;
  ctx.strokeStyle = 'rgba(215,182,110,.22)'; ctx.lineWidth = 1;
  for (let i=0;i<4;i++) { const y=top+(bottom-top)*i/3; ctx.beginPath(); ctx.moveTo(left,y); ctx.lineTo(right,y); ctx.stroke(); }
  ctx.strokeStyle = '#d7b66e'; ctx.lineWidth = 2; ctx.beginPath(); let opened=false;
  for (const p of profile.samples) {
    if (p.elevation === null) { opened=false; continue; }
    const x=left+(right-left)*p.distanceMeters/Math.max(profile.distance,1e-9), y=bottom-(bottom-top)*(p.elevation-min)/range;
    if (opened) ctx.lineTo(x,y); else { ctx.moveTo(x,y); opened=true; }
  }
  ctx.stroke(); ctx.fillStyle='#acaeaa'; ctx.font='10px system-ui';
  const vu=verticalUnit??'unit unknown',du=profile.distanceUnit??'unit unknown';
  ctx.fillText(`${min.toFixed(1)} ${vu}`,2,bottom); ctx.fillText(`${max.toFixed(1)} ${vu}`,2,top+5);
  ctx.fillText(`0 ${du}`,left,height-5); ctx.fillText(`${profile.distance.toFixed(1)} ${du}`,Math.max(left,right-72),height-5);
}
