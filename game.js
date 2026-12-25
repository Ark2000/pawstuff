import {travel,placeName} from 'pawkit/places.js'
import {sound} from 'pawkit/sound.js'
import {makeFx} from 'pawkit/fx.js'
import {nameOf} from 'pawkit/names.js'
import {reduce} from 'pawkit/motion.js'
import {run} from 'pawkit/clock.js'
import {base} from 'pawkit/base.js'
import tiles from 'pawkit/tiles.json'
import long from 'pawkit/long.json'
import {levels,things} from './levels.js'
import {turns} from './ramp.js'
import {box,squares,shapes,inside,ways,advise} from './fill.js'
import {settings} from './settings.js'
import {say} from './words.js'

const $=q=>document.querySelector(q),key='pawstuff.v1'
const coats=long.coats,PAD=long.pad,EDGE=.42,HEAD=1.42
const stage=$('#stage'),root=$('#cats'),modal=$('dialog')
let save={}
try{save=JSON.parse(localStorage.getItem(key))||{}}catch{}
if(typeof save!=='object')save={}
save.done??={}
save.zh??=navigator.language.startsWith('zh')
function persist(){try{localStorage.setItem(key,JSON.stringify(save))}catch{}}
const t=(zh,en)=>save.zh?zh:en

const fx=makeFx($('#fx'),stage,$('#sky'))
let audio
const {music,labels:panel}=settings(save,persist,t,()=>audio??=sound(save,()=>music?.position()||0))
audio??=sound(save,()=>music.position())
const buzz=pattern=>{if(!save.muted)navigator.vibrate?.(pattern)}
const move=(el,frames,options)=>el.animate(frames,reduce?{duration:1}:options)
const make=(tag,cls,parent)=>{const el=document.createElement(tag);el.className=cls;parent?.append(el);return el}

// `round` changes with every box, so that whatever was still under way for the
// last one can tell that it is over. `order` lists the cats in the box, the
// latest last. `held` is the cat on the finger.
let index=0,level,room,cats=[],order=[],held=null,place,round=0,over=false,busy=false
// A square of the box on the screen, and the middle of the first one.
let unit=50,left=0,top=0,slot=0

const off=cat=>{
  // Squares around the middle of the cat, the head first.
  const list=squares(cat.shape,cat.flip,cat.r),w=Math.max(...list.map(p=>p[0]))/2,h=Math.max(...list.map(p=>p[1]))/2
  return list.map(([x,y])=>[x-w,y-h])
}
const mid=(cat,list)=>{const [x,y]=off(cat)[0];return [left+(list[0][0]-x)*unit,top+(list[0][1]-y)*unit]}
const pan=x=>(x/stage.clientWidth*2-1)*.9
const onPage=(x,y)=>{const r=stage.getBoundingClientRect();return [r.left+x,r.top+y]}

// The box takes as much room as it can, as long as the waiting cats stay large
// enough to pick up. They wait below it, or beside it in a wide window.
function fit(){
  if(!level)return
  // The line of text above the buttons keeps some room of its own.
  const talk=stage.clientHeight>420?34:0
  const W=stage.clientWidth,H=stage.clientHeight-(stage.clientWidth>stage.clientHeight*1.12?0:talk),cols=level.rows[0].length,rows=level.rows.length,n=cats.length
  const wide=W>H*1.12,gap=6,wall=2*EDGE-.1
  // Squares across one place to wait: enough for the longest cat, though very
  // long ones shrink a little.
  const span=Math.min(3.7,Math.max(...cats.map(cat=>cat.span))+.35)
  let best
  for(let u=84;u>=16;u-=.5){
    const w=(cols+wall)*u,h=(rows+wall)*u,aw=wide?W-w-gap*2:Math.min(W,620),ah=wide?H:H-h-gap
    if(w>W||h>H||aw<60||ah<50)continue
    for(let c=1;c<=n;c++){
      const r=Math.ceil(n/c),size=Math.min((aw-16)/c,(ah-12)/r,u*.8*span),score=Math.min(size/span/u,.62)*u**1.15
      if(!best||score>best.score)best={score,u,c,r,size,w,h,aw,ah}
    }
  }
  best??={u:16,c:n,r:1,size:30,w:cols*16,h:rows*16,aw:W,ah:60}
  unit=best.u;slot=best.size
  const used=wide?best.w+gap*2+Math.min(best.aw,best.c*best.size+30):0
  const x0=wide?(W-used)/2+best.w/2:W/2,tall=best.r*best.size+12,spare=wide?0:Math.max(0,H-best.h-gap-tall),y0=wide?H/2:best.h/2+spare*.3
  left=x0-cols*unit/2+unit/2;top=y0-rows*unit/2+unit/2
  const tw=wide?Math.min(best.aw,best.c*best.size+24):best.aw,tx=wide?(W-used)/2+best.w+gap*2+tw/2:W/2,ty=wide?H/2:Math.min(H-tall/2,y0+best.h/2+gap+spare*.35+tall/2)
  const css=(el,s)=>Object.assign(el.style,s),px=v=>v.toFixed(2)+'px'
  css($('#box'),{left:px(left-(.5+EDGE)*unit),top:px(top-(.5+EDGE)*unit),width:px((cols+2*EDGE)*unit),height:px((rows+2*EDGE)*unit)})
  css($('#tray'),{left:px(tx-tw/2),top:px(ty-tall/2),width:px(tw),height:px(tall)})
  stage.style.setProperty('--u',unit+'px')
  // The full box moves to where the tray was.
  stage.style.setProperty('--rest',px(wide?0:Math.max(0,H/2-y0)*.55))
  stage.style.setProperty('--left',px(left-unit/2));stage.style.setProperty('--top',px(top-unit/2))
  cats.forEach((cat,i)=>{
    const row=Math.floor(i/best.c),last=Math.min(best.c,n-row*best.c)
    cat.hx=tx+(i%best.c-(last-1)/2)*(wide?best.size:Math.min(best.size*1.3,(tw-16)/best.c));cat.hy=ty+(row-(best.r-1)/2)*best.size
    cat.small=Math.min(best.size/span,best.size/(cat.span+.3))/unit
    if(cat.at)[cat.tx,cat.ty]=mid(cat,cat.at)
    if(!held||held.cat!==cat){cat.x=cat.at?cat.tx:cat.hx;cat.y=cat.at?cat.ty:cat.hy;cat.k=cat.at?1:cat.small}
  })
  wake()
}
new ResizeObserver(fit).observe(stage)

// One frame for everything that hangs on a spring.
let before=0
const wake=()=>run(step)
function spring(cat,name,to,dt,stiff,damp){
  const v=name+'v'
  if(reduce){cat[name]=to;cat[v]=0;return false}
  cat[v]=(cat[v]||0)+((to-cat[name])*stiff-(cat[v]||0)*damp)*dt
  cat[name]+=cat[v]*dt
  return Math.abs(cat[v])>.03||Math.abs(to-cat[name])>.004
}
function step(now){
  // Small steps keep the springs steady, however slow the screen is.
  const dt=Math.min(.25,Math.max(.001,(now-before)/1000)),steps=Math.ceil(dt/.011);before=now
  let moving=!!held
  for(const cat of cats){
    const up=held?.cat===cat&&held.moved
    if(!up){if(!cat.at){cat.tx=cat.hx;cat.ty=cat.hy}}
    const lean=up&&!reduce?Math.max(-15,Math.min(15,(cat.xv||0)*.02)):0
    for(let i=0;i<steps;i++){
      const h=dt/steps,pull=up?640:230,drag=up?44:23
      let on=spring(cat,'x',cat.tx,h,pull,drag)
      on=spring(cat,'y',cat.ty,h,pull,drag)||on
      on=spring(cat,'k',up||cat.at?1:cat.small,h,270,25)||on
      on=spring(cat,'s',1,h,310,11)||on
      on=spring(cat,'a',cat.r*90+lean,h,250,20)||on
      if(i===steps-1&&on)moving=true
    }
    paint(cat)
  }
  return moving
}
function paint(cat){
  const s=Math.max(.6,Math.min(1.5,cat.s)),sx=cat.k*s,sy=cat.k*(2-s),up=held?.cat===cat&&held.moved
  const body=`scale(${sx.toFixed(4)},${sy.toFixed(4)}) rotate(${cat.a.toFixed(2)}deg)${cat.flip?' scaleX(-1)':''}`
  cat.body.style.transform=`translate(${cat.x.toFixed(2)}px,${cat.y.toFixed(2)}px) ${body}`
  const deep=unit*(up?.24:.07)
  cat.shade.style.transform=`translate(${cat.x.toFixed(2)}px,${(cat.y+deep).toFixed(2)}px) ${body}`
  const a=cat.a*Math.PI/180,[x,y]=cat.off0[0],hx=x*Math.cos(a)-y*Math.sin(a),hy=x*Math.sin(a)+y*Math.cos(a)
  cat.head.style.transform=`translate(${(cat.x+hx*unit*sx).toFixed(2)}px,${(cat.y+hy*unit*sy).toFixed(2)}px) scale(${sx.toFixed(4)},${sy.toFixed(4)})`
}
// How a cat looks and which one lies on top.
function mood(cat){
  const up=held?.cat===cat&&held.moved
  cat.head.classList.toggle('awake',!cat.at||up)
  cat.head.classList.toggle('wide',up)
  for(const [el,z] of [[cat.shade,1],[cat.body,2],[cat.head,3]]){el.style.zIndex=(up?20:0)+z;el.classList.toggle('in',!!cat.at)}
  cat.body.ariaLabel=cat.name+(cat.at?t('，在箱子里',', in the box'):t('，在等',', waiting'))
}

function visit(n){
  const moved=place!==undefined&&place!==n
  place=n;travel(n);fx.theme(n);audio.theme(n)
  return moved
}
// A stored game is only used when it still fits its level.
function stored(n){
  const g=save.game
  if(!g||g.level!==n||g.cats?.length!==levels[n].cats.length)return
  const taken=new Set,free=box(levels[n].rows)
  for(const [i,c] of g.cats.entries()){
    if(!Array.isArray(c)||!Number.isInteger(c[0]))return
    if(c.length<3)continue
    const {shape,flip}=levels[n].cats[i],list=inside(free,squares(shape,flip,c[0]).map(([x,y])=>[x+c[1],y+c[2]]))
    if(!list||list.some(q=>taken.has(q)))return
    list.forEach(q=>taken.add(q))
  }
  if(taken.size===free.size||!Array.isArray(g.order))return
  return g
}
function store(){
  save.level=index
  save.game=over?null:{level:index,order,cats:cats.map(cat=>cat.at?[(cat.r%4+4)%4,Math.min(...cat.at.map(p=>p[0])),Math.min(...cat.at.map(p=>p[1]))]:[(cat.r%4+4)%4])}
  persist()
}
const coatOf=(n,i)=>coats[(n*4+i)%coats.length],look=(coat,shape)=>base+'long/'+coat+'-'+shape+'.webp'
// Fetch what the box after this one shows.
function prepare(n){
  if(!levels[n])return
  const list=['boxes/'+(n+1)+'.webp']
  levels[n].cats.forEach(({shape},i)=>{if(shape!=='o1')list.push(look(coatOf(n,i),shape),look('shade',shape))})
  for(const src of list)new Image().src=src
}
function enter(n,again=false){
  round++;index=n;level=levels[n];room=box(level.rows)
  const moved=visit(level.place),kept=!again&&stored(n)
  held=null;over=busy=false;order=kept?kept.order.filter(i=>kept.cats[i]?.length===3):[]
  document.body.classList.remove('over');note();point();ghost()
  root.replaceChildren()
  const img=$('#box'),src='boxes/'+(n+1)+'.webp'
  if(img.getAttribute('src')!==src)img.src=src
  img.alt=t(...level.name)
  $('#things').replaceChildren()
  level.rows.forEach((row,y)=>[...row].forEach((c,x)=>{
    if(!things[c])return
    const el=make('i','',$('#things')),k=tiles.gallery.indexOf(things[c])
    el.style.cssText=`--x:${x};--y:${y};--kx:${k%11};--ky:${Math.floor(k/11)}`
  }))
  cats=level.cats.map((data,i)=>{
    const old=kept&&kept.cats[i],cat={i,shape:data.shape,flip:data.flip,home:data,r:old?old[0]:data.start,name:nameOf(n,i,t),s:1,order:0}
    // Around the middle, before it is turned.
    cat.off0=off({...cat,r:0})
    cat.span=Math.max(...[0,1].map(k=>Math.max(...cat.off0.map(p=>p[k]))*2+1))
    if(old&&old.length===3)cat.at=squares(cat.shape,cat.flip,cat.r).map(([x,y])=>[x+old[1],y+old[2]])
    const long=cat.shape!=='o1',coat=coatOf(n,i),w=cat.off0,wide=Math.max(...w.map(p=>p[0]))*2+1+2*PAD,high=Math.max(...w.map(p=>p[1]))*2+1+2*PAD
    for(const part of ['shade','body']){
      const el=cat[part]=make('div',part+(long?'':' kitten'),root)
      el.style.setProperty('--w',wide);el.style.setProperty('--h',high)
      if(long)make('i','',el).style.backgroundImage=`url(${look(part==='body'?coat:'shade',cat.shape)})`
    }
    cat.head=make('div','cat',root);cat.head.style.setProperty('--coat',coats.indexOf(coat))
    const face=make('span','',cat.head);for(const p of ['fur','eye','eye'])make('i',p,face)
    for(const el of [cat.body,cat.head])el.style.setProperty('--late',-(i*.77%3)+'s')
    cat.body.tabIndex=0;cat.body.setAttribute('role','button')
    cat.body.onkeydown=e=>keys(cat,e)
    cat.a=cat.r*90
    return cat
  })
  fit()
  cats.forEach((cat,i)=>{
    mood(cat)
    if(reduce||cat.at)return
    // They tumble in from above.
    cat.y-=stage.clientHeight*.6+i*26;cat.x+=(i%2?1:-1)*18;cat.s=1.25
  })
  labels();wake()
  if(!kept)audio.unfold()
  store();lesson()
  if(moved)note(t('到'+placeName(place,t)+'啦','Welcome to '+placeName(place,t)))
  setTimeout(()=>{if(index===n)prepare(n+1)},1500)
  const next=levels[n+1]?.place
  if(next>place&&n%10>6)new Image().src=base+'land/'+next+'-'+(innerWidth>innerHeight?'wide':'tall')+'.webp'
}

const count=()=>room.size-cats.reduce((s,cat)=>s+(cat.at?.length||0),0)
const touching=(cat,list)=>cats.filter(c=>c!==cat&&c.at?.some(([x,y])=>list.some(p=>p[0]===x&&p[1]===y)))
// Where the held cat would land: the closest gap within reach, or on top of a
// single cat that then makes way.
function landing(cat){
  const list=off(cat),at=(x,y)=>{
    const cx=Math.round((x+list[0][0]*unit-left)/unit),cy=Math.round((y+list[0][1]*unit-top)/unit)
    return list.map(p=>[cx+Math.round(p[0]-list[0][0]),cy+Math.round(p[1]-list[0][1])])
  }
  let best,near=.95*unit
  for(const ax of [-1,0,1])for(const ay of [-1,0,1]){
    const spot=at(cat.tx+ax*unit,cat.ty+ay*unit)
    if(!inside(room,spot)||touching(cat,spot).length)continue
    const [x,y]=mid(cat,spot),d=Math.hypot(x-cat.tx,y-cat.ty)
    if(d<near){near=d;best=spot}
  }
  if(best)return {at:best,push:[]}
  const spot=at(cat.tx,cat.ty)
  if(!inside(room,spot))return null
  const push=touching(cat,spot)
  return push.length===1?{at:spot,push}:null
}
let shown=''
function ghost(spot){
  const now=spot?JSON.stringify(spot):''
  if(now===shown)return
  shown=now
  $('#ghost').replaceChildren(...(spot?.at||[]).map(([x,y])=>{
    const el=make('i',spot.push.length?'push':'')
    el.style.cssText=`left:${left+(x-.5)*unit}px;top:${top+(y-.5)*unit}px`
    return el
  }))
  if(spot)buzz(4)
}

function out(cat){
  cat.at=null;order=order.filter(i=>i!==cat.i)
}
function drop(cat,spot){
  const now=round,[x,y]=mid(cat,spot.at)
  for(const other of spot.push){out(other);other.sv=5;mood(other);audio.mew(other.i%5,pan(other.x))}
  cat.at=spot.at;[cat.tx,cat.ty]=[x,y];order=[...order.filter(i=>i!==cat.i),cat.i]
  cat.s=1.24;cat.sv=0
  mood(cat);audio.puff(pan(x));buzz(14)
  setTimeout(()=>{if(now===round&&cat.at)audio.confirm(Math.min(5,order.length),pan(x))},80)
  // The neighbors make a little room.
  const beside=spot.at.flatMap(([a,b])=>[[a+1,b],[a-1,b],[a,b+1],[a,b-1]])
  for(const other of touching(cat,beside))other.sv=(Math.abs(other.x-x)>Math.abs(other.y-y)?-1:1)*4.2
  const [px,py]=onPage(x,y)
  fx.petals(px,py,5+spot.at.length,unit*1.1);fx.sparks(px,py,6,unit)
  audio.purr(true,pan(x));clearTimeout(purring);purring=setTimeout(()=>audio.purr(false),800)
  if(!count())return won()
  if(save.taught&&(order.length===1||Math.random()<.3))note(say('in',t,cat.name))
  after()
}
function after(){labels();store();lesson();wake()}

// Pointers. A second finger, the wheel or R turns the cat on the first one.
const where=e=>{const r=stage.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
// The cat turned by the last tap. A turn may take it away from below the
// finger, but the next tap at the same spot still means the same cat.
let last
function hit(x,y){
  if(last&&!last.cat.at&&cats.includes(last.cat)&&performance.now()-last.time<900&&Math.hypot(x-last.x,y-last.y)<26)return last.cat
  let best,near=1
  for(const cat of cats){
    const size=unit*(cat.at?1:cat.k)
    for(const [a,b] of off(cat)){
      const d=Math.hypot(x-cat.x-a*size,y-cat.y-b*size)/(cat.at?unit*.72:Math.max(size*.75,23))
      if(d<near){near=d;best=cat}
    }
  }
  // Anywhere else at the place of a waiting cat will do too.
  return best||cats.find(cat=>!cat.at&&Math.max(Math.abs(x-cat.hx),Math.abs(y-cat.hy))<slot*.46)
}
function turn(cat,way=1){
  cat.r+=way;cat.sv=3.4
  // Keep the finger on the same part of the cat.
  if(held?.cat===cat){[held.gx,held.gy]=way>0?[-held.gy,held.gx]:[held.gy,-held.gx];follow()}
  audio.touch(pan(cat.x));buzz(6)
  if(!save.turned)save.turned=true
  if(!held)store()
  lesson()
  wake()
}
function follow(){
  const {cat,x,y,gx,gy,lift}=held
  cat.tx=x-gx*unit;cat.ty=y-gy*unit-lift
  ghost(landing(cat))
}
root.addEventListener('pointerdown',e=>{
  if(e.button>0)return
  if(held){if(!held.keys&&held.moved&&e.pointerId!==held.id){e.preventDefault();turn(held.cat)}else if(held.keys)release(true);return}
  const [x,y]=where(e),cat=hit(x,y)
  if(!cat)return
  if(over){pet(cat);return}
  if(busy)return
  const size=unit*(cat.at?1:cat.k)
  try{root.setPointerCapture(e.pointerId)}catch{}
  held={cat,id:e.pointerId,x0:x,y0:y,x,y,gx:(x-cat.x)/size,gy:(y-cat.y)/size,lift:e.pointerType==='mouse'?0:Math.min(52,unit*.95),was:cat.at,moved:false}
  cat.sv=-2.4;wake()
})
root.addEventListener('pointermove',e=>{
  if(!held||held.keys||e.pointerId!==held.id)return
  ;[held.x,held.y]=where(e)
  if(!held.moved){
    if(Math.hypot(held.x-held.x0,held.y-held.y0)<7)return
    lift(held.cat)
  }
  follow();wake()
})
function lift(cat){
  held.moved=true;out(cat);point()
  mood(cat);audio.touch(pan(cat.x));buzz(6);labels()
}
function release(cancel){
  const {cat,was,moved,keys,x,y}=held
  const spot=moved&&!cancel?landing(cat):null
  held=null;ghost()
  if(!moved){
    if(cancel)return
    if(was){out(cat);cat.sv=4;audio.erase(pan(cat.x))}
    else if(cat.shape!=='o1'){last={cat,x,y,time:performance.now()};return turn(cat)}
    else{cat.sv=6;audio.mew(cat.i%5,pan(cat.x));return wake()}
  }else if(spot)return drop(cat,spot)
  else{cat.sv=3;audio.erase(pan(cat.x))}
  mood(cat);after()
  if(keys)cat.body.focus()
}
root.addEventListener('pointerup',e=>{if(held&&!held.keys&&e.pointerId===held.id)release()})
root.addEventListener('pointercancel',e=>{if(held&&!held.keys&&e.pointerId===held.id)release(true)})
root.addEventListener('wheel',e=>{if(held?.moved&&Math.abs(e.deltaY)>3){e.preventDefault();const now=performance.now();if(now-(held.spun||0)>160){held.spun=now;turn(held.cat,Math.sign(e.deltaY))}}},{passive:false})
root.addEventListener('contextmenu',e=>e.preventDefault())
addEventListener('keydown',e=>{if(held&&!held.keys&&held.moved&&e.key.toLowerCase()==='r'){e.preventDefault();turn(held.cat)}})
// The same with keys: Enter takes and drops, arrows move, R turns.
function keys(cat,e){
  const arrow={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key],enter=e.key==='Enter'||e.key===' '
  if(over||busy){if(enter){e.preventDefault();if(over)pet(cat)}return}
  if(held&&!held.keys)return
  if(enter){
    e.preventDefault()
    if(held)return held.cat===cat?release():release(true)
    const list=off(cat),[x,y]=cat.at?mid(cat,cat.at):[left+(level.rows[0].length-1)/2*unit,top+(level.rows.length-1)/2*unit]
    held={cat,keys:true,was:cat.at,gx:0,gy:0,lift:0,x:Math.round((x+list[0][0]*unit-left)/unit)*unit+left-list[0][0]*unit,y:Math.round((y+list[0][1]*unit-top)/unit)*unit+top-list[0][1]*unit}
    lift(cat);follow();wake()
  }else if(held?.cat===cat&&(arrow||e.key==='Escape'||e.key.toLowerCase()==='r')){
    e.preventDefault()
    if(arrow){held.x+=arrow[0]*unit;held.y+=arrow[1]*unit;follow();wake()}
    else if(e.key==='Escape')release(true)
    else turn(cat)
  }else if(e.key.toLowerCase()==='r')turn(cat)
}

let purring
function pet(cat){
  const [x,y]=onPage(cat.x,cat.y)
  audio.mew(cat.i%5,pan(cat.x));audio.purr(true,pan(cat.x));clearTimeout(purring);purring=setTimeout(()=>audio.purr(false),1500)
  cat.head.classList.add('awake','glad');clearTimeout(cat.calm);cat.calm=setTimeout(()=>cat.head.classList.remove('awake','glad'),1500)
  fx.hearts(x,y,4,unit*1.5);buzz(8);cat.sv=5;wake()
}
// Sleeping cats breathe out a z, waiting ones blink.
setInterval(()=>{
  if(document.hidden||reduce||!cats.length)return
  const cat=cats[Math.floor(Math.random()*cats.length)]
  if(!cat.at){cat.head.classList.add('blink');setTimeout(()=>cat.head.classList.remove('blink'),140);return}
  if(over||held?.cat===cat)return
  const [a,b]=off(cat)[0],z=make('b','z',$('#dreams'))
  z.textContent='z';z.style.cssText=`left:${cat.x+(a+.3)*unit}px;top:${cat.y+(b-.42)*unit}px`
  z.onanimationend=()=>z.remove()
},900)

function won(){
  const now=round,line=[...cats].sort((a,b)=>a.tx-b.tx||a.ty-b.ty),gap=.15
  over=busy=true;save.done[index]=true;save.taught=true;labels();store();point();note();wake()
  setTimeout(()=>{
    if(now!==round)return
    audio.finale(line.map(cat=>pan(cat.tx)),gap);buzz([14,60,14,60,30]);fx.gust(5);fx.shower(44)
    line.forEach((cat,k)=>setTimeout(()=>{
      if(now!==round)return
      const [x,y]=onPage(cat.tx,cat.ty)
      cat.sv=7;cat.head.classList.add('awake','glad');fx.hearts(x,y,3,unit*1.4);fx.sparks(x,y,7,unit*1.1);wake()
    },k*gap*1000))
    setTimeout(()=>{
      if(now!==round)return
      busy=false
      line.forEach(cat=>cat.head.classList.remove('awake','glad'))
      audio.rest(.2);ending();document.body.classList.add('over')
    },line.length*gap*1000+1100)
  },reduce?0:480)
}
const following=()=>levels.findIndex((_,n)=>n>index&&!save.done[n])
function ending(){
  const next=following(),all=levels.every((_,n)=>save.done[n]),go=$('#card .go')
  $('#card h2').textContent=all&&index===levels.length-1?t('七个地方的箱子都塞满啦','Every box in all seven places is full'):say('won',t)
  $('#card p').textContent=t('第 '+(index+1)+' 关 · '+level.name[0]+' · '+cats.length+' 只猫','Level '+(index+1)+' · '+level.name[1]+' · '+cats.length+' cats')
  const to=next>=0?next:(index+1)%levels.length,there=levels[to].place
  go.textContent=there===place?t('下一箱','Next box'):t('去'+placeName(there,t),'To '+placeName(there,t))
  go.onclick=()=>enter(to,true)
}

$('#redo').onclick=()=>{
  if(busy||over||held)return
  audio.unfold()
  for(const cat of cats)if(cat.at){out(cat);cat.sv=4;mood(cat)}
  after()
}
$('#hint').onclick=()=>{
  if(busy||over||held)return
  const all=cats.map(cat=>ways(room,cat,true))
  const put=cats.map((cat,i)=>{
    if(!cat.at)return null
    const on=inside(room,cat.at).sort((a,b)=>a-b).join()
    return all[i].find(way=>[...way.on].sort((a,b)=>a-b).join()===on)
  })
  const found=advise(room,all,put,order)
  if(!found)return
  // Whoever is in the way comes out first.
  for(const i of found.wrong){out(cats[i]);cats[i].sv=4;mood(cats[i])}
  const cat=cats[found.cat],{r,x,y}=found.way
  cat.r+=((r-cat.r)%4+6)%4-2
  drop(cat,{at:squares(cat.shape,cat.flip,r).map(([a,b])=>[a+x,b+y]),push:[]})
}

// One line of text above the buttons.
let hiding
function note(text,stay){
  const el=$('#note')
  clearTimeout(hiding)
  if(!text){el.classList.remove('up');return}
  el.textContent=text;el.classList.add('up')
  if(!stay)hiding=setTimeout(()=>el.classList.remove('up'),2600)
}
// The first box explains itself: a paw drags a cat to where it fits. Later the
// paw taps a cat in the first box where cats have to be turned.
let guide
function point(from,to){
  const hand=$('#hand')
  guide?.cancel();guide=null
  hand.hidden=!from
  if(!from)return
  const at=([x,y],s=1)=>`translate(${x}px,${y}px) scale(${s})`
  guide=hand.animate(to?[{transform:at(from,1.12),opacity:0},{transform:at(from,1.12),opacity:1,offset:.12},{transform:at(from,.9),offset:.22},{transform:at(to,.9),offset:.68},{transform:at(to,1.12),opacity:1,offset:.8},{transform:at(to,1.12),opacity:0}]:[{transform:at(from,1.12)},{transform:at(from,.88),offset:.3},{transform:at(from,1.12),offset:.5},{transform:at(from,1.12)}],{duration:to?2600:1300,iterations:Infinity,easing:'ease-in-out'})
}
function lesson(){
  if(over||busy||held)return point()
  const cat=cats.find(c=>!c.at)
  if(!cat)return point()
  if(!save.taught&&index===0){
    note(order.length?t('空格刚好塞满就过关，点一下箱子里的猫能拿出来','Fill every square. Tap a cat in the box to take it out'):t('把猫拖进箱子里','Drag the cats into the box'),true)
    if(order.length)return point()
    // The first cat is as wide as it is long, so it fits there turned as well.
    const {home}=cat,spot=squares(cat.shape,cat.flip,cat.r).map(([x,y])=>[x+home.x,y+home.y]),[a,b]=off(cat)[0]
    return point([cat.hx+a*unit*cat.small,cat.hy+b*unit*cat.small],mid(cat,spot).map((v,k)=>v+[a,b][k]*unit))
  }
  if(!save.turned&&turns(index)){
    note(t('有的猫要转个身才塞得下，点一下等着的猫试试','Some cats only fit once they turn. Tap a waiting one'),true)
    const one=cats.find(c=>!c.at&&c.shape!=='o1')||cat
    return point([one.hx,one.hy])
  }
  point()
}

function labels(){
  document.documentElement.lang=save.zh?'zh-CN':'en'
  const gaps=count()
  $('#theme').textContent=placeName(place,t)
  $('#level').textContent=t('第 '+(index+1)+' 关','Level '+(index+1))
  $('#levels').title=t(...level.name)
  $('#gaps').textContent=gaps?t('还空 '+gaps+' 格',gaps+(gaps>1?' gaps':' gap')):t('塞满啦','Full')
  $('#redo span').textContent=t('全倒出来','Tip out')
  $('#hint span').textContent=t('帮我塞一只','Fit one for me')
  $('#redo').disabled=over||!order.length
  $('#hint').disabled=over
  $('#close').ariaLabel=t('关闭','Close')
  cats.forEach((cat,i)=>{cat.name=nameOf(index,i,t);mood(cat)})
  panel();music.musicTheme(place)
}

function open(title,html){
  $('dialog h2').innerHTML=title;$('article').innerHTML=html
  modal.showModal()
}
// The shape of a box in the colors of its place.
const looks={5:['#d79f5f','#7c9a58'],6:['#f08fa6','#a05672'],7:['#5fbfdc','#3b8bab'],8:['#a8764a','#657c57'],9:['#dd944f','#8a5143'],10:['#8fadea','#50629f'],11:['#8b7cd8','#4b4180']}
function picture(canvas,{rows,place}){
  const ratio=2,W=70*ratio,H=66*ratio,ctx=canvas.getContext('2d'),u=Math.min((W-14)/rows[0].length,(H-14)/rows.length,15*ratio)
  canvas.width=W;canvas.height=H
  ctx.translate((W-rows[0].length*u)/2,(H-rows.length*u)/2)
  const each=(grow,color,round,dy=0)=>{ctx.fillStyle=color;ctx.beginPath();rows.forEach((row,y)=>[...row].forEach((c,x)=>{if(c!=='.')ctx.roundRect(x*u-grow,y*u-grow+dy,u+2*grow,u+2*grow,round)}));ctx.fill()}
  each(5,'#3b201047',7,3);each(5,looks[place][0],7);each(0,looks[place][1],0);each(-1.4,'#ffffff30',5)
}
$('#levels').onclick=()=>{audio.click();choose(place)}
const badge={5:'daisy',6:'sakura',7:'sailboat',8:'mushroom',9:'maple',10:'snow',11:'star'}
// Ten boxes of one place, and the seven places to pick from.
function choose(at){
  const here=levels.map((l,n)=>[l,n]).filter(([l])=>l.place===at),spots=Object.keys(badge).map(Number)
  const full=p=>levels.filter((l,n)=>l.place===p&&save.done[n]).length
  const html='<div class="spots">'+spots.map(p=>'<button aria-pressed="'+(p===at)+'" aria-label="'+placeName(p,t)+'"'+(full(p)===10?' class="done"':'')+'><i></i></button>').join('')+'</div><div class="list">'+here.map(([l,n])=>'<button class="'+(save.done[n]?'done ':'')+(n===index?'current':'')+'"><canvas></canvas><span>'+(n+1)+' · '+t(...l.name)+'</span></button>').join('')+'</div>',title=placeName(at,t)+'<small>'+full(at)+' / 10</small>'
  if(modal.open){$('dialog h2').innerHTML=title;$('article').innerHTML=html}
  else open(title,html)
  document.querySelectorAll('.spots button').forEach((button,k)=>{
    const g=tiles.gallery.indexOf(badge[spots[k]])
    button.firstChild.style.cssText=`--kx:${g%11};--ky:${Math.floor(g/11)}`
    button.onclick=()=>{audio.click();choose(spots[k]);document.querySelectorAll('.spots button')[k].focus()}
  })
  document.querySelectorAll('.list button').forEach((button,k)=>{
    const n=here[k][1]
    picture(button.firstChild,levels[n])
    button.onclick=()=>{modal.close();if(n!==index||over)enter(n)}
  })
}
$('#help').onclick=()=>{
  $('#volume').hidePopover()
  open(t('怎么玩？','How to play'),t(
    '<p>把猫拖进箱子，把每一格都塞满就过关。猫都是软的，挤一挤刚刚好。</p><p>点一下箱子里的猫，它会自己跳出来。点一下等着的猫，它会转身；拖着猫时，用另一根手指点一下也能转，电脑上按 R 或滚滚轮。</p><p>没有时间限制，也不会输。卡住了就点“帮我塞一只”，挡路的猫会先让开。</p>',
    '<p>Drag the cats into the box until every square is full. Cats are soft, so they just about fit.</p><p>Tap a cat in the box and it hops out again. Tap a waiting cat to turn it. While you drag one, tap with a second finger, press R or use the wheel.</p><p>There is no timer and no way to lose. When you are stuck, let the game fit a cat for you. Whoever is in the way moves out first.</p>')+'<button class="go">'+t('开始吧','Let’s play')+'</button>')
  $('article .go').onclick=()=>modal.close()
}
$('#close').onclick=()=>modal.close()
modal.onclick=e=>{if(e.target===modal)modal.close()}
$('#lang').onclick=()=>{save.zh=!save.zh;labels();if(over)ending();note();lesson();persist()}
enter(levels[save.level]?save.level:0)
