'use strict'
const fs=require('node:fs')
const {join}=require('node:path')
const {hash,read,write,random}=require('./data.cjs')
const {clamp}=require('./vision.cjs')
const sigmoid=z=>1/(1+Math.exp(-z))

// Quantile thresholds make the split search independent of feature scale.
// Bins are for training only. Leaves store an additive log-odds correction.
function boost(records,{rounds=72,depth=6,rate=.15,leaf=26,seed=2509}={}){
  const rand=random(seed),n=records.length
  const indices=Array.from({length:n},(_,i)=>i)
  const columns=records[0].slice(1).map((_,f)=>{
    const sample=indices.filter(i=>i%Math.max(1,Math.floor(n/6000))===0)
      .map(i=>records[i][f+1]).sort((a,b)=>a-b)
    const cuts=[...new Set(Array.from({length:31},(_,j)=>sample[Math.floor((j+1)*sample.length/32)]))]
    const bins=Uint8Array.from(indices,i=>{
      const v=records[i][f+1]
      if(!Number.isFinite(v))throw Error('Nonfinite input')
      let j=0
      while(j<cuts.length&&v>cuts[j])j++
      return j
    })
    return {cuts,bins}
  })
  const pos=records.reduce((s,r)=>s+r[0],0)
  const bias=Math.log((pos+.5)/(n-pos+.5))
  const scores=new Float64Array(n).fill(bias),g=new Float64Array(n),h=new Float64Array(n)
  function grow(ids,left){
    let gradient=0,weight=0
    for(const i of ids){gradient+=g[i];weight+=h[i]}
    let gain=.65,best
    if(left&&ids.length>=2*leaf){
      const counts=new Uint32Array(32),sum=new Float64Array(32),mass=new Float64Array(32)
      for(let f=0;f<columns.length;f++){
        if(rand()>.54)continue
        const {cuts,bins}=columns[f]
        counts.fill(0);sum.fill(0);mass.fill(0)
        for(let j=0;j<ids.length;j++){
          const i=ids[j],k=bins[i]
          counts[k]++;sum[k]+=g[i];mass[k]+=h[i]
        }
        let count=0,s=0,m=0
        for(let k=0;k<cuts.length;k++){
          count+=counts[k];s+=sum[k];m+=mass[k]
          if(count<leaf||ids.length-count<leaf)continue
          const delta=s*s/(m+2)+(gradient-s)**2/(weight-m+2)-gradient**2/(weight+2)
          if(delta>gain){best=[f,k];gain=delta}
        }
      }
    }
    if(!best)return rate*clamp(gradient/(weight+2),-3,3)
    const [f,k]=best,a=[],b=[],{bins,cuts}=columns[f]
    for(const i of ids)(bins[i]<=k?a:b).push(i)
    return [f,cuts[k],grow(a,left-1),grow(b,left-1)]
  }
  const trees=[]
  for(let t=0;t<rounds;t++){
    const subset=[]
    for(let i=0;i<n;i++){
      const p=sigmoid(scores[i])
      g[i]=records[i][0]-p;h[i]=p*(1-p)
      if(rand()<.74)subset.push(i)
    }
    const tree=grow(subset,depth)
    trees.push(tree)
    for(let i=0;i<n;i++)scores[i]+=walk(tree,records[i],1)
  }
  return {bias,trees}
}
function walk(tree,x,offset=0){
  while(Array.isArray(tree))tree=tree[x[tree[0]+offset]<=tree[1]?2:3]
  return tree
}
function probability(model,x){
  let value=model.bias
  for(const tree of model.trees)value+=walk(tree,x)
  return sigmoid(value)
}

// Separate portrait model. Bootstrap whole subjects, never individual pixels.
const builds=['standard','broad','compact','special']
function fitBodies(dev,records){
  const keys=Object.keys(records[0].body)
  const x=records.map(t=>keys.map(k=>t.body[k]))
  const y=dev.map(t=>[...builds.map((k,i)=>+(k===t.body||(i===3&&!builds.includes(t.body)))),
    +(t.body==='animal'||t.tags.includes('fur'))])
  const rand=random(2507)
  function grow(ids,depth){
    const sum=Array(5).fill(0)
    for(const i of ids)for(let k=0;k<5;k++)sum[k]+=y[i][k]
    const score=(a,n)=>a.reduce((s,v)=>s+v*v/n,0)
    let best=score(sum,ids.length),split
    if(depth&&ids.length>=5){
      for(let j=0;j<28;j++){
        const f=Math.floor(rand()*keys.length)
        const pair=ids.map(i=>x[i][f]).sort((a,b)=>a-b)
        const m=1+Math.floor(rand()*(pair.length-3))
        const at=(pair[m]+pair[m+1])/2
        let n=0
        const a=[0,0,0,0,0]
        for(const i of ids)if(x[i][f]<=at){
          n++;for(let k=0;k<5;k++)a[k]+=y[i][k]
        }
        if(n<2||ids.length-n<2)continue
        const gain=score(a,n)+score(sum.map((s,k)=>s-a[k]),ids.length-n)
        if(gain>best+1e-6){split={f,at};best=gain}
      }
    }
    if(!split)return {p:sum.map(s=>s/ids.length)}
    const {f,at}=split,left=[],right=[]
    for(const i of ids)(x[i][f]<=at?left:right).push(i)
    return {f,at,left:grow(left,depth-1),right:grow(right,depth-1)}
  }
  return {keys,trees:Array.from({length:280},()=>grow(dev.map(()=>Math.floor(rand()*dev.length)),10))}
}
function bodyVotes(model,features){
  const votes=[0,0,0,0,0]
  for(let node of model.trees){
    while(!node.p)node=features[model.keys[node.f]]<=node.at?node.left:node.right
    for(let j=0;j<5;j++)votes[j]+=node.p[j]
  }
  return votes.map(v=>v/model.trees.length)
}
function fit(root,cache,out,preview=false){
  const bytes=fs.readFileSync(join(root,'dev.json')),data=JSON.parse(bytes)
  const {receipt,records}=read(cache)
  if(hash(bytes)!==receipt||records.length!==150)throw Error('Wrong feature cache')
  const n=preview?100:150,examples=records.slice(0,n)
  const labels=data.slice(0,n)
  const body=fitBodies(labels,examples)
  const hair=boost(examples.flatMap(x=>x.points))
  write(out,{version:25,receipt,prior:labels.map(x=>x.sha256),body,hair})
  console.log('Trained on',n,'subjects. Model',hash(fs.readFileSync(out)))
}
if(require.main===module)fit(process.argv[2],process.argv[3],process.argv[4],process.argv[5]==='--preview')
module.exports={boost,probability,builds,bodyVotes,fitBodies}
