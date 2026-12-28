const {createCanvas:make,loadImage,Path2D}=require('@napi-rs/canvas')
const {split}=require('./dist/neutral.mjs')
const sharp=require('sharp')
global.Path2D=Path2D
const shapes={
  momonga:'M19 310 Q60 222 142 154 Q167 134 189 147 Q210 133 238 154 Q313 211 366 310 Q244 161 189 164 Q129 174 19 310Z',
  prodi:'M0 193 Q58 202 103 166 Q152 134 177 144 Q191 157 208 144 Q242 134 291 166 Q330 201 384 193 Q357 225 205 180 L193 171 L181 180 Q36 226 0 193Z M96 206 L108 201 Q118 238 151 252 L167 240 L188 215 L199 212 L215 235 L243 251 Q273 228 280 201 L291 203 Q264 310 198 340 L186 340 Q115 296 96 206Z'
}
;(async()=>{
 const atlas=make(384,680)
 for(const [i,name] of ['momonga','prodi'].entries()){
   const t=split(name,await loadImage('dist/art/neutral-'+name+'.webp'),make)
   const g=atlas.getContext('2d')
   g.save();g.translate(0,i*340);g.clip(new Path2D(shapes[name]))
   g.translate(192,65);g.scale(60/t.sep,60/t.sep);g.drawImage(t.canvas,-t.center[0],-t.center[1]);g.restore()
 }
 await sharp(atlas.toBuffer('image/png')).webp({lossless:true}).toFile('dist/art/whiskers.webp')
})()
