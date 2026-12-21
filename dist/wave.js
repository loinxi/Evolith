// The two ribbons share a horizon. Their particles are drawn into cached layers.
(()=>{
const c=document.getElementById('wave'),ctx=c.getContext('2d'),tau=Math.PI*2
let seed=1193
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
function render(){
 const w=c.clientWidth,h=c.clientHeight,d=Math.min(devicePixelRatio,2)
 if(!w||!h)return
 c.width=w*d;c.height=h*d;ctx.scale(d,d);seed=1193
 ctx.globalCompositeOperation='lighter'
 const s=Math.min(w/1150,1.25), amp=Math.max(.58,s)
 for(let i=0;i<w*h/930;i++){
  let x=random()*w,y=random()*h,r=random()**5*1.2+.23
  ctx.fillStyle='rgba(182,179,255,'+(.09+random()*.52)+')'
  ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill()
 }
 for(let side=0;side<2;side++){
  ctx.save()
  if(side){ctx.translate(w,0);ctx.scale(-1,1)}
  const length=w*.63
  function field(t,v){
   const crest=side?.145:.065
   const ridge=Math.exp(-((t-crest-.16*v)**2)/.048)
   const base=h*.70+amp*(62*Math.sin(5.7*t-.7+side*.12)-157*ridge+27*Math.sin(9*t+v*2+side))
   return base+amp*(v*(162*Math.cos(4*t+side*.6)+33)+v*v*(70-143*t)+55*Math.sin(v*3+t*6))
  }
  const colors=side?['107,76,243','151,97,255','117,127,255']:['47,99,255','97,126,255','126,94,251']
  const grad=ctx.createLinearGradient(0,0,length,0)
  grad.addColorStop(0,'#a198ff');grad.addColorStop(.25,'#afafff');grad.addColorStop(.8,'#493697');grad.addColorStop(1,'#0a072200')
  for(let j=0;j<115;j++){
   const v=j/114-.47
   const power=Math.exp(-v*v*35)
   ctx.beginPath()
   for(let x=0;x<=length;x+=3)ctx.lineTo(x,field(x/length,v))
   ctx.strokeStyle=grad;ctx.globalAlpha=.026+.079*power;ctx.lineWidth=.62;ctx.stroke()
   if(j%3===0){ctx.globalAlpha=.007+.028*power;ctx.lineWidth=8+power*17;ctx.stroke()}
  }
  ctx.globalAlpha=1
  for(let j=0;j<length*49;j++){
   const t=random(),x=t*length,v=(random()+random()-1)*.68
   const r=.23+random()**4*1.12
   const y=field(t,v)+(random()-.5)*(3+Math.abs(v)**2*400)
   ctx.fillStyle='rgba('+colors[j%3]+','+(.08+random()*.79)*(1-t**1.7)+')'
   ctx.fillRect(x,y,r,r)
  }
  ctx.restore()
 }
}
let timer;addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(render,120)});render()
})()
