/* New families have independent geometry, motion and object behavior. Versioned deterministic variants. */
const FAMILIES=Object.freeze([
 ['geode','Hollow aurora','A small cave keeping a private dawn.','investigate','crystal'],
 ['crystal','Choir quartz','It hums a different note when a friend comes close.','show','prism'],
 ['fossil','Spiral of yesterday','A creature that learned to curl before time learned to pass.','investigate','spiral'],
 ['flower','Lantern orchid','It opens only when it feels watched kindly.','rest','petals'],
 ['celestial','Pocket Saturn','Its rings are patiently sweeping up stardust.','orbit','planet'],
 ['star','Fallen wish','A warm point of light that forgot what it was wishing for.','chase','star'],
 ['relic','Sleeping compass','The needle points toward somewhere that misses you.','investigate','compass'],
 ['living','Moss wanderer','An unhurried tuft with very important places to be.','chase','moss'],
 ['egg','Rain egg','Something inside is dreaming about the sea.','rest','egg'],
 ['shell','Tide whisper','Hold it close. There is a very small ocean in there.','show','shell'],
 ['dimension','Impossible window','One corner is always a little farther away than it should be.','investigate','cube'],
 ['oddity','Royal teaspoon','It expects to be addressed with proper ceremony.','play','spoon'],
 ['keepsake','Two-light knot','Made where two creatures left their light tangled together.','show','knot'],
 ['comet','Unfinished journey','Its tail is a map of all the places it has not been.','chase','comet'],
 ['bell','Silent bell','Its sound arrives as a feeling of being welcome.','play','bell'],
 ['seed','World seed','A landscape too young to know which way is up.','rest','seed']
].map(([id,name,note,behavior,shape])=>Object.freeze({id,name,note,behavior,shape})));
function hash(s){let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}
function find(seed,index=0,family){
 const h=hash(`eyes-discovery-v1:${seed}:${index}`),f=FAMILIES.find(x=>x.id===family)||FAMILIES[h%FAMILIES.length];
 return Object.freeze({id:`world.v1.${f.id}.${h.toString(16).padStart(8,'0')}`,family:f.id,name:f.name,note:f.note,behavior:f.behavior,shape:f.shape,seed:h,hue:(h>>>8)%360,facets:5+(h>>>16)%7,sat:40+(h>>>24)%45,orbit:.5+((h>>>12)%100)/100,pattern:['veined','constellated','banded','hollow'][h%4],energy:['breathing','orbiting','flickering','sleeping'][(h>>>4)%4],rarity:(h>>>20)%11===0?'unusual':'familiar'});
}
const TAU=Math.PI*2;
function paint(c,item,x,y,size,time=0,reduced=false){
 const t=reduced?0:time/1000,h=item.hue,ink=`hsl(${h} 75% 75%)`,accent=`hsl(${(h+55)%360} 80% 64%)`;
 c.save();c.translate(x,y);c.scale(size/50,size/50);c.lineWidth=1.4;c.strokeStyle=ink;c.fillStyle=`hsla(${h} 50% 30% / .65)`;c.shadowColor=ink;c.shadowBlur=8;
 const path=(pts,fill=true)=>{c.beginPath();pts.forEach(([a,b],i)=>i?c.lineTo(a,b):c.moveTo(a,b));c.closePath();if(fill)c.fill();c.stroke();};
 const ellipse=(x,y,rx,ry,a=0,fill=true)=>{c.beginPath();c.ellipse(x,y,rx,ry,a,0,TAU);if(fill)c.fill();c.stroke();};
 switch(item.shape){
  case 'crystal':{const n=item.facets+3,outer=[],inner=[];for(let i=0;i<n;i++){const a=i/n*TAU,rr=34+Math.sin(i*4+item.seed)*4;outer.push([Math.cos(a)*rr,Math.sin(a)*rr*.86]);inner.push([Math.cos(a)*(rr-12),Math.sin(a)*(rr-12)*.8]);}path(outer);c.fillStyle=`hsl(${h} 35% 9%)`;path(inner);c.strokeStyle=accent;for(let i=0;i<n;i++){const a=i/n*TAU;c.beginPath();c.moveTo(...inner[i]);c.lineTo(Math.cos(a)*12,Math.sin(a)*10);c.stroke();}c.fillStyle=accent;ellipse(0,0,4+Math.sin(t)*.7,3);break;}
  case 'prism':{const count=2+item.facets%4;for(let i=0;i<count;i++){const dx=(i-(count-1)/2)*14,dy=(i%2)*10,height=26+(i*7+item.facets)%19;path([[dx-10,dy+24],[dx-12,dy-9],[dx,dy-height],[dx+10,dy-8],[dx+8,dy+24]]);c.beginPath();c.moveTo(dx,dy-height);c.lineTo(dx,dy+21);c.stroke();}break;}
  case 'spiral':{c.beginPath();for(let i=0;i<250;i++){const a=i/250*TAU*(2.4+item.facets*.08),r=i/250*35;const x=Math.cos(a)*r,y=Math.sin(a)*r*.8;i?c.lineTo(x,y):c.moveTo(x,y);}c.stroke();for(let i=0;i<12;i++){const a=i*.52;path([[Math.cos(a)*30,Math.sin(a)*24],[Math.cos(a+.07)*40,Math.sin(a+.07)*31],[Math.cos(a+.2)*33,Math.sin(a+.2)*27]],false);}break;}
  case 'shell':{const points=[[0,29]],ribs=item.facets+3;for(let i=0;i<=ribs;i++){const a=Math.PI+i/ribs*Math.PI,rr=36+(i%2)*3;points.push([Math.cos(a)*rr,Math.sin(a)*rr*.8-2]);}points.push([0,29]);path(points);for(let i=1;i<ribs;i++){const a=Math.PI+i/ribs*Math.PI;c.beginPath();c.moveTo(0,27);c.quadraticCurveTo(Math.cos(a)*20,2,Math.cos(a)*36,Math.sin(a)*29-2);c.stroke();}c.fillStyle=accent;ellipse(0,13,6,5);break;}
  case 'petals':for(let i=0;i<item.facets;i++){const a=i/item.facets*TAU+t*.05;c.save();c.rotate(a);ellipse(0,-18,8,22,Math.sin(t+i)*.06);c.restore();}c.fillStyle=accent;ellipse(0,0,6,6);break;
  case 'planet':ellipse(0,0,24,24);ellipse(0,1,46,12,-.3,false);for(let i=-1;i<=1;i++)ellipse(0,i*8,22,3,-.15,false);break;
  case 'star':{const pts=[];for(let i=0;i<10;i++){const a=i/10*TAU-Math.PI/2,r=i%2?15:36;pts.push([Math.cos(a)*r,Math.sin(a)*r]);}path(pts);ellipse(0,0,6+Math.sin(t)*2,6+Math.sin(t)*2,0,false);break;}
  case 'compass':ellipse(0,0,31,31);path([[0,-29],[7,0],[0,22],[-7,0]]);ellipse(0,0,4,4);break;
  case 'moss':for(let i=0;i<9;i++){c.fillStyle=`hsl(${110+i*6} 32% ${25+i*3}%)`;ellipse(Math.sin(i*4)*22,Math.cos(i*3)*15,10,12);}c.fillStyle='#d9f9df';ellipse(-7,-2,2,3);ellipse(8,-2,2,3);break;
  case 'egg':ellipse(0,0,23,32);c.strokeStyle=accent;c.beginPath();for(let i=0;i<9;i++){const x=-21+i*5,y=Math.sin(i*2)*5;i?c.lineTo(x,y):c.moveTo(x,y);}c.stroke();ellipse(-7,-14,4,8,.5,false);break;
  case 'cube':path([[-28,-18],[8,-32],[30,-9],[30,25],[-7,34],[-28,12]]);path([[-28,-18],[-6,4],[30,-9]],false);path([[-6,4],[-7,34]],false);ellipse(4,0,7,8,0,false);break;
  case 'spoon':ellipse(-2,-22,12,18,.3);path([[0,-3],[-5,36],[1,38],[4,-4]]);path([[-12,-35],[-13,-44],[-3,-39],[3,-47],[7,-37],[15,-41],[10,-30]]);break;
  case 'knot':for(let i=0;i<2;i++){c.strokeStyle=i?accent:ink;ellipse(i?12:-12,0,18,30,i?-.6:.6,false);}break;
  case 'comet':for(let i=0;i<5;i++){c.beginPath();c.moveTo(-20-i*5,24+i*3);c.quadraticCurveTo(-12+i*3,-2,25, -22);c.stroke();}ellipse(23,-21,12,12);break;
  case 'bell':path([[-25,16],[-17,-15],[-9,-28],[9,-28],[17,-15],[25,16]]);ellipse(0,16,25,6);ellipse(0,23+Math.sin(t*2)*2,4,6);break;
  case 'seed':ellipse(0,0,17,28,.4);c.beginPath();c.moveTo(-9,22);c.quadraticCurveTo(15,-4,5,-25);c.stroke();for(let i=0;i<3;i++)ellipse(9+i*6,-20-i*5,9,4,-.5);break;
 }
 c.shadowBlur=0;c.fillStyle=ink;for(let i=0;i<4;i++){const a=t*.25+i*2.4,r=40+(i%2)*7;ellipse(Math.cos(a)*r,Math.sin(a)*r*.7,1,1);}c.restore();
}

window.EyesWorldArt={find,paint,FAMILIES};
