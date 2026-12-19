// UniHub opening sequence. Runs independently of React so the app can boot underneath.
(() => {
  const html = document.documentElement
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  if (!['/', '/welcome', '/index.html'].includes(location.pathname) ||
      location.hash || motion.matches || html.dataset.motion === 'reduce') return
  const root = document.getElementById('root')
  const host = document.createElement('div')
  const shadow = host.attachShadow({mode:'open'})
  shadow.innerHTML = `<style>
    :host{position:fixed;inset:0;z-index:2147483646;display:block;direction:ltr;isolation:isolate;background:radial-gradient(ellipse at 50% 43%,#27476b 0,#10233f 44%,#050e1e 90%);overflow:hidden;color:#fff}
    canvas{position:absolute;inset:0;width:100%;height:100%}
    .stage{position:absolute;inset:0;display:grid;place-items:center;perspective:1450px}
    .volume{width:min(39vw,41vh,380px);aspect-ratio:3/4;position:relative;transform-style:preserve-3d;will-change:transform}
    .volume canvas{backface-visibility:hidden}
    .block{position:absolute;inset:1.2% 1.5% 1.2% 0;transform-style:preserve-3d}
    .edge{position:absolute;background:repeating-linear-gradient(90deg,#e6d4ac 0px,#fff7e3 1px,#d7bf91 2px);right:0;top:0;width:9%;height:100%;transform-origin:right;transform:rotateY(-90deg)}
    .spine{position:absolute;left:0;width:9%;height:100%;background:linear-gradient(90deg,#0b1831,#325179,#132340);transform-origin:left;transform:rotateY(90deg)}
    .floor{position:absolute;width:56%;height:7%;bottom:15%;left:22%;background:#010717;filter:blur(22px);border-radius:50%}
    .caption{position:absolute;bottom:8%;width:100%;text-align:center;font:600 11px/1.4 Arial,sans-serif;letter-spacing:.26em;color:#f5d794}
    button{position:absolute;right:max(20px,env(safe-area-inset-right));top:max(18px,env(safe-area-inset-top));padding:11px 17px;color:#fff;border:1px solid #ffffff50;border-radius:32px;background:#0d203955;font:14px Arial,sans-serif;cursor:pointer}
    button:hover,button:focus-visible{background:#fff;color:#13233f}
    @media(max-width:650px){.volume{width:min(44vw,36vh)}.caption{font-size:10px;bottom:12%}}
  </style>
  <canvas aria-hidden="true"></canvas><div class="floor"></div>
  <div class="stage" aria-hidden="true"><div class="volume"><div class="block"><div class="edge"></div><div class="spine"></div></div></div></div>
  <div class="caption">BAHRIA UNIVERSITY · KARACHI</div><canvas aria-hidden="true" style="pointer-events:none"></canvas><button>${html.lang==='ur'?'آگے بڑھیں':'Skip intro'}</button>`
  const book=shadow.querySelector('.volume'), [sky,fx]=shadow.querySelectorAll('canvas')
  const skip=shadow.querySelector('button'), old=html.style.overflow, inert=root.inert
  let frame, done=false, timer
  function finish(){
    if(done)return
    done=true
    cancelAnimationFrame(frame)
    clearTimeout(timer)
    html.style.overflow=old
    root.inert=inert
    host.remove()
    document.removeEventListener('keydown',key,true)
    motion.removeEventListener('change',finish)
  }
  function key(e){if(e.key==='Escape'){e.preventDefault();finish()}}
  skip.onclick=finish
  document.addEventListener('keydown',key,true)
  motion.addEventListener('change',finish)
  document.body.append(host)
  html.style.overflow='hidden'
  root.inert=true
  timer=setTimeout(finish,7500)
  const clamp=x=>Math.min(1,Math.max(0,x)), smooth=x=>(x=clamp(x),x*x*(3-2*x))
  const gold='#f6d487', navy='#112544', tau=2*Math.PI
  function line(c,points,color,width=2){
    c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
    c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  function drawBookFace(page){
    const a=document.createElement('canvas');a.width=600;a.height=800
    const c=a.getContext('2d')
    const cover=page<0
    const grad=c.createLinearGradient(0,0,600,800)
    grad.addColorStop(0,cover?'#284973':'#fffdf4');grad.addColorStop(1,cover?'#09172f':'#e7d9bc')
    c.fillStyle=grad;c.beginPath();c.roundRect(0,0,600,800,[5,20,20,5]);c.fill()
    for(let i=0;i<2800;i++){c.fillStyle=i%2?'#ffffff15':'#00000012';c.fillRect(Math.random()*596,Math.random()*797,2,1)}
    function type(str,y,size,font='Georgia',color=cover?gold:navy){
      c.fillStyle=color;c.font='bold '+size+'px '+font;c.textAlign='center';c.fillText(str,310,y,500)
    }
    if(cover){
      c.strokeStyle=gold;c.lineWidth=3;c.strokeRect(43,32,524,736);c.lineWidth=1;c.strokeRect(52,41,506,718)
      for(let [x,y] of [[69,58],[541,58],[69,742],[541,742]]){
        c.save();c.translate(x,y);c.rotate(Math.PI/4);c.fillStyle=gold;c.fillRect(-7,-7,14,14);c.restore()
      }
      for(let i=0;i<5;i++){
        c.beginPath();c.arc(310,214,99+i*7,0,tau);c.strokeStyle=i===0?gold:'#f6d48766';c.stroke()
      }
      c.lineCap='round';c.beginPath();c.moveTo(265,170);c.lineTo(265,226);c.arc(310,226,45,Math.PI,0,true);c.lineTo(355,170);c.lineWidth=23;c.strokeStyle='#f6c44a';c.stroke()
      c.beginPath();c.arc(310,229,11,0,tau);c.fillStyle='white';c.fill()
      type('UniHub',440,112);type('B  U  K  C',511,35,'Arial')
      line(c,[[177,565],[443,565]],gold)
      type('C A M P U S   G U I D E',638,23,'Arial')
      type('Bahria University Karachi',693,25)
      const fold=c.createLinearGradient(0,0,44,0)
      ;['#07142b','#44618a','#0c1930','#ffffff00'].forEach((v,i)=>fold.addColorStop(i/3,v))
      c.fillStyle=fold;c.fillRect(0,0,44,800)
    }else{
      const k=page%3
      type('U N I H U B     /     B U K C',87,20,'Arial','#926725')
      line(c,[[60,122],[540,122]],'#b39457')
      type(['Campus events','Your ticket','Campus map'][k],218,55)
      c.fillStyle='#18345a';c.beginPath();c.roundRect(65,271,470,300,14);c.fill()
      if(k===0){
        type('WORKSHOP',346,26,'Arial',gold);type('Design & AI',436,58,'Georgia','white')
        type('Computer Science',511,26,'Arial',gold)
      }else if(k===1){
        c.fillStyle='white';c.fillRect(187,308,226,226)
        c.fillStyle=navy
        for(let i=0;i<21;i++)for(let j=0;j<21;j++)if((i*j+3*i+j*j)%11<5)c.fillRect(195+i*10,316+j*10,10,10)
        for(let [x,y] of [[195,316],[335,316],[195,456]])for(let i=0;i<3;i++){c.fillStyle=i===1?'white':navy;c.fillRect(x+i*10,y+i*10,70-i*20,70-i*20)}
      }else{
        for(let i=0;i<4;i++)for(let j=0;j<3;j++){c.fillStyle='#47648a';c.fillRect(92+i*109,298+j*90,82,63)}
        line(c,[[115,534],[188,534],[188,374],[405,374],[405,330],[463,330]],gold,9)
        c.beginPath();c.arc(463,330,18,0,tau);c.fillStyle=gold;c.fill()
      }
      type(['Discover workshops','QR check-in','Step-free routes'][k],649,33)
      line(c,[[60,703],[540,703]],'#b39457');type('Bahria University Karachi',751,19,'Arial')
      
    }
    return a
  }
  const textures=[-1,0,1,2].map(drawBookFace)
  const layers=[]
  function sheet(texture,reverse=false){
    const a=document.createElement('canvas')
    a.width=600;a.height=800;const c=a.getContext('2d')
    c.drawImage(texture,0,0)
    if(texture!==textures[0]){
      // Bake the gutter into each side so it stays beside the spine.
      const x=reverse?600:0
      const g=c.createLinearGradient(x,0,reverse?420:180,0)
      g.addColorStop(0,'#37230966');g.addColorStop(.27,'#87591823');g.addColorStop(1,'#87591800')
      c.globalCompositeOperation='source-atop'
      c.fillStyle=g;c.fillRect(0,0,600,800)
    }
    a.style.transformOrigin='left center';book.append(a);return a
  }
  const rear=sheet(textures[0])
  for(let i=0;i<9;i++){
    const front=sheet(textures[i===0?0:1+(i-1)%3]),back=sheet(textures[1+(i+1)%3],true)
    if(i)for(const a of [front,back])a.style.cssText+=';height:97.6%;width:98.5%;top:1.2%'
    layers.push({front,back})
  }
  const stars=Array.from({length:145},()=>[Math.random(),Math.random(),Math.random(),Math.random()*tau])
  const sparks=stars.map(([x,y,z,a])=>[a,.26+.69*x,1+4*y,z*9])
  let W,H,unit
  function resize(){
    W=host.clientWidth;H=host.clientHeight;unit=book.offsetWidth
    const d=Math.min(1.5,devicePixelRatio,1600/Math.max(W,H))
    for(const el of [sky,fx]){el.width=W*d;el.height=H*d;el.getContext('2d').scale(d,d)}
    rear.style.transform='translateZ('+(-unit*.089)+'px) translateX(100%) rotateY(180deg)'
    layers.forEach(layer=>layer.progress=-1)
    const c=sky.getContext('2d')
    for(const [x,y,r] of stars){c.fillStyle='rgba(255,221,149,'+(.13+.55*r)+')';c.beginPath();c.arc(x*W,y*H,.3+r*1.25,0,tau);c.fill()}
    for(const r of [.36,.375,.57]){
      c.strokeStyle='#e4bf7420';c.beginPath();c.arc(W/2,H/2,Math.min(W,H)*r,0,tau);c.stroke()
    }
  }
  resize()
  const floor=shadow.querySelector('.floor'), caption=shadow.querySelector('.caption')
  // Keep the sequence continuous if app startup briefly blocks the main thread.
  let last, elapsed=0
  function render(now){
    if(done)return
    if(W!==host.clientWidth||H!==host.clientHeight)resize()
    if(last!==undefined)elapsed+=Math.min(64,now-last)
    last=now
    const t=elapsed/1000
    const phase=(start,duration)=>smooth((t-start)/duration)
    const fall=1-(1-clamp(t/1.54))**3
    const spin=1-(1-clamp(t/1.48))**2.4
    const settle=phase(.86,.49)-phase(1.35,.56)
    const open=phase(1.63,1.15), spread=phase(1.67,2.32)
    const zoom=phase(3.96,1.15), burst=clamp((t-4.08)/1.14)
    const y=-(1-fall)*(H*.59+unit)+unit*(.038*settle-.03*spread)
    const roll=-32+27*fall+2.4*settle+5*open
    const pitch=43-35*fall-3*settle+13*open-18*zoom
    const yaw=-371+360*spin+4*settle+11*open
    const mag=(.73+.27*fall)*(1+(W<650?.36:.11)*(1-open)+.045*spread+1.25*zoom)
    book.style.transform=`translateY(${y}px) rotateZ(${roll}deg) rotateX(${pitch}deg) rotateY(${yaw}deg) scale3d(${mag},${mag},${mag}) translateX(${50*open}%)`
    floor.style.opacity=fall*(1-zoom)*.66
    floor.style.transform='scaleX('+(.45+.35*fall+.36*open)+')'
    caption.style.opacity=1-phase(3.86,.53)

    // The heavier cover leads. The last leaves slow down as the book settles.
    const depth=unit*.089
    layers.forEach((layer,i)=>{
      const p=i===8?0:i===0?open:phase(1.97+(i-1)*.154+.003*(i-1)**2, .86+.022*i)
      if(layer.progress===p)return
      layer.progress=p
      const z=depth*((1-p)*(1-i/8)+p*i/8-1)
      const tr=`translateZ(${z}px) rotateY(${-179.6*p}deg)`
      layer.front.style.transform=tr
      layer.back.style.transform=tr+' translateX(100%) rotateY(180deg)'
    })
    if(burst>0){
      const c=fx.getContext('2d'), size=Math.hypot(W,H)
      const s=1-(1-burst*burst*(2-burst))**3
      c.clearRect(0,0,W,H);c.save();c.translate(W/2,H/2-unit*.03)
      c.globalAlpha=smooth(burst/.19)
      const g=c.createRadialGradient(0,0,0,0,0,size*(.025+s*.74))
      g.addColorStop(0,'#fffef4');g.addColorStop(.28,'#fff5cf');g.addColorStop(.62,'#f7bd51a8');g.addColorStop(1,'#ffba3600')
      c.fillStyle=g;c.fillRect(-W/2,-H/2-unit,W,H+unit)
      for(const [a,v,r,w] of sparks){
        c.save();c.rotate(a);c.translate(s*v*size,0);c.rotate(burst*w)
        c.fillStyle=w<3?'#fffaf0':'#ffd36e';c.fillRect(0,0,r*3,r);c.restore()
      }
      c.restore()
      host.style.opacity=1-phase(4.47,.72)
    }
    if(t>=5.19)finish()
    else frame=requestAnimationFrame(render)
  }
  frame=requestAnimationFrame(render)
})()
