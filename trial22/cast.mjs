import {fresh,parseRecord} from '../creator/dist/model.mjs'
// Ten original studio builds. Their alternate looks are intentionally sparse.
const people=[
  ['Sable Wick','Player','Beacon keeper','She can read a ship’s home port in the rhythm of its signal lamp.',
    {frame:'female',height:163,build:'lean',skin:'umber',face:'heart',hair:'braids',hairColor:'wheat',eyes:'green',eyeShape:'lifted',expression:'happy',earrings:'hoops',tattoo:'stars',top:'scout',bottom:'trousers',footwear:'deck',wrist:'matched',cloak:'compass',dye:'indigo'},
    {hair:'topknot',expression:'stern',goggles:'aviators',top:'guard',cloak:'cape',dye:'ochre',weapon:'staff'}],
  ['Flint Marrow','NPC','Chain ferryman','He keeps one spare link for every boat lost on the crossing.',
    {template:'giant',height:202,build:'stocky',neck:'shorter',neckWidth:'wide',skin:'clay',age:'mature',face:'wide',nose:'broad',beard:'full',hair:'crop',hairColor:'silver',eyeShape:'hooded',eyes:'amber',top:'guard',bottom:'ranger',wrist:'matched',footwear:'boots',cloak:'none',dye:'forest'},
    {expression:'happy',top:'scout',bottom:'trousers',wrist:'leather',cloak:'mantle',dye:'ivory',eyewear:'readers'}],
  ['Oona Brine','Player','Reef cartographer','She maps the channels that disappear at low tide.',
    {template:'aquatic',height:185,frame:'female',build:'muscular',skin:'ocean',face:'angular',ears:'fins',tail:'finned',hair:'breeze',hairColor:'snow',eyeShape:'sharp',eyes:'violet',top:'guard',bottom:'ranger',wrist:'steel',cloak:'none',footwear:'travel',tattoo:'wave',dye:'marine'},
    {hair:'crop',expression:'happy',top:'wrap',bottom:'shorts',dye:'oxblood',earrings:'ruby',footwear:'bare'}],
  ['Kit Tallow','NPC','Candle maker','A row of blue candles in his shop window means a ship is overdue.',
    {template:'feral',height:150,build:'lean',skin:'honey',face:'soft',eyes:'blue',eyeShape:'round',hair:'shag',hairColor:'copper',tail:'brush',mouth:'wide',top:'scout',bottom:'shorts',wrist:'linen',footwear:'travel',cloak:'scarf',dye:'ochre',expression:'happy'},
    {hairColor:'ink',expression:'sad',top:'wrap',bottom:'trousers',cloak:'none',dye:'indigo',eyewear:'wire'}],
  ['Iris Bellweather','Player','Storm herald','She calls the last boat home with a brass bell wedged into the cliff.',
    {frame:'female',height:193,build:'stocky',skin:'sage',age:'mature',face:'classic',eyes:'amber',hair:'long',hairColor:'plum',mouth:'full',earrings:'sapphire',horns:'ram',top:'wrap',bottom:'trousers',cloak:'mantle',footwear:'boots',wrist:'leather',dye:'violet'},
    {template:'giant',hair:'braids',expression:'stern',top:'guard',bottom:'plate',wrist:'steel',cloak:'cape',footwear:'greaves',dye:'onyx'}],
  ['Dorian Salt','NPC','Retired quartermaster','He settles arguments with a ledger full of very small handwriting.',
    {height:172,build:'average',skin:'bronze',age:'elder',face:'long',nose:'long',eyeShape:'gentle',eyes:'grey',eyewear:'readers',beard:'silverbeard',hair:'bald',hairColor:'silver',wrist:'matched',top:'scout',bottom:'trousers',footwear:'deck',cloak:'compass',dye:'ivory'},
    {expression:'stern',eyewear:'none',top:'guard',cloak:'scarf',bottom:'ranger',dye:'marine',weapon:'sword'}],
  ['Nox Peel','Player','Rigging runner','He wins bets by tying a bowline with his feet while hanging from a yardarm.',
    {height:177,build:'muscular',skin:'ebony',face:'angular',nose:'straight',eyes:'blue',hair:'topknot',hairColor:'denim',scar:'brow',beard:'goatee',top:'guard',bottom:'ranger',wrist:'matched',footwear:'boots',cloak:'none',dye:'oxblood'},
    {template:'feral',expression:'stern',hair:'shag',hairColor:'silver',tail:'brush',bottom:'plate',footwear:'greaves',cloak:'mantle',weapon:'bow',dye:'forest'}],
  ['Pearl Knell','NPC','Night violinist','Her encore always ends with the third toll of the lighthouse bell.',
    {template:'skeletal',frame:'female',height:188,build:'lean',skin:'porcelain',face:'long',hair:'bob',hairColor:'ink',eyewear:'shades',eyes:'violet',earrings:'ruby',top:'basic',bottom:'base',cloak:'cape',wrist:'bare',footwear:'bare',dye:'onyx'},
    {template:'humanoid',expression:'happy',eyewear:'none',skin:'lilac',hair:'long',top:'guard',bottom:'trousers',footwear:'travel',wrist:'matched',cloak:'scarf',dye:'violet'}],
  ['Reva Kite','Player','Breakwater mason','She leaves tiny stone fish in the joints of every wall she builds.',
    {height:168,frame:'female',build:'average',skin:'peach',face:'soft',nose:'button',hair:'pixie',hairColor:'auburn',eyes:'green',eyeShape:'round',expression:'stern',bandage:'bridge',top:'guard',bottom:'plate',footwear:'greaves',wrist:'steel',cloak:'none',dye:'ochre'},
    {hair:'bob',expression:'happy',bandage:'none',top:'scout',bottom:'shorts',footwear:'deck',wrist:'bare',cloak:'compass',dye:'forest'}],
  ['Vale Skerry','NPC','Tide judge','A single shell on the courthouse steps summons him to settle a salvage claim.',
    {template:'aquatic',height:211,build:'stocky',neckWidth:'wide',skin:'slate',face:'wide',age:'mature',eyes:'amber',eyewear:'wire',hair:'swept',hairColor:'moss',beard:'imperial',top:'guard',bottom:'trousers',footwear:'travel',cloak:'mantle',wrist:'steel',tail:'finned',dye:'marine'},
    {expression:'stern',eyewear:'none',top:'guard',bottom:'ranger',cloak:'cape',dye:'oxblood',weapon:'staff'}]
]
export const crew=people.map(([name,role,trade,lore,base,alternate])=>{
  const c=fresh()
  return {trade,doc:parseRecord({...c,name,role,world:{...c.world,lore},base:{...c.base,...base},alternate})}
})
