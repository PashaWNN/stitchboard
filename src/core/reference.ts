export interface Point { x:number; y:number }
export interface ReferenceAnchor { gridX:number; gridY:number; imageX:number; imageY:number }
export interface ImageReference { dataUrl:string; width:number; height:number; anchors:ReferenceAnchor[] }

function solve(matrix:number[][],values:number[]):number[]{
  const n=values.length,rows=matrix.map((row,i)=>[...row,values[i]]);
  for(let col=0;col<n;col++){
    let pivot=col;
    for(let row=col+1;row<n;row++)if(Math.abs(rows[row][col])>Math.abs(rows[pivot][col]))pivot=row;
    if(Math.abs(rows[pivot][col])<1e-10)throw new Error('Alignment points do not define a usable grid. Move or relabel a point.');
    [rows[col],rows[pivot]]=[rows[pivot],rows[col]];
    const divisor=rows[col][col];
    for(let c=col;c<=n;c++)rows[col][c]/=divisor;
    for(let row=0;row<n;row++)if(row!==col){
      const factor=rows[row][col];
      for(let c=col;c<=n;c++)rows[row][c]-=factor*rows[col][c];
    }
  }
  return rows.map(row=>row[n]);
}

function homography(points:ReferenceAnchor[]):(x:number,y:number)=>Point{
  const matrix:number[][]=[],values:number[]=[];
  for(const p of points.slice(0,4)){
    const {gridX:x,gridY:y,imageX:u,imageY:v}=p;
    matrix.push([x,y,1,0,0,0,-u*x,-u*y]);values.push(u);
    matrix.push([0,0,0,x,y,1,-v*x,-v*y]);values.push(v);
  }
  const [a,b,c,d,e,f,g,h]=solve(matrix,values);
  return (x,y)=>{const denominator=g*x+h*y+1;return {x:(a*x+b*y+c)/denominator,y:(d*x+e*y+f)/denominator};};
}

export interface InferredGridSize { columns:number; rows:number; estimatedColumns:number; estimatedRows:number }
/** The fifth point is one column and one row from the first corner. */
export function inferGridSizeFromOneCell(corners:ReferenceAnchor[],oneCell:Point):InferredGridSize{
  if(corners.length<4)throw new Error('Place the four chart corners first.');
  if(!Number.isFinite(oneCell.x)||!Number.isFinite(oneCell.y))throw new Error('Choose a grid intersection on the image.');
  const normalized:[[number,number],[number,number],[number,number],[number,number]]=[[0,0],[1,0],[1,1],[0,1]];
  const imageToUnit=homography(corners.slice(0,4).map((corner,index)=>({
    gridX:corner.imageX,gridY:corner.imageY,imageX:normalized[index][0],imageY:normalized[index][1],
  })));
  const position=imageToUnit(oneCell.x,oneCell.y);
  const estimatedColumns=1/position.x,estimatedRows=1/position.y;
  if(!Number.isFinite(estimatedColumns)||!Number.isFinite(estimatedRows)||
    estimatedColumns<1.5||estimatedRows<1.5||estimatedColumns>300.5||estimatedRows>300.5)
    throw new Error('Choose the crossing one cell right and one cell down from point 1, inside the chart.');
  return {columns:Math.round(estimatedColumns),rows:Math.round(estimatedRows),estimatedColumns,estimatedRows};
}

const radial=(distanceSquared:number)=>distanceSquared<1e-12?0:distanceSquared*Math.log(distanceSquared);
function correction(points:ReferenceAnchor[],base:(x:number,y:number)=>Point):(x:number,y:number)=>Point{
  const count=points.length,size=count+3;
  const matrix=Array.from({length:size},()=>Array<number>(size).fill(0));
  for(let i=0;i<count;i++){
    for(let j=0;j<count;j++){
      const dx=points[i].gridX-points[j].gridX,dy=points[i].gridY-points[j].gridY;
      matrix[i][j]=radial(dx*dx+dy*dy);
    }
    matrix[i][i]+=1e-8;
    matrix[i][count]=1;matrix[i][count+1]=points[i].gridX;matrix[i][count+2]=points[i].gridY;
    matrix[count][i]=1;matrix[count+1][i]=points[i].gridX;matrix[count+2][i]=points[i].gridY;
  }
  const xResidual=points.map(point=>point.imageX-base(point.gridX,point.gridY).x);
  const yResidual=points.map(point=>point.imageY-base(point.gridX,point.gridY).y);
  const wx=solve(matrix,[...xResidual,0,0,0]),wy=solve(matrix,[...yResidual,0,0,0]);
  return (x,y)=>{
    let dx=wx[count]+wx[count+1]*x+wx[count+2]*y;
    let dy=wy[count]+wy[count+1]*x+wy[count+2]*y;
    for(let i=0;i<count;i++){
      const a=x-points[i].gridX,b=y-points[i].gridY,kernel=radial(a*a+b*b);
      dx+=wx[i]*kernel;dy+=wy[i]*kernel;
    }
    const mapped=base(x,y);return {x:mapped.x+dx,y:mapped.y+dy};
  };
}

export function createReferenceWarp(points:ReferenceAnchor[],width:number,height:number):(x:number,y:number)=>Point{
  if(points.length<4)throw new Error('Choose at least four grid intersections on the image.');
  for(const point of points){
    if(![point.gridX,point.gridY,point.imageX,point.imageY].every(Number.isFinite) ||
      !Number.isInteger(point.gridX)||!Number.isInteger(point.gridY)||
      point.gridX<0||point.gridY<0||point.gridX>width||point.gridY>height)
      throw new Error('Each point needs a valid grid intersection and image position.');
  }
  const keys=new Set(points.map(point=>`${point.gridX},${point.gridY}`));
  if(keys.size!==points.length)throw new Error('Each point must name a different grid intersection.');
  const base=homography(points);
  const map=points.length===4?base:correction(points,base);
  for(const point of points){
    const matched=map(point.gridX,point.gridY);
    if(!Number.isFinite(matched.x)||!Number.isFinite(matched.y)||Math.hypot(matched.x-point.imageX,matched.y-point.imageY)>0.05)
      throw new Error('The point layout cannot be warped reliably. Adjust the alignment points.');
  }
  return map;
}
