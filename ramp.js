// How hard the boxes should be: the share of tries in which a careful player who
// never takes a cat out again fills the box. Everything is easier with taking out.
const from=[.85,.3,.18,.12,.085,.06,.04],to=[.2,.12,.07,.045,.03,.018,.009]
export const goal=n=>{const p=Math.floor(n/10),k=n%10/9;return from[p]*(to[p]/from[p])**k}
// Cats can be turned from the second place on.
export const turns=n=>n>=10
export const small=n=>n<10
