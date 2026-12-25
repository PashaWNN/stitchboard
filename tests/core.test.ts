import { locales, resolveLanguage } from '../src/i18n';
import { colorName } from '../src/i18n/colors';
import { THREAD_COLORS, findColors } from '../src/core/palette';
import { test } from 'node:test';
import { printChart } from '../src/core/printChart';
import { fitViewport, origin, pan, zoom } from '../src/core/viewport';
import assert from 'node:assert/strict';
import { addPaletteColor, colorUseCount, createProject, removePaletteColor, replacePaletteColor, resizeProject, setPaletteSymbol, setStitch, updateHoleDiameter, validateProject } from '../src/core/model';
import { getHoles, lineAtPoint, makeTemplate } from '../src/core/geometry';
import { exportDxf } from '../src/core/dxf';
import { createReferenceWarp, inferGridSizeFromOneCell } from '../src/core/reference';

test('adjacent crosses share exactly two holes',()=>{
  let p=createProject();
  p={...p,width:4,height:3};
  p=setStitch(p,0,0,{type:'full',color:'DMC:310'});
  p=setStitch(p,1,0,{type:'full',color:'DMC:310'});
  const holes=getHoles(p);
  assert.equal(holes.length,6);
  assert.deepEqual(holes.map(h=>[h.x,h.y]),[[0,0],[3,0],[6,0],[0,3],[3,3],[6,3]]);
});

test('half stitch and thin line require only their endpoints',()=>{
  let p={...createProject(),width:5,height:5};
  p=setStitch(p,0,0,{type:'halfDown',color:'DMC:310'});
  p={...p,lines:[{x1:1,y1:1,x2:4,y2:4,color:'DMC:310'}]};
  assert.equal(getHoles(p).length,3);
});

test('hole diameter updates linked offset and radius but preserves manual offset',()=>{
  let p=createProject();
  assert.equal(p.template.outlineOffsetMm,3.8);
  p={...p,template:{...p.template,outlineOffsetMode:'manual',outlineOffsetMm:5}};
  p=updateHoleDiameter(p,2);
  assert.equal(p.template.outlineOffsetMm,5);
  assert.equal(p.template.cornerRadiusMm,4);
});

test('palette replacement updates stitches and line colors',()=>{
  let p=createProject();
  p=addPaletteColor(p,'Anchor:403');
  p=setStitch(p,0,0,{type:'full',color:'DMC:310'});
  p={...p,lines:[{x1:0,y1:0,x2:1,y2:1,color:'DMC:310'}]};
  p=replacePaletteColor(p,'DMC:310','Anchor:403');
  assert.equal(colorUseCount(p,'DMC:310'),0);
  assert.equal(colorUseCount(p,'Anchor:403'),2);
  assert.deepEqual(p.palette,['Anchor:403']);
});

test('document palette always retains a paint color',()=>{
  const initial=createProject();
  assert.deepEqual(removePaletteColor(initial,'DMC:310').palette,['DMC:310']);
  const oldFile={...initial,palette:undefined};
  assert.deepEqual(validateProject(oldFile).palette,['DMC:310']);
});

test('palette symbols can be changed and survive file validation',()=>{
  let p=createProject();p=addPaletteColor(p,'DMC:666');p=setPaletteSymbol(p,'DMC:666','★');
  assert.equal(validateProject(JSON.parse(JSON.stringify(p))).paletteSymbols['DMC:666'],'★');
  p=replacePaletteColor(p,'DMC:666','Anchor:403');
  assert.equal(p.paletteSymbols['Anchor:403'],'★');
  assert.equal(p.paletteSymbols['DMC:666'],undefined);
});

test('four image anchors remove perspective distortion at grid corners',()=>{
  const anchors=[
    {gridX:0,gridY:0,imageX:20,imageY:30},
    {gridX:10,gridY:0,imageX:210,imageY:12},
    {gridX:10,gridY:8,imageX:190,imageY:180},
    {gridX:0,gridY:8,imageX:5,imageY:150},
  ];
  const map=createReferenceWarp(anchors,10,8);
  for(const point of anchors){const result=map(point.gridX,point.gridY);assert.ok(Math.hypot(result.x-point.imageX,result.y-point.imageY)<1e-6);}
});

test('one diagonal cell point infers both dimensions under perspective',()=>{
  const corners=[
    {gridX:0,gridY:0,imageX:20,imageY:30},
    {gridX:10,gridY:0,imageX:210,imageY:12},
    {gridX:10,gridY:8,imageX:190,imageY:180},
    {gridX:0,gridY:8,imageX:5,imageY:150},
  ];
  const oneCell=createReferenceWarp(corners,10,8)(1,1);
  const result=inferGridSizeFromOneCell(corners,oneCell);
  assert.equal(result.columns,10);
  assert.equal(result.rows,8);
  assert.throws(()=>inferGridSizeFromOneCell(corners,{x:-100,y:-100}),/one cell right/);
});

test('extra image anchor corrects a local bend without moving corner anchors',()=>{
  const anchors=[
    {gridX:0,gridY:0,imageX:0,imageY:0},
    {gridX:10,gridY:0,imageX:100,imageY:0},
    {gridX:10,gridY:10,imageX:100,imageY:100},
    {gridX:0,gridY:10,imageX:0,imageY:100},
    {gridX:5,gridY:5,imageX:56,imageY:47},
  ];
  const map=createReferenceWarp(anchors,10,10);
  for(const point of anchors){const result=map(point.gridX,point.gridY);assert.ok(Math.hypot(result.x-point.imageX,result.y-point.imageY)<.05);}
  assert.throws(()=>createReferenceWarp([...anchors,{...anchors[4]}],10,10),/different grid intersection/);
});

test('resizing keeps a saved image aligned to new grid dimensions',()=>{
  const p={...createProject(),width:10,height:8,reference:{dataUrl:'data:image/jpeg;base64,AA==',width:600,height:500,anchors:[
    {gridX:0,gridY:0,imageX:50,imageY:50},
    {gridX:10,gridY:0,imageX:550,imageY:50},
    {gridX:10,gridY:8,imageX:550,imageY:450},
    {gridX:0,gridY:8,imageX:50,imageY:450},
  ]}};
  const resized=resizeProject(p,20,16);
  assert.deepEqual(resized.reference?.anchors.map(point=>[point.gridX,point.gridY]),[[0,0],[20,0],[20,16],[0,16]]);
  assert.equal(validateProject(JSON.parse(JSON.stringify(resized))).width,20);
});

test('DXF has one closed outer path and one circle per required hole',()=>{
  let p={...createProject(),width:4,height:3};
  p=setStitch(p,0,0,{type:'full',color:'DMC:310'});
  p=setStitch(p,1,0,{type:'full',color:'DMC:310'});
  const geometry=makeTemplate(p),dxf=exportDxf(p,geometry);
  assert.equal(geometry.holes.length,6);
  assert.ok(geometry.outline.length>4);
  assert.equal((dxf.match(/\nCIRCLE\n/g)||[]).length,6);
  assert.equal((dxf.match(/\nLWPOLYLINE\n/g)||[]).length,1);
  assert.match(dxf,/\$INSUNITS\n70\n4/);
  assert.match(dxf,/\n70\n1\n10\n/);
});

test('separated stitch groups produce one bridged outer contour',()=>{
  let p={...createProject(),width:12,height:4};
  p=setStitch(p,0,0,{type:'full',color:'DMC:310'});
  p=setStitch(p,10,0,{type:'full',color:'DMC:310'});
  const result=makeTemplate(p);
  assert.equal(result.bridges.length,1);
  assert.equal(result.holes.length,8);
  assert.ok(result.outline.length>4);
});

test('rounded outline has no raster right-angle steps',()=>{
  let p={...createProject(),width:8,height:7};
  for(const [x,y] of [[1,1],[2,1],[2,2],[3,2],[3,3],[4,3]])
    p=setStitch(p,x,y,{type:'full',color:'DMC:310'});
  const outline=makeTemplate(p).outline;
  let largestTurn=0;
  for(let i=0;i<outline.length;i++){
    const a=outline[(i-1+outline.length)%outline.length],b=outline[i],c=outline[(i+1)%outline.length];
    const ux=b.x-a.x,uy=b.y-a.y,vx=c.x-b.x,vy=c.y-b.y;
    const cosine=(ux*vx+uy*vy)/(Math.hypot(ux,uy)*Math.hypot(vx,vy));
    if(Number.isFinite(cosine))largestTurn=Math.max(largestTurn,Math.acos(Math.max(-1,Math.min(1,cosine))));
  }
  assert.ok(largestTurn<.25,`outline still has a sharp ${largestTurn.toFixed(2)} radian raster step`);
});

test('smoothed outline still rejects holes too close to the cut path',()=>{
  let p={...createProject(),width:3,height:3};
  p=setStitch(p,1,1,{type:'full',color:'DMC:310'});
  p={...p,template:{outlineOffsetMm:.1,cornerRadiusMm:0,outlineOffsetMode:'manual',cornerRadiusMode:'manual'}};
  assert.throws(()=>makeTemplate(p),/hole touches the outer cut path/);
});

test('line hit detection finds line but ignores distant cell points',()=>{
  const lines=[{x1:1,y1:1,x2:4,y2:1,color:'DMC:310'}];
  assert.equal(lineAtPoint(lines,{x:2,y:1.1},.3),0);
  assert.equal(lineAtPoint(lines,{x:2,y:2},.3),-1);
});

test('panning then zooming off-center keeps the same grid point in both panes',()=>{
  const sizes=[{width:391,height:560},{width:392,height:560}];
  const initial=fitViewport({width:90,height:70},sizes[0]);
  const afterPan=pan(initial,-30,45);
  const enlarged=zoom(afterPan,1.8,53,-71);
  for(const size of sizes){
    const position=(view:typeof initial)=>{
      const {ox,oy}=origin(view,size);
      return [ox+31*view.scale,oy+12*view.scale];
    };
    const [x,y]=position(initial),[px,py]=position(afterPan);
    assert.ok(Math.abs(px-x+30)<1e-8&&Math.abs(py-y-45)<1e-8);
    const anchor=(view:typeof initial)=>{
      const {ox,oy}=origin(view,size);
      return [(size.width/2+53-ox)/view.scale,(size.height/2-71-oy)/view.scale];
    };
    anchor(enlarged).forEach((value,i)=>assert.ok(Math.abs(value-anchor(afterPan)[i])<1e-8));
  }
});

test('printed tiles preserve visible stitches once and count line-only colors in the key',()=>{
  const p=createProject();
  p.width=81;p.height=51;
  p.shape={type:'rect',x:0,y:0,width:80*p.pitchMm,height:51*p.pitchMm};
  p.palette.push('Anchor:403','DMC:321');
  p.paletteSymbols['DMC:310']='AB';
  p.stitches={'0,0':{type:'full',color:'DMC:310'},'27,26':{type:'halfUp',color:'DMC:310'},
    '79,50':{type:'halfDown',color:'DMC:310'},'80,50':{type:'full',color:'DMC:321'}};
  p.lines=[{x1:0,y1:0,x2:79,y2:50,color:'Anchor:403'}];
  const chart=printChart(p);
  assert.equal(chart.stitchCount,3);
  assert.deepEqual(chart.key.map(c=>[c.id,c.full,c.half,c.lines]),[['DMC:310',1,2,0],['Anchor:403',0,0,1]]);
  assert.equal(chart.key[0].symbol,'AB');
  assert.equal(chart.tiles.reduce((n,t)=>n+t.width*t.height,0),81*51);
  assert.deepEqual(chart.tiles.flatMap(t=>t.cells.map(c=>{
    assert.ok(c.x>=t.x&&c.x<t.x+t.width&&c.y>=t.y&&c.y<t.y+t.height);
    return [c.x,c.y];
  })),[[0,0],[27,26],[79,50]]);
});

test('automatic language follows browser preferences in order and respects overrides',()=>{
  assert.equal(resolveLanguage('auto',['fr','ru-RU','en']),'ru');
  assert.equal(resolveLanguage('auto',['en-GB','ru']),'en');
  assert.equal(resolveLanguage('auto',['de']),'en');
  assert.equal(resolveLanguage('auto',[]),'en');
  assert.equal(resolveLanguage('ru',['en-US']),'ru');
  assert.equal(resolveLanguage('en',['ru']),'en');
});

test('Russian numbers and stitch plural forms',()=>{
  assert.equal(locales.ru.format(1.8),'1,8');
  assert.deepEqual([1,2,5,11,21].map(n=>locales.ru.count(n,'stitch')),
    ['1 стежок','2 стежка','5 стежков','11 стежков','21 стежок']);
});

test('all catalog colors have Russian names and remain searchable by English name or code',()=>{
  const translate=(name:string)=>colorName(name,'ru');
  assert.deepEqual([...new Set(THREAD_COLORS.filter(c=>translate(c.name)===c.name).map(c=>c.name))],[]);
  for(const query of ['черный','Чёрный','black','310']){
    assert.ok(findColors('DMC',query,translate).some(c=>c.code==='310'),query);
  }
});

test('new projects inherit custom template defaults, keeping automatic values linked and independent',()=>{
  const defaults={pitchMm:4,holeDiameterMm:2,template:{
    outlineOffsetMm:6,outlineOffsetMode:'manual',cornerRadiusMode:'linked',cornerRadiusMm:3.8,
  }} as const;
  const first=createProject(defaults);
  assert.deepEqual(first.template,{...defaults.template,cornerRadiusMm:4});
  const changed=updateHoleDiameter(first,2.5);
  assert.equal(changed.template.outlineOffsetMm,6);
  assert.equal(changed.template.cornerRadiusMm,4.5);
  assert.equal(createProject(defaults).template.cornerRadiusMm,4);
  assert.equal(createProject({pitchMm:3,holeDiameterMm:1.8}).template.outlineOffsetMm,3.8);
});

test('manual zero corner radius and linked offset are independent',()=>{
  const p=createProject({pitchMm:3,holeDiameterMm:1.8,template:{
    outlineOffsetMm:5,outlineOffsetMode:'linked',cornerRadiusMode:'manual',cornerRadiusMm:0,
  }});
  const changed=updateHoleDiameter(p,2);
  assert.equal(changed.template.outlineOffsetMm,4);
  assert.equal(changed.template.cornerRadiusMm,0);
});
