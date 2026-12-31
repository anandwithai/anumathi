import {unlock, totp, validate, parseURI} from './core.js'
const $=id=>document.getElementById(id)
const message=text=>$('message').textContent=text
const storage='anumathi.v1'
let vault, saved, backup, session=0, last=Date.now(), camera=0, ticks=[]
const video=$('video')
function stop() {
  camera++
  video.srcObject?.getTracks().forEach(track=>track.stop())
  video.srcObject=null
  video.hidden=true
  $('scan').textContent='Scan QR'
}
function show(id) {
  stop()
  message('')
  for(const view of ['gate','home','editor']) $(view).hidden=view!==id
  $('lock').hidden=id==='gate'
  $('entry').reset()
  $('guide').textContent='Or enter your setup details below.'
  window.scrollTo(0,0)
}
function lock() {
  session++
  vault=backup=null
  ticks=[]
  $('cards').replaceChildren()
  $('search').value=''
  $('login').reset()
  $('go').disabled=false
  show('gate')
  try { saved=localStorage.getItem(storage) }
  catch { $('go').disabled=true;message('Enable site storage first.');return }
  if(saved) {
    $('title').textContent='Welcome back'
    $('info').textContent='Unlock your vault to see your codes.'
    $('pass').autocomplete='current-password'
    $('go').textContent='Unlock'
    $('again').hidden=$('restore').hidden=$('hint').hidden=true
  }
}
lock()
$('lock').onclick=lock
window.addEventListener('storage',e=>{if(!e.key || e.key===storage) lock()})
window.addEventListener('pagehide',lock)
document.onvisibilitychange=()=>{if(document.hidden && (vault || $('go').disabled)) lock()}
for(const type of ['pointerdown','keydown','scroll']) document.addEventListener(type,()=>last=Date.now())

$('backup').onchange=async e=>{
  const file=e.target.files[0], active=session
  e.target.value=''
  if(!file)return
  try {
    if(file.size>5000000)throw Error()
    const data=JSON.parse(await file.text())
    if(active!==session)return
    if(data.version!==1 || !data.data)throw Error()
    backup=data
    $('again').hidden=true
    $('title').textContent='Restore vault'
    $('info').textContent='Enter your backup passphrase. Reload to cancel.'
    $('go').textContent='Restore'
    message('')
  } catch { message('Select an Anumathi JSON backup.') }
}
$('login').onsubmit=async e=>{
  e.preventDefault()
  const pass=$('pass').value, active=session
  if(!saved && !backup && (pass.trim().length<12 || pass!==$('confirm').value))
    return message('Use at least 12 characters and match both entries.')
  $('go').disabled=true
  $('login').reset()
  message('Opening vault…')
  try {
    const candidate=await unlock(pass,saved?JSON.parse(saved):backup)
    const record=saved || await candidate.seal(candidate.accounts)
    if(active!==session)return
    if(localStorage.getItem(storage)!==saved)return lock()
    if(!saved)localStorage.setItem(storage,record)
    saved=record
    vault=candidate
    last=Date.now()
    home()
  } catch { if(active===session)message('Could not open vault. Check your passphrase, backup and browser storage.') }
  finally { $('go').disabled=false }
}
async function save(accounts) {
  const active=session
  try {
    const record=await vault.seal(accounts)
    if(active!==session)return
    if(localStorage.getItem(storage)!==saved)return lock()
    localStorage.setItem(storage,record)
    saved=record
    vault.accounts=accounts
    home()
  } catch {message('Unable to save changes. Check device storage.')}
}
function element(tag,text,parent,cls='') {
  const node=document.createElement(tag)
  node.textContent=text
  node.className=cls
  parent.append(node)
  return node
}
function home() {
  show('home')
  $('search').value=''
  $('search').hidden=vault.accounts.length<2
  $('export').hidden=!vault.accounts.length
  render()
}
function render() {
  const list=$('cards')
  list.replaceChildren()
  ticks=[]
  const query=$('search').value.trim().toLowerCase()
  for(const a of vault.accounts) {
    if(!(a.issuer+' '+a.name).toLowerCase().includes(query)) continue
    const card=element('article','',list)
    const top=element('div','',card,'row')
    element('strong',a.issuer||a.name,top)
    element('button','Remove',top,'soft remove').onclick=()=>{
      if(confirm('Remove '+a.name+'? Make sure you have another way to sign in.')) save(vault.accounts.filter(x=>x!==a))
    }
    if(a.issuer) element('p',a.name,card)
    const row=element('div','',card,'row')
    const code=element('button','…',row,'code')
    code.setAttribute('aria-label','Copy code for '+a.name)
    const time=element('time','',row)
    const bar=element('progress','',card)
    bar.max=a.period
    let step, raw
    code.onclick=async()=>{
      if(!raw || step!==Math.floor(Date.now()/1000/a.period))return
      try {
        await navigator.clipboard.writeText(raw)
        code.classList.add('copied')
        setTimeout(()=>code.classList.remove('copied'),1300)
      } catch {message('Clipboard unavailable. Type the displayed code.')}
    }
    const tick=async seconds=>{
      const next=Math.floor(seconds/a.period)
      bar.value=a.period-seconds%a.period
      time.textContent=bar.value+'s'
      if(step===next)return
      step=next
      raw=null
      code.textContent='…'
      try {
        const value=await totp(a,seconds)
        if(next!==step || !card.isConnected)return
        raw=value
        code.textContent=value.slice(0,a.digits/2)+' '+value.slice(a.digits/2)
      } catch {code.textContent='Error'}
    }
    ticks.push(tick)
    tick(Math.floor(Date.now()/1000))
  }
  if(!ticks.length)element('p',query?'No matching accounts.':'Add your first account from a service’s two-factor authentication settings.',list)
}
setInterval(()=>{
  if(!vault)return
  if(Date.now()-last>=120000)return lock()
  for(const tick of ticks)tick(Math.floor(Date.now()/1000))
},500)
$('search').oninput=render
$('export').onclick=()=>{
  const link=document.createElement('a')
  link.download='anumathi-'+new Date().toISOString().slice(0,10)+'.json'
  link.href=URL.createObjectURL(new Blob([saved],{type:'application/json'}))
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),60000)
}
$('add').onclick=()=>{ticks=[];show('editor')}
$('cancel').onclick=home
$('entry').onsubmit=e=>{
  e.preventDefault()
  try {
    const account=validate({name:$('name').value.trim(),issuer:$('issuer').value.trim(),secret:$('secret').value,
      algorithm:$('algorithm').value,digits:Number($('digits').value),period:Number($('period').value)})
    save([...vault.accounts,account])
  } catch(err){message(err.message)}
}
function read(source,w,h) {
  const canvas=document.createElement('canvas')
  const scale=Math.min(1,1200/Math.max(w,h))
  canvas.width=w*scale
  canvas.height=h*scale
  const ctx=canvas.getContext('2d')
  ctx.drawImage(source,0,0,canvas.width,canvas.height)
  const result=window.jsQR(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height)
  if(!result)return false
  stop()
  try {
    const account=parseURI(result.data)
    for(const [id,value] of Object.entries(account))$(id).value=value
    $('guide').textContent='Check the service and account before saving.'
    message('')
  } catch {message('Use a single-account TOTP setup QR. Transfer and push approval codes are unsupported.')}
  return true
}
$('photo').onchange=async e=>{
  const file=e.target.files[0]
  e.target.value=''
  if(!file)return
  stop()
  const active=camera
  const img=new Image()
  img.src=URL.createObjectURL(file)
  try {
    await img.decode()
    if(camera===active && !read(img,img.naturalWidth,img.naturalHeight))message('No QR found. Try a closer crop.')
  } catch {message('Unable to read this image.')}
  finally {URL.revokeObjectURL(img.src)}
}
$('scan').onclick=async()=>{
  if(video.srcObject)return stop()
  stop()
  message('')
  const active=camera
  try {
    const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}})
    if(active!==camera)return stream.getTracks().forEach(t=>t.stop())
    video.srcObject=stream
    video.hidden=false
    $('scan').textContent='Stop'
    await video.play()
    function frame(){
      if(active!==camera)return
      if(video.readyState>=2 && read(video,video.videoWidth,video.videoHeight))return
      setTimeout(frame,250)
    }
    frame()
  } catch {if(active===camera){stop();message('Camera unavailable. Try a QR image or setup key.')}}
}
if('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(()=>message('Offline mode unavailable.'))
