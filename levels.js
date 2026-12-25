// A level is a box from `shapes.js` with its cats: shape, mirrored, quarters
// turned, column and row of one way to fill it, and how the cat lies at first.
import found from './levels.json'
import {boxes,things} from './shapes.js'
import {turns} from './ramp.js'
export {things}
export const levels=boxes.map((box,n)=>({...box,turn:turns(n),cats:found[n].map(([shape,flip,r,x,y,start])=>({shape,flip,r,x,y,start}))}))
