'use strict'
// Run this in the private 18R kit after checking its source and installing the
// dependencies. Generate one neutral training card without a subject record.
const fs=require('node:fs'),path=require('node:path')
const sha=b=>require('node:crypto').createHash('sha256').update(b).digest('hex')
async function make(out){
  const script=path.resolve('trial18/study.cjs')
  if(sha(fs.readFileSync(script))!=='86f77aa822c395d360cc8fdd0c597ff81591d05582b913da2c93a9cc2fd919e3')throw Error('Use the reviewed 18R study')
  if(sha(fs.readFileSync('pipeline/engine/rig.cjs'))!=='d5bd36d4f3fe60e479d9371d27b61181798b77e0759f1e003491691a4e725904')throw Error('Use the reviewed rig')
  const {atlas,study}=require(script)
  const sheet=await atlas(fs.readFileSync('creator/dist/forms.webp'))
  const fit={throat:63,ref:{skin:[226,171,139]},profile:[[0,32,32],[72,110,110],[135,150,150],
    [205,155,155],[285,105,171],[355,99,168],[430,150,150]]}
  const {data}=study(sheet,fit,{})
  if(sha(data)!=='b95921510fe68c96db7e4a8669631a8a3092f3b067c14159e26c5b020dc118f4')throw Error('Unexpected card')
  fs.writeFileSync(out,data,{flag:'wx',mode:0o600})
}
if(require.main===module)make(process.argv[2]).catch(e=>{console.error(e.message);process.exitCode=1})
