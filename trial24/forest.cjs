'use strict'
// Extra trees with deterministic row sampling and random split thresholds.
function generator(seed) {
  return () => {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
}

function train(samples,classes,{trees,depth,leaf,tries,seed,rate=1}) {
  const rand=generator(seed), features=samples[0].x.length
  function branch(rows, remaining) {
    const counts=Array(classes).fill(0)
    for (const row of rows) counts[row.y]++
    if (remaining && rows.length>=leaf*2 && !counts.includes(rows.length)) {
      let best=-Infinity, split
      for(let t=0;t<tries;t++) {
        const f=Math.floor(rand()*features)
        const pick=()=>rows[Math.floor(rand()*rows.length)].x[f]
        const a=pick(),b=pick()
        if(a===b)continue
        const at=(a+b)/2
        let n=0
        const l=Array(classes).fill(0)
        for(const row of rows) if(row.x[f]<at){ l[row.y]++; n++ }
        if(n<leaf || rows.length-n<leaf)continue
        let gain=0
        for(let i=0;i<classes;i++)gain+=l[i]**2/n+(counts[i]-l[i])**2/(rows.length-n)
        if(gain>best){best=gain;split={f,at}}
      }
      if(split) {
        const {f,at}=split,left=[],right=[]
        for(const row of rows)(row.x[f]<at?left:right).push(row)
        return {f,at,l:branch(left,remaining-1),r:branch(right,remaining-1)}
      }
    }
    return {p:counts.map(n=>n/rows.length)}
  }
  return Array.from({length:trees},()=>branch(samples.filter(()=>rand()<rate),depth))
}

function predict(forest,x,n) {
  const scores=Array(n).fill(0)
  for(let tree of forest) {
    while(!tree.p)tree=x[tree.f]<tree.at?tree.l:tree.r
    for(let i=0;i<n;i++)scores[i]+=tree.p[i]
  }
  return scores.map(s=>s/forest.length)
}
module.exports={train,predict,generator}
