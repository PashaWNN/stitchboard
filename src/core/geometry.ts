import { cellKey, parseCellKey, type Project, type ThinLine } from './model';

export interface Point { x: number; y: number }
export interface Hole extends Point { gx: number; gy: number }
export interface TemplateGeometry { holes: Hole[]; outline: Point[]; bridges: [Point, Point][]; resolutionMm: number }

export function lineAtPoint(lines: ThinLine[], point: Point, tolerance: number): number {
  let closest = -1, distance = tolerance;
  lines.forEach((line,index) => {
    const vx=line.x2-line.x1,vy=line.y2-line.y1;
    const t=Math.max(0,Math.min(1,((point.x-line.x1)*vx+(point.y-line.y1)*vy)/(vx*vx+vy*vy||1)));
    const d=Math.hypot(point.x-line.x1-t*vx,point.y-line.y1-t*vy);
    if(d<distance){distance=d;closest=index;}
  });
  return closest;
}

export function isInsideShape(p: Project, x: number, y: number): boolean {
  const s = p.shape;
  if (s.type === 'none') return true;
  const px = (x + 0.5) * p.pitchMm, py = (y + 0.5) * p.pitchMm;
  if (s.type === 'rect') return px >= s.x && py >= s.y && px <= s.x + s.width && py <= s.y + s.height;
  const dx = (px - s.x - s.width / 2) / (s.width / 2), dy = (py - s.y - s.height / 2) / (s.height / 2);
  return dx * dx + dy * dy <= 1;
}

export function visibleStitches(p: Project) {
  return Object.entries(p.stitches).filter(([key]) => {
    const [x, y] = parseCellKey(key); return isInsideShape(p, x, y);
  });
}

export function visibleLines(p: Project): ThinLine[] {
  return p.lines.filter(line => {
    const x = Math.min(p.width - 1, Math.max(0, Math.floor((line.x1 + line.x2) / 2)));
    const y = Math.min(p.height - 1, Math.max(0, Math.floor((line.y1 + line.y2) / 2)));
    return isInsideShape(p, x, y);
  });
}

export function getHoles(p: Project): Hole[] {
  const holes = new Map<string, Hole>();
  const add = (gx: number, gy: number) => {
    if (gx < 0 || gy < 0 || gx > p.width || gy > p.height) return;
    holes.set(cellKey(gx, gy), { gx, gy, x: gx * p.pitchMm, y: gy * p.pitchMm });
  };
  for (const [key, stitch] of visibleStitches(p)) {
    const [x, y] = parseCellKey(key);
    if (stitch.type === 'full') { add(x, y); add(x + 1, y); add(x, y + 1); add(x + 1, y + 1); }
    else if (stitch.type === 'halfDown') { add(x, y); add(x + 1, y + 1); }
    else { add(x + 1, y); add(x, y + 1); }
  }
  for (const l of visibleLines(p)) { add(l.x1, l.y1); add(l.x2, l.y2); }
  return [...holes.values()].sort((a, b) => a.gy - b.gy || a.gx - b.gx);
}

export function occupiedCells(p: Project): [number, number][] {
  const cells = new Set(visibleStitches(p).map(([key]) => key));
  for (const line of visibleLines(p)) {
    const steps = Math.max(1, Math.max(Math.abs(line.x2 - line.x1), Math.abs(line.y2 - line.y1)) * 8);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const cx = Math.max(0, Math.min(p.width - 1, Math.floor(line.x1 + (line.x2 - line.x1) * t - 1e-8)));
      const cy = Math.max(0, Math.min(p.height - 1, Math.floor(line.y1 + (line.y2 - line.y1) * t - 1e-8)));
      if (isInsideShape(p, cx, cy)) cells.add(cellKey(cx, cy));
    }
  }
  return [...cells].map(parseCellKey);
}

function connectedGroups(cells: [number, number][]): [number, number][][] {
  const remaining = new Map(cells.map(c => [cellKey(...c), c]));
  const result: [number, number][][] = [];
  const directions = [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];
  while (remaining.size) {
    const first = remaining.keys().next().value as string;
    const stack = [first], group: [number, number][] = [];
    remaining.delete(first);
    while (stack.length) {
      const [x,y] = parseCellKey(stack.pop()!); group.push([x,y]);
      for (const [dx,dy] of directions) {
        const key = cellKey(x + dx, y + dy);
        if (remaining.delete(key)) stack.push(key);
      }
    }
    result.push(group);
  }
  return result;
}

function shortestBridges(groups: [number, number][][], pitch: number): [Point, Point][] {
  if (groups.length < 2) return [];
  type Edge = { a: number; b: number; from: [number, number]; to: [number, number]; distance: number };
  const edges: Edge[] = [];
  for (let a=0; a<groups.length; a++) for (let b=a+1; b<groups.length; b++) {
    let best: Edge | undefined;
    for (const from of groups[a]) for (const to of groups[b]) {
      const distance = (from[0]-to[0])**2 + (from[1]-to[1])**2;
      if (!best || distance < best.distance) best = { a,b,from,to,distance };
    }
    edges.push(best!);
  }
  edges.sort((a,b) => a.distance-b.distance || a.a-b.a || a.b-b.b);
  const parent = groups.map((_,i) => i);
  const root = (i: number): number => { while (parent[i] !== i) i = parent[i]; return i; };
  const bridges: [Point, Point][] = [];
  for (const edge of edges) {
    const a = root(edge.a), b = root(edge.b);
    if (a === b) continue;
    parent[b] = a;
    bridges.push([
      { x: (edge.from[0]+.5)*pitch, y: (edge.from[1]+.5)*pitch },
      { x: (edge.to[0]+.5)*pitch, y: (edge.to[1]+.5)*pitch },
    ]);
  }
  return bridges;
}

// Squared Euclidean distance transform. The contour is sampled to 0.18–0.4 mm;
// exported coordinates retain 0.001 mm precision. The preview uses the same path.
function edt1d(f: Float64Array): Float64Array {
  const n=f.length,v=new Int32Array(n),z=new Float64Array(n+1),d=new Float64Array(n);
  let k=0;z[0]=-Infinity;z[1]=Infinity;
  for(let q=1;q<n;q++){
    let s: number;
    do { const vk=v[k];s=((f[q]+q*q)-(f[vk]+vk*vk))/(2*(q-vk));if(s<=z[k])k--;else break; } while(k>=0);
    k++;v[k]=q;z[k]=s;z[k+1]=Infinity;
  }
  k=0;
  for(let q=0;q<n;q++){while(z[k+1]<q)k++;d[q]=(q-v[k])**2+f[v[k]];}
  return d;
}

function dilate(seed: Uint8Array,w:number,h:number,radiusPixels:number): Uint8Array {
  const inf=1e12,temp=new Float64Array(w*h),result=new Uint8Array(w*h);
  for(let x=0;x<w;x++){
    const column=new Float64Array(h);
    for(let y=0;y<h;y++)column[y]=seed[y*w+x]?0:inf;
    const d=edt1d(column);for(let y=0;y<h;y++)temp[y*w+x]=d[y];
  }
  for(let y=0;y<h;y++){
    const d=edt1d(temp.subarray(y*w,(y+1)*w));
    for(let x=0;x<w;x++)if(d[x]<=radiusPixels**2)result[y*w+x]=1;
  }
  return result;
}

function traceOuter(mask: Uint8Array,w:number,h:number): [number,number][] {
  const next=new Map<string,[number,number][]>();
  const add=(a:[number,number],b:[number,number])=>{const k=cellKey(...a);next.set(k,[...(next.get(k)||[]),b]);};
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++)if(mask[y*w+x]){
    if(!mask[(y-1)*w+x])add([x,y],[x+1,y]);
    if(!mask[y*w+x+1])add([x+1,y],[x+1,y+1]);
    if(!mask[(y+1)*w+x])add([x+1,y+1],[x,y+1]);
    if(!mask[y*w+x-1])add([x,y+1],[x,y]);
  }
  const loops:[number,number][][]=[];
  while(next.size){
    const start=next.keys().next().value as string;let at=start;
    const seen=new Set<string>(),loop:[number,number][]=[];
    while(next.has(at)&&!seen.has(at)){
      seen.add(at);loop.push(parseCellKey(at));const options=next.get(at)!;
      const nextPoint=options.pop()!;if(!options.length)next.delete(at);
      at=cellKey(...nextPoint);if(at===start)break;
    }
    if(loop.length>3)loops.push(loop);
  }
  const area=(points:[number,number][])=>Math.abs(points.reduce((n,a,i)=>{const b=points[(i+1)%points.length];return n+a[0]*b[1]-b[0]*a[1];},0));
  loops.sort((a,b)=>area(b)-area(a));return loops[0]||[];
}

function smoothClosedContour(points:[number,number][],sigmaPixels:number):[number,number][]{
  const count=points.length,reach=Math.max(1,Math.ceil(sigmaPixels*2.5));
  const weights=Array.from({length:reach+1},(_,offset)=>Math.exp(-.5*(offset/sigmaPixels)**2));
  const total=weights[0]+2*weights.slice(1).reduce((sum,value)=>sum+value,0);
  return points.map((_,index)=>{
    let x=points[index][0]*weights[0],y=points[index][1]*weights[0];
    for(let offset=1;offset<=reach;offset++){
      const before=points[(index-offset+count)%count],after=points[(index+offset)%count],weight=weights[offset];
      x+=(before[0]+after[0])*weight;y+=(before[1]+after[1])*weight;
    }
    return [x/total,y/total];
  });
}

export function makeTemplate(p: Project): TemplateGeometry {
  const holes=getHoles(p),cells=occupiedCells(p);
  const {outlineOffsetMm: offset,cornerRadiusMm: radius}=p.template;
  if(!cells.length)throw new Error('Add at least one stitch before exporting.');
  if(!(p.pitchMm>0&&p.holeDiameterMm>0&&offset>0&&radius>=0))throw new Error('Physical values must be positive.');
  if(p.holeDiameterMm>=p.pitchMm)throw new Error('Hole diameter must be smaller than hole spacing.');
  if(radius>offset+1e-9)throw new Error('Corner radius cannot exceed outline offset in this version.');
  const resolutionMm=Math.max(.18,Math.min(.4,Math.max(p.width,p.height)*p.pitchMm/2400));
  const pad=offset+radius+p.pitchMm+2,minX=-pad,minY=-pad;
  const w=Math.ceil((p.width*p.pitchMm+2*pad)/resolutionMm)+2;
  const h=Math.ceil((p.height*p.pitchMm+2*pad)/resolutionMm)+2;
  if(w*h>18_000_000)throw new Error('Template preview is too large. Reduce chart size.');
  const seed=new Uint8Array(w*h);
  const put=(x:number,y:number)=>{if(x>=0&&y>=0&&x<w&&y<h)seed[y*w+x]=1;};
  for(const [cx,cy] of cells){
    const x0=Math.floor((cx*p.pitchMm-minX)/resolutionMm),x1=Math.ceil(((cx+1)*p.pitchMm-minX)/resolutionMm);
    const y0=Math.floor((cy*p.pitchMm-minY)/resolutionMm),y1=Math.ceil(((cy+1)*p.pitchMm-minY)/resolutionMm);
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)put(x,y);
  }
  const bridges=shortestBridges(connectedGroups(cells),p.pitchMm);
  for(const [a,b] of bridges){
    const steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/resolutionMm*2));
    for(let i=0;i<=steps;i++){
      const t=i/steps;
      put(Math.round((a.x+(b.x-a.x)*t-minX)/resolutionMm),Math.round((a.y+(b.y-a.y)*t-minY)/resolutionMm));
    }
  }
  let basis=seed;
  const square=Math.round((offset-radius)/resolutionMm);
  if(square>0){
    const expanded=new Uint8Array(w*h);
    // Separable square dilation keeps this O(width × height × radius).
    const horizontal=new Uint8Array(w*h);
    for(let y=0;y<h;y++){
      let count=0;for(let x=0;x<w;x++){
        if(x+square<w)count+=seed[y*w+x+square];
        if(x-square-1>=0)count-=seed[y*w+x-square-1];
        if(count>0)horizontal[y*w+x]=1;
      }
    }
    for(let x=0;x<w;x++){
      let count=0;for(let y=0;y<h;y++){
        if(y+square<h)count+=horizontal[(y+square)*w+x];
        if(y-square-1>=0)count-=horizontal[(y-square-1)*w+x];
        if(count>0)expanded[y*w+x]=1;
      }
    }
    basis=expanded;
  }
  const mask=dilate(basis,w,h,radius/resolutionMm);
  const raw=traceOuter(mask,w,h);
  if(raw.length<4)throw new Error('Could not create a closed outer contour.');
  const smoothingMm=Math.max(resolutionMm*.9,Math.min(radius*.35,p.pitchMm*.5));
  const smoothed=smoothClosedContour(raw,smoothingMm/resolutionMm);
  const outline=smoothed.map(([x,y])=>({x:+(minX+x*resolutionMm).toFixed(3),y:+(minY+y*resolutionMm).toFixed(3)}))
    .filter((point,index,array)=>index===0||point.x!==array[index-1].x||point.y!==array[index-1].y);
  const clearance=p.holeDiameterMm/2+.05,bucketSize=Math.max(2,p.pitchMm),segmentBuckets=new Map<string,number[]>();
  for(let index=0;index<outline.length;index++){
    const a=outline[index],b=outline[(index+1)%outline.length];
    const x0=Math.floor((Math.min(a.x,b.x)-clearance)/bucketSize),x1=Math.floor((Math.max(a.x,b.x)+clearance)/bucketSize);
    const y0=Math.floor((Math.min(a.y,b.y)-clearance)/bucketSize),y1=Math.floor((Math.max(a.y,b.y)+clearance)/bucketSize);
    for(let by=y0;by<=y1;by++)for(let bx=x0;bx<=x1;bx++){
      const key=cellKey(bx,by),indices=segmentBuckets.get(key)??[];indices.push(index);segmentBuckets.set(key,indices);
    }
  }
  for(const hole of holes){
    const candidates=segmentBuckets.get(cellKey(Math.floor(hole.x/bucketSize),Math.floor(hole.y/bucketSize)))??[];
    for(const i of candidates){
      const a=outline[i],b=outline[(i+1)%outline.length],vx=b.x-a.x,vy=b.y-a.y;
      const t=Math.max(0,Math.min(1,((hole.x-a.x)*vx+(hole.y-a.y)*vy)/(vx*vx+vy*vy||1)));
      if(Math.hypot(hole.x-a.x-t*vx,hole.y-a.y-t*vy)<=clearance)
        throw new Error('A hole touches the outer cut path. Increase outline offset.');
    }
  }
  return {holes,outline,bridges,resolutionMm};
}
