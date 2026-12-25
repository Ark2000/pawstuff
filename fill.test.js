// Plays every box without a browser: the known way fits, and the helper fills
// the box from nothing and after cats were stuffed in at random.
import assert from 'node:assert/strict'
import {levels,things} from './levels.js'
import {turns} from './ramp.js'
import {box,squares,inside,ways,advise} from './fill.js'
import tiles from 'pawkit/tiles.json'
assert.equal(levels.length,70)
let slowest=0,moved=0,asked=0
levels.forEach((level,n)=>{
  const room=box(level.rows),taken=new Set,name='level '+(n+1)
  assert.equal(level.place,5+Math.floor(n/10),name)
  assert(new Set(level.rows.map(r=>r.length)).size===1,name)
  for(const c of new Set(level.rows.join('')))assert('X.'.includes(c)||tiles.gallery.includes(things[c]),name+' '+c)
  for(const cat of level.cats){
    const list=inside(room,squares(cat.shape,cat.flip,cat.r).map(([x,y])=>[x+cat.x,y+cat.y]))
    assert(list&&list.every(q=>!taken.has(q)),name);list.forEach(q=>taken.add(q))
    if(!turns(n))assert.equal(cat.start,cat.r,name)
  }
  assert.equal(taken.size,room.size,name)
  // Cats as the player finds them.
  const cats=level.cats.map(c=>({...c,r:c.start})),all=cats.map(cat=>ways(room,cat,true))
  for(let round=0;round<6;round++){
    const put=cats.map(()=>null),order=[],free=new Set(room.squares.keys())
    if(round)for(const i of cats.keys()){
      const fits=all[i].filter(way=>way.on.every(q=>free.has(q)))
      if(!fits.length||Math.random()<.3)continue
      put[i]=fits[Math.floor(Math.random()*fits.length)];put[i].on.forEach(q=>free.delete(q));order.push(i)
    }
    for(let step=0;put.some(p=>!p);step++){
      assert(step<=cats.length*2,name+' goes in circles')
      const at=performance.now(),found=advise(room,all,put,order),took=performance.now()-at
      slowest=Math.max(slowest,took);asked++
      assert(found,name+' has no advice')
      for(const i of found.wrong){put[i]=null;order.splice(order.indexOf(i),1);moved++}
      assert(!put[found.cat],name);put[found.cat]=found.way;order.push(found.cat)
      const on=put.flatMap(p=>p?p.on:[]);assert.equal(new Set(on).size,on.length,name+' overlaps')
    }
    assert.equal(put.reduce((s,p)=>s+p.on.length,0),room.size,name)
  }
})
console.log('70 boxes, '+asked+' pieces of advice, '+moved+' cats moved out, slowest '+slowest.toFixed(0)+' ms')
