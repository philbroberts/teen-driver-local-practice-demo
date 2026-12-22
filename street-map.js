/* Local preview only. No map requests or location tracking. */
function streetMap(card, row, initialFilter=0) {
  const [, , first, second, total, left, following, points] = row
  if (!points || !window.streetRoads) return
  const root = document.createElement('div')
  root.className = 'street-map'
  root.innerHTML = `
    <div class="filters" role="group" aria-label="Collision pattern"></div>
    <svg viewBox="0 0 640 430" role="group" tabindex="0"></svg>
    <div class="map-tools">
      <button type="button" aria-label="Zoom in">+</button>
      <button type="button" aria-label="Zoom out">&minus;</button>
      <button type="button">Fit reports</button>
      <span aria-live="polite"></span>
    </div>
    <aside class="conversation" aria-live="polite"><strong></strong><blockquote></blockquote><p></p></aside>
    <p class="map-note">Tap a circle to zoom. Drag or use arrow keys to move the map. Nearby points are grouped on screen. Reported coordinates are approximate. Lines show current streets where available, not historical layouts or vehicle paths.</p>
    <small></small>`
  card.append(root)
  const svg = root.querySelector('svg')
  svg.setAttribute('aria-label', 'Reported crash locations near '+first+' and '+second)
  const prompts = [
    ['Start with the place', 'Can you show me which way we came from last time?', 'Let your teen point it out. Then choose a pattern above to explore together.'],
    ['One went straight, one turned left', 'From where we sat, what could you tell about the car coming toward us?', 'Give your teen the first word. Then share a time you found it hard to judge how quickly a car was approaching.'],
    ['Rear-end or straight-versus-stopped reports', 'What was the first clue that traffic ahead was slowing?', 'Compare what each of you noticed. If traffic was moving freely that day, think back to a time you saw a line of cars here.'],
    ['Other collision patterns', 'What do you remember seeing here that surprised you?', 'These reports cover several situations. A dot alone cannot tell us what happened. Share a moment when you changed your mind about what another driver might do.']
  ]
  const colors = ['#123e39','#a34418','#125cac','#64517b']
  const names = ['All','Left turn across traffic','Following or stopped','Other']
  const counts = [total,left,following,total-left-following]
  const status = root.querySelector('span')
  const controls = root.querySelectorAll('.map-tools button')
  const meters = 111195
  const xScale = meters*Math.cos(points[0][1]*Math.PI/180)
  const xs = points.map(p=>p[0]), ys = points.map(p=>p[1])
  const west=Math.min(...xs), east=Math.max(...xs), south=Math.min(...ys), north=Math.max(...ys)
  const width=Math.round(Math.max(310,Math.min(640,svg.getBoundingClientRect().width)))
  const mid=width/2
  svg.setAttribute('viewBox','0 0 '+width+' 430')
  const base=Math.max(0.65,(east-west)*xScale/(width-80),(north-south)*meters/330)
  const diagonal=Math.hypot((east-west)*xScale,(north-south)*meters)
  if(diagonal>1000){
    const warning=document.createElement('p')
    warning.className='spread-note'
    warning.textContent='These reports cover a wide area. Zoom in to find the crossing you remember. The totals include every location shown in the full view.'
    root.prepend(warning)
  }
  let cx,cy,scale,filter=initialFilter
  const roads = window.streetRoads.filter(([, ,line])=>line.some(([x,y])=>
    x>=west-0.006 && x<=east+0.006 && y>=south-0.006 && y<=north+0.006))
  function fit(){
    cx=(west+east)/2; cy=(north+south)/2; scale=base
    draw()
  }
  function add(tag,attrs,text){
    const node=document.createElementNS('http://www.w3.org/2000/svg',tag)
    for(const [k,v] of Object.entries(attrs)) node.setAttribute(k,v)
    if(text!=null) node.textContent=text
    svg.append(node)
    return node
  }
  function draw(){
    svg.replaceChildren()
    const prompt=root.querySelector('.conversation')
    const [heading,question,tip]=prompts[filter]
    prompt.querySelector('strong').textContent=heading
    prompt.querySelector('blockquote').textContent='“'+question+'”'
    prompt.querySelector('p').textContent=tip
    const project=([x,y])=>[mid+(x-cx)*xScale/scale,215-(y-cy)*meters/scale]
    const groups=[],sources=new Set(), labels=new Map()
    let visible=0
    for(const [name,source,line] of roads){
      const path=line.map(project)
      if(path.every(([x])=>x<0)||path.every(([x])=>x>width)||
         path.every(([,y])=>y<0)||path.every(([,y])=>y>430)) continue
      sources.add(source)
      const main=name===first||name===second
      add('polyline',{points:path.map(p=>p.join(',')).join(' '),fill:'none',stroke:main?'#91a99c':'#c7d1c9','stroke-width':main?9:4})
      if(!name) continue
      for(let i=1;i<path.length;i++){
        const [x0,y0]=path[i-1], [dx,dy]=[path[i][0]-x0,path[i][1]-y0]
        const steps=Math.min(100,Math.max(1,Math.ceil(Math.hypot(dx,dy)/30)))
        const margin=name.length*4.8+6
        for(let t=0;t<=steps;t++){
          const x=x0+dx*t/steps,y=y0+dy*t/steps
          if(x<margin||x>width-margin||y<42||y>388) continue
          if(!labels.has(name))labels.set(name,[])
          labels.get(name).push({x,y,score:Math.hypot(x-mid,y-215),main,margin})
        }
      }
    }
    for(const [lon,lat,kind,n] of points){
      if(filter && kind!==filter) continue
      const [x,y]=project([lon,lat])
      if(x<0||x>width||y<0||y>430) continue
      visible+=n
      let group=groups.find(g=>Math.hypot(g.x-x,g.y-y)<34)
      if(!group){ group={x,y,lon,lat,n:0};groups.push(group) }
      group.n+=n
    }

    const used=[]
    for(const [name,choices] of [...labels].sort((a,b)=>Number(b[1][0].main)-Number(a[1][0].main))){
      if(used.length>=6)break
      const p=choices.sort((a,b)=>b.score-a.score).find(c=>
        !used.some(q=>Math.abs(c.x-q.x)<c.margin+q.margin&&Math.abs(c.y-q.y)<30)&&
        !groups.some(g=>Math.abs(g.x-c.x)<c.margin+16&&Math.abs(g.y-c.y)<30))
      if(!p)continue
      used.push(p)
      add('text',{x:p.x,y:p.y,'text-anchor':'middle','font-size':16,'font-weight':650,stroke:'#f2f5eb','stroke-width':5,'paint-order':'stroke',fill:'#314c42'},name)
    }
    for(const g of groups){
      const circle=add('circle',{cx:g.x,cy:g.y,r:g.n>1?16:12,fill:colors[filter],stroke:'white','stroke-width':2,tabindex:0,role:'button','aria-label':g.n+' reports, zoom here'})
      if(g.n>1) add('text',{x:g.x,y:g.y+5,fill:'white','font-size':14,'text-anchor':'middle','font-weight':700,'pointer-events':'none'},g.n)
      circle.onclick=e=>{
        if(moved && e.detail)return
        cx=g.lon;cy=g.lat;scale=Math.max(.05,scale/2);draw()
        status.textContent+=' | Selected group: '+g.n
      }
      circle.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();circle.onclick()}}
    }
    const distance=[5,10,25,50,100,250,500,1000,2500,5000,10000].filter(m=>m/scale<130).pop()||5
    add('path',{d:'M18 410 h'+distance/scale,stroke:'#14372e','stroke-width':4})
    add('text',{x:18,y:401,'font-size':16,fill:'#14372e'},distance+' m')
    add('text',{x:width-50,y:27,'font-size':18,fill:'#14372e'},'N ↑')
    status.textContent=visible+' of '+counts[filter]+' reports in view'
    controls[0].disabled=scale<=.05
    controls[1].disabled=scale>=base*2
    root.querySelector('small').textContent=sources.size?'Street lines · '+[...sources].map(s=>s==='austin_ctn'?'City of Austin':s.replace('txdot','TxDOT').replaceAll('_',' ')).join(', '):'No street lines available at this scale.'
  }
  let drag=null, moved=false
  function pan(dx,dy){
    cx=Math.max(west-.0006,Math.min(east+.0006,cx-dx*scale/xScale))
    cy=Math.max(south-.0006,Math.min(north+.0006,cy+dy*scale/meters))
    draw()
  }
  svg.onkeydown=e=>{
    const delta={ArrowLeft:[60,0],ArrowRight:[-60,0],ArrowUp:[0,60],ArrowDown:[0,-60]}[e.key]
    if(delta){e.preventDefault();pan(...delta);svg.focus({preventScroll:true})}
  }
  svg.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return
    moved=false
    drag={x:e.clientX,y:e.clientY,id:e.pointerId}
  }
  svg.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(!moved&&Math.hypot(dx,dy)<6)return
    if(!moved)svg.setPointerCapture(e.pointerId)
    moved=true
    drag.x=e.clientX;drag.y=e.clientY
    const ratio=width/svg.getBoundingClientRect().width
    pan(dx*ratio,dy*ratio)
  }
  svg.onpointerup=svg.onpointercancel=svg.onlostpointercapture=()=>{drag=null}
  svg.onpointerleave=()=>{if(!moved)drag=null}
  names.forEach((name,i)=>{
    if(!counts[i])return
    const button=document.createElement('button')
    button.dataset.pattern=i
    button.type='button'
    button.textContent=name+' ('+counts[i]+')'
    button.style.setProperty('--ink',colors[i])
    button.setAttribute('aria-pressed',String(i===filter))
    button.onclick=()=>{
      root.querySelectorAll('.filters button').forEach(b=>b.setAttribute('aria-pressed',String(b===button)))
      filter=i;draw()
      if((i===1||i===2)&&saved.has(row)){
        saved.set(row,i)
        updateSelection()
      }
    }
    root.querySelector('.filters').append(button)
  })
  controls[0].onclick=()=>{scale=Math.max(.05,scale/2);draw()}
  controls[1].onclick=()=>{scale=Math.min(base*2,scale*2);draw()}
  controls[2].onclick=fit
  fit()
}
