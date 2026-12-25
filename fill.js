// The rules: which cats fit where, and how to fill a box.
import long from 'pawkit/long.json'
export const shapes=long.shapes
const turned=([x,y],r)=>{for(let i=0;i<r;i++)[x,y]=[-y,x];return [x,y]}
// The squares of a cat, the head first, moved to the corner. It is mirrored
// first and then turned `r` quarters to the right.
export function squares(shape,flip,r){
  const list=shapes[shape].map(([x,y])=>turned([flip?-x:x,y],(r%4+4)%4))
  const left=Math.min(...list.map(p=>p[0])),top=Math.min(...list.map(p=>p[1]))
  return list.map(([x,y])=>[x-left,y-top])
}
const same=list=>list.map(p=>p.join()).sort().join(' ')
// A box knows its free squares by number. A set of squares is two integers.
export function box(rows){
  const at=new Map
  rows.forEach((row,y)=>[...row].forEach((c,x)=>c==='X'&&at.set(x+','+y,at.size)))
  const squares=[...at.keys()].map(k=>k.split(',').map(Number))
  const near=squares.map(([x,y])=>[[x+1,y],[x-1,y],[x,y+1],[x,y-1]].map(p=>at.get(p.join())).filter(i=>i!==undefined))
  return {at,squares,near,size:at.size}
}
const pair=list=>{let a=0,b=0;for(const i of list)i<31?a|=1<<i:b|=1<<i-31;return [a,b]}
export const inside=(room,list)=>{
  const found=list.map(p=>room.at.get(p.join()))
  return found.every(i=>i!==undefined)?found:null
}
// Every way to lay a cat into the empty box.
export function ways(room,cat,turn){
  const out=[],seen=new Set
  for(let r=0;r<4;r++){
    const way=turn?r:cat.r
    const list=squares(cat.shape,cat.flip,way),key=same(list)
    if(!seen.has(key)){
      seen.add(key)
      for(const [x,y] of room.squares){
        const found=inside(room,list.map(([a,b])=>[a+x-list[0][0],b+y-list[0][1]]))
        if(found){const [a,b]=pair(found);out.push({a,b,on:found,r:way,x:x-list[0][0],y:y-list[0][1]})}
      }
    }
    if(!turn)break
  }
  return out
}
// Fill what is left. `put` holds the way of every cat that already lies there.
// Calls `found` with a way for every cat until it returns true.
export function solve(room,all,put,found,most=3e5){
  const now=[...put];let a=0,b=0,left=most
  for(const way of now)if(way){a|=way.a;b|=way.b}
  const go=()=>{
    if(--left<0)return true
    // The square with the fewest choices first.
    let best=null
    for(let i=0;i<room.size;i++){
      if(i<31?a&1<<i:b&1<<i-31)continue
      const list=[]
      for(let k=0;k<all.length;k++)if(!now[k])for(const way of all[k])if(!(way.a&a)&&!(way.b&b)&&(i<31?way.a&1<<i:way.b&1<<i-31))list.push([k,way])
      if(!best||list.length<best.length)best=list
      if(best.length<2)break
    }
    if(!best)return found(now)
    for(const [k,way] of best){
      now[k]=way;a|=way.a;b|=way.b
      const stop=go()
      now[k]=null;a^=way.a;b^=way.b
      if(stop)return true
    }
    return false
  }
  go()
  return left>=0
}
export function answer(room,all,put=all.map(()=>null)){
  let out=null
  solve(room,all,put,now=>{out=[...now];return true})
  return out
}
// The next cat to lay down for a player who asks. Keeps as many cats as
// possible: `order` lists those that lie there, the latest last.
export function advise(room,all,put,order){
  const kept=[...put]
  for(let k=order.length;k>=0;k--){
    const out=answer(room,all,kept)
    if(out){
      const open=out.map((way,i)=>kept[i]?-1:i).filter(i=>i>=0)
      if(!open.length)return null
      // The largest one helps the most.
      const next=open.sort((i,j)=>out[j].on.length-out[i].on.length)[0]
      return {cat:next,way:out[next],wrong:order.slice(k)}
    }
    if(k)kept[order[k-1]]=null
  }
  return null
}
