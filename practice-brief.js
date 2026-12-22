/* Keep the family's choices in this tab only. */
const saved = new Map()
const builder = document.getElementById('builder')
const brief = document.getElementById('brief')
const sheets = document.getElementById('sheets')
const openBrief = document.getElementById('openBrief')
const statusLine = document.getElementById('selection')
let returnTo

function focusFor(row) {
  return row[5] >= row[6] ? 1 : 2
}
function crossing(row) {
  return row[2]+' & '+row[3]
}
function updateSelection() {
  openBrief.disabled = !saved.size
  statusLine.textContent = saved.size ? saved.size+' saved for this briefing' : 'Choose a crossing below to get started.'
  const quick=document.getElementById('quickBrief')
  quick.hidden=!saved.size
  quick.textContent='View briefing ('+saved.size+')'
  const list = document.getElementById('chosen')
  list.replaceChildren()
  for (const [row,focus] of saved) {
    const entry=document.createElement('div')
    entry.className='saved-row'
    const name=document.createElement('strong')
    name.textContent=crossing(row)
    const topic=document.createElement('select')
    topic.setAttribute('aria-label','Briefing topic for '+crossing(row))
    for(const [id,label] of [[1,'Left turns'],[2,'Following or stopped traffic']]){
      if(row[id+4])topic.add(new Option(label+' ('+row[id+4]+')',id,false,focus===id))
    }
    topic.onchange=()=>{
      saved.set(row,Number(topic.value))
      const card=[...document.querySelectorAll('.save-place')].find(b=>b.place===row)?.parentElement
      card?.querySelector('[data-pattern="'+topic.value+'"]')?.click()
    }
    const remove = document.createElement('button')
    remove.type='button'
    remove.textContent='Remove'
    remove.setAttribute('aria-label','Remove '+crossing(row))
    remove.onclick=()=>{saved.delete(row);updateSelection()}
    entry.append(name,topic,remove)
    list.append(entry)
  }
  document.querySelectorAll('.save-place').forEach(button=>{
    const added=saved.has(button.place)
    button.setAttribute('aria-pressed',String(added))
    button.parentElement.querySelector('.saved-topic').textContent=added?'In your briefing · '+(saved.get(button.place)===1?'Left turns':'Following or stopped traffic'):''
    button.textContent=added?'Remove from briefing':'+ Add to briefing'
  })
}
function addChoice(card,row) {
  const button=document.createElement('button')
  button.type='button'
  button.className='save-place'
  button.place=row
  button.onclick=()=>{
    if(saved.has(row)) saved.delete(row)
    else {
      const chosen=card.querySelector('.filters [aria-pressed=true]')?.dataset.pattern
      saved.set(row,chosen==='1'||chosen==='2'?Number(chosen):focusFor(row))
    }
    updateSelection()
  }
  const note=document.createElement('small')
  note.className='saved-topic'
  card.append(button,note)
}
function buildBrief() {
  if(!saved.size)return
  returnTo=window.scrollY
  builder.hidden=true
  brief.hidden=false
  sheets.replaceChildren()
  let number=0
  for(const [row,focus] of saved){
    const page=document.createElement('section')
    page.className='sheet'
    page.innerHTML=`
      <small class="folio"></small><h2></h2><p class="location"></p>
      <p>Before you drive, ask your teen to point out the approach they remember. Then look at the reports together.</p>
      <div class="brief-map"></div>
      <p class="fact"></p>
      <div class="family-talk"></div>
      <p><b>After a familiar trip</b> · Once parked, compare what each of you noticed. Your teen can ride along as a passenger. There’s no need to visit this crossing.</p>
      <div class="note">One thing we’ll look for next time</div>
      <small>TxDOT CRIS · 2016–2025 · All ages. Counts cover reports with usable locations naming both streets, sometimes across multiple crossings. Dots group approximate locations. Street lines show current geography. These records cannot establish fault or predict risk. Instructor review pending.</small>`
    page.querySelector('.folio').textContent='LOCAL PRACTICE   /   GREATER AUSTIN   •   '+(++number)+' OF '+saved.size
    page.querySelector('h2').textContent=crossing(row)
    page.querySelector('.location').textContent=row[0]+' · '+row[1]+' COUNTY'
    sheets.append(page)
    streetMap(page.querySelector('.brief-map'),row,focus)
    const map=page.querySelector('.street-map')
    const talk=map.querySelector('.conversation')
    page.querySelector('.family-talk').append(talk)
    const image=map.querySelector('svg')
    image.removeAttribute('tabindex')
    image.setAttribute('role','img')
    image.querySelectorAll('circle').forEach(c=>{
      c.removeAttribute('tabindex');c.removeAttribute('role')
    })
    const source=map.querySelector('small').textContent
    map.replaceWith(image.cloneNode(true))
    page.querySelector('small:last-child').append(' '+source+'.')
    page.querySelector('.fact').textContent=row[focus+4]+' of '+row[4]+' reports '+(focus===1?
      'describe opposing vehicles, one turning left and the other going straight.':
      'describe rear-end or straight-versus-stopped collisions.')+' The map shows this group.'
  }
  window.scrollTo(0,0)
  document.getElementById('editBrief').focus({preventScroll:true})
}
document.getElementById('quickBrief').onclick=buildBrief
openBrief.onclick=buildBrief
document.getElementById('editBrief').onclick=()=>{
  brief.hidden=true;builder.hidden=false;sheets.replaceChildren()
  window.scrollTo(0,returnTo);openBrief.focus({preventScroll:true})
}
document.getElementById('printBrief').onclick=()=>window.print()
document.getElementById('interest').onchange=()=>{
  document.getElementById('makeResponse').disabled=false
  document.getElementById('response').hidden=true
}
document.getElementById('makeResponse').onclick=()=>{
  const interest=document.getElementById('interest').value
  const response=document.getElementById('response')
  response.hidden=false
  const tried=document.getElementById('tried').value
  response.value=['Greater Austin practice briefing',tried,interest,'What worked or got in the way? '].filter(Boolean).join('\n')
  response.focus()
}
