const lines={
  in:[
    ['{0}噗地陷进去了','{0} sinks right in'],
    ['{0}：刚刚好','{0}: a perfect fit'],
    ['{0}已经打起呼噜了','{0} is snoring already'],
    ['{0}把自己折好了','{0} folded itself up'],
    ['{0}是液体做的','{0} is made of liquid']
  ],
  won:[['塞满啦','Not a gap left'],['一只都没落下','Everyone fits'],['挤挤更暖和','Snug as can be'],['今天也很棒','Lovely work']]
}
const turn={}
// Phrases take turns, so the same one never shows twice in a row.
export function say(kind,t,...values){
  const list=lines[kind]
  turn[kind]=((turn[kind]??Math.floor(Math.random()*list.length))+1)%list.length
  return t(...list[turn[kind]]).replace(/\{(\d)\}/g,(_,k)=>values[k])
}
