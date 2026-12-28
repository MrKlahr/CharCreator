// Hand-painted studio sets followed by frame-specific named sets.
const cuts=[
 // atlas, center, left limit, right limit, neck, elbow, belt, fingertips, knee, shoe, floor, half-waist, hand center
 ['gear-m',202,12,386,30,233,285,492,587,677,977,78,149],
 ['gear-m',581,389,770,30,235,277,492,538,549,978,83,147],
 ['gear-m',959,777,1148,30,235,285,492,589,763,978,79,148],
 ['gear-m',1337,1150,1529,30,235,283,492,590,818,977,79,149],
 ['gear-f',164,1,317,106,321,371,579,685,803,1117,79,137],
 ['gear-f',473,317,626,106,321,367,579,638,645,1117,89,136],
 ['gear-f',782,627,935,106,321,371,579,707,950,1117,78,134],
 ['gear-f',1089,935,1253,106,321,364,579,687,817,1117,77,137],
]
// Sheet, centre, column limits, neck, elbow, waist, fingertip, knee,
// shoe opening, sole, then half widths at waist, palm, ankle, neck, shoulder, hip.
// Coordinates are in the original paintings. Gear IDs are stable across frames.
const tailored={
  nami:['g',207,5,405,34,273,337,604,711,812,1204,78,152,56,26,128,128],
  zoro:['g',626,425,846,35,295,352,606,709,1085,1204,94,163,86,30,169,123],
  carina:['g',1048,855,1240,34,278,345,605,706,1099,1204,87,145,62,27,130,120],
  sanji:['f',232,24,426,83,322,403,658,768,1101,1196,97,146,69,32,151,117],
  koby:['f',628,450,807,88,313,399,653,765,1088,1195,92,134,76,30,125,109],
  luffy:['f',1029,832,1219,87,316,403,655,764,1095,1196,94,147,80,31,144,111],
  conis:['c',213,4,418,67,280,331,593,714,1044,1199,73,147,35,26,112,121],
  isuka:['d',210,4,415,111,342,409,661,763,856,1185,77,128,50,24,113,106],
  baby5:['c',626,425,823,68,281,341,597,723,811,1199,85,155,54,24,124,121],
  deuce:['e',290,28,525,59,351,434,742,836,1012,1356,110,193,85,34,193,123],
  monet:['c',1040,828,1252,69,282,379,596,727,1021,1200,89,145,39,26,120,115],
  momonga:['d',626,416,837,112,350,421,660,767,1091,1185,86,129,63,29,137,94],
  prodi:['d',1044,838,1251,111,350,423,660,764,1091,1185,91,129,64,28,145,98],
  randolph:['e',823,526,1118,254,613,650,843,998,1210,1350,75,155,61,34,151,80]
}
const alternate={
  conis:['i',224,0,444,47,286,344,611,743,1040,1194,81,151,73,29,136,120],
  baby5:['i',626,412,822,47,292,350,611,744,788,1194,90,151,71,29,143,128],
  monet:['i',1033,823,1254,47,286,397,611,753,1007,1194,92,140,75,29,149,116],
  nami:['j',209,6,405,56,304,371,634,757,843,1194,84,162,85,26,142,128],
  isuka:['j',627,359,895,54,300,378,635,754,844,1194,90,148,80,26,140,128],
  carina:['j',1048,850,1246,57,300,377,630,749,1083,1195,94,154,70,26,148,119],
  sanji:['k',224,14,415,73,317,361,645,771,1101,1209,78,159,57,29,135,118],
  zoro:['k',625,425,826,73,319,360,642,764,1111,1209,76,156,64,29,136,117],
  luffy:['k',1030,831,1244,73,309,372,642,760,1113,1209,81,158,66,29,131,116],
  deuce:['l',217,12,412,66,298,395,637,753,923,1206,78,144,58,25,136,94],
  momonga:['l',625,414,831,66,299,381,636,756,1102,1206,79,141,56,25,132,108],
  prodi:['l',1033,833,1250,66,299,381,636,756,1102,1206,82,141,56,25,133,109]
}
const unpack=([name,c,l,r,n,e,w,a,k,s,b,wa,palm,ankle,neck,shoulder,hip],id)=>({name,c,l,r,n,e,w,a,k,s,b,wa,palm,ankle,neck,shoulder,hip,id})
export const textureRefs=cuts.map(unpack)
const female=['conis','baby5','monet','nami','carina','isuka']
const registry={}
for(const [group,other] of [[tailored,false],[alternate,true]])for(const [key,coords] of Object.entries(group)){
  const t=unpack(coords,textureRefs.length)
  t.name='cut-'+t.name
  t.key=key
  t.variant=other
  t.female=female.includes(key)!==other
  const pair=registry[key]??=[]
  pair[+t.female]=t
  textureRefs.push(t)
}
export function garment(key,frame){
  const pair=registry[key]
  return pair?.[+(frame==='female')]||pair?.find(Boolean)
}
