// npm run design -- [first] [last]: finds the cats for the boxes of `shapes.js`.
// Every candidate is played by a player who takes the tightest square, tries any
// cat that fits and leaves no hole that nobody can fill. How often that works
// out tells how hard a box is. The candidate closest to `ramp.js` is kept.
import fs from 'fs'
import {boxes} from './shapes.js'
import {goal,turns,small} from './ramp.js'
import {box,ways,shapes,squares,solve} from './fill.js'
let seed=1
const random=()=>{seed=seed*48271%2147483647;return seed/2147483647}
const pick=list=>list[Math.floor(random()*list.length)]
const norm=list=>{const x=Math.min(...list.map(p=>p[0])),y=Math.min(...list.map(p=>p[1]));return list.map(p=>(p[0]-x)+','+(p[1]-y)).sort().join(' ')}
// Any group of squares -> shape, mirrored, turned.
const known=new Map
for(const shape in shapes)for(const flip of [0,1])for(let r=0;r<4;r++){
  const key=squares(shape,flip,r).map(p=>p.join()).sort().join(' ')
  if(!known.has(key))known.set(key,[])
  known.get(key).push([shape,flip,r])
}
function split(room,n){
  const free=new Set(room.squares.keys()),out=[]
  while(free.size){
    const first=[...free].sort((i,j)=>room.near[i].filter(q=>free.has(q)).length-room.near[j].filter(q=>free.has(q)).length)[0]
    const size=pick(small(n)?[2,3,3,4,4,4,5]:[3,4,4,4,5,5,5]),list=[first];free.delete(first)
    while(list.length<size){
      const edge=[...new Set(list.flatMap(i=>room.near[i]))].filter(i=>free.has(i))
      if(!edge.length)break
      const next=pick(edge);list.push(next);free.delete(next)
    }
    out.push(list)
  }
  return out
}
export function chance(room,all,times){
  const sizes=all.map(list=>list[0].on.length);let won=0
  for(let t=0;t<times;t++){
    const used=all.map(()=>false),full=new Uint8Array(room.size);let left=room.size
    while(left){
      let best=null
      for(let i=0;i<room.size;i++)if(!full[i]){
        const list=[]
        for(let k=0;k<all.length;k++)if(!used[k])for(const way of all[k])if(way.on.includes(i)&&way.on.every(q=>!full[q]))list.push([k,way])
        if(!best||list.length<best.length)best=list
        if(!best.length)break
      }
      let done=false
      while(best.length&&!done){
        const at=Math.floor(random()*best.length),[k,way]=best.splice(at,1)[0]
        for(const q of way.on)full[q]=1
        used[k]=true
        if(fits(room,full,sizes.filter((_,i)=>!used[i]))){done=true;left-=way.on.length}
        else{for(const q of way.on)full[q]=0;used[k]=false}
      }
      if(!done)break
    }
    if(!left)won++
  }
  return won/times
}
// Can the cats that are left add up to every separate hole?
function fits(room,full,sizes){
  const seen=Uint8Array.from(full);let sums=1n
  for(const s of sizes)sums|=sums<<BigInt(s)
  for(let i=0;i<room.size;i++)if(!seen[i]){
    const todo=[i];let n=0;seen[i]=1
    while(todo.length){n++;for(const q of room.near[todo.pop()])if(!seen[q]){seen[q]=1;todo.push(q)}}
    if(!(sums>>BigInt(n)&1n))return false
  }
  return true
}
function design(n,time){
  seed=n*7919+13
  const room=box(boxes[n].rows),want=goal(n),end=Date.now()+time;let best=null,tried=0
  while(Date.now()<end){
    const groups=split(room,n)
    if(groups.length>9)continue
    const cats=groups.map(list=>{const cells=list.map(i=>room.squares[i]),[shape,flip,r]=pick(known.get(norm(cells)));return {shape,flip,r,x:Math.min(...cells.map(p=>p[0])),y:Math.min(...cells.map(p=>p[1]))}})
    const tally={};for(const c of cats)tally[c.shape]=(tally[c.shape]||0)+1
    // Twins are dull, so are many kittens and bars.
    const dull=Object.entries(tally).reduce((s,[k,v])=>s+(v-1)*(k==='o1'?.15:.5),0)+(tally.o1||0)*.35+((tally.i4||0)+(tally.i5||0)>1?.4:0)
    if(best&&dull*.6>best.score)continue
    const all=cats.map(cat=>ways(room,cat,turns(n)));tried++
    let p=chance(room,all,24)
    const off=q=>Math.abs(Math.log2(Math.max(q,.002)/want))
    if(best&&off(Math.max(p,.02))>3)continue
    p=chance(room,all,220)
    const score=off(p)+dull*.6
    if(!best||score<best.score)best={score,cats,p,all}
    if(best.score<.12)break
  }
  let count=0;solve(room,best.all,best.all.map(()=>null),()=>++count>=60)
  const start=best.cats.map((c,i)=>turns(n)&&c.shape!=='o1'?(c.r+1+(i*5+n)%3)%4:c.r)
  console.error(n+1,boxes[n].name[0],'cats',best.cats.length,'goal',want.toFixed(3),'chance',best.p.toFixed(3),'fillings',count,'tried',tried)
  return {n,cats:best.cats.map((c,i)=>[c.shape,c.flip,c.r,c.x,c.y,start[i]])}
}
if(process.argv[1].endsWith('design.js')||process.env.DESIGN){
  // One line for `levels.json` per box.
  const a=+process.argv[2]||1,b=+process.argv[3]||a
  for(let n=a-1;n<b;n++)console.log(JSON.stringify(design(n,+process.env.TIME||5000)))
}
