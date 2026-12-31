const bytes = new TextEncoder()
const random = n => crypto.getRandomValues(new Uint8Array(n))
const encode = array => Array.from(array, x => x.toString(16).padStart(2,'0')).join('')
function decode(hex) {
  if (typeof hex !== 'string' || !/^[a-f0-9]+$/.test(hex) || hex.length%2) throw Error('Invalid backup')
  return Uint8Array.from(hex.match(/../g), x => parseInt(x,16))
}

export function secretBytes(input) {
  const s = input.replace(/[\s-]/g,'').toUpperCase().replace(/=+$/,'')
  if (s.length < 16 || s.length > 512 || [1,3,6].includes(s.length%8)) throw Error('Check the length of the setup key (at least 16 characters).')
  let bits=0, value=0
  const result=[]
  for(const c of s) {
    const index='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c)
    if(index<0) throw Error('Setup keys use letters A–Z and numbers 2–7.')
    value=(value<<5)|index
    bits+=5
    if(bits>=8) {
      bits-=8
      result.push((value>>>bits)&255)
    }
  }
  if(value & ((1<<bits)-1)) throw Error('Incomplete setup key.')
  return new Uint8Array(result)
}

export function validate(a) {
  if(!['SHA1','SHA256','SHA512'].includes(a.algorithm) || ![6,8].includes(a.digits)
    || !Number.isInteger(a.period) || a.period<1 || a.period>300) throw Error('Unsupported code settings.')
  if(!a.name.trim() || a.name.length>200 || typeof a.issuer!=='string' || a.issuer.length>200) throw Error('Check the account name.')
  secretBytes(a.secret)
  return a
}

export function parseURI(input) {
  const url=new URL(input)
  if(url.protocol!=='otpauth:' || url.host!=='totp') throw Error('Use a time-based authenticator QR code.')
  const p=url.searchParams
  const parts=decodeURIComponent(url.pathname.slice(1)).split(':')
  const issuer=parts.length>1 ? parts.shift().trim() : ''
  if(issuer && p.get('issuer') && p.get('issuer')!==issuer) throw Error('Conflicting issuer names.')
  return validate({issuer:p.get('issuer')||issuer,name:parts.join(':').trim(),secret:p.get('secret')||'',
    algorithm:(p.get('algorithm')??'SHA1').toUpperCase(),digits:Number(p.get('digits')??6),period:Number(p.get('period')??30)})
}

export async function totp(a, seconds) {
  const key=await crypto.subtle.importKey('raw',secretBytes(a.secret),
    {name:'HMAC',hash:a.algorithm.replace('SHA','SHA-')},false,['sign'])
  const counter=new DataView(new ArrayBuffer(8))
  counter.setBigUint64(0,BigInt(Math.floor(seconds/a.period)))
  const mac=new DataView(await crypto.subtle.sign('HMAC',key,counter))
  const offset=mac.getUint8(mac.byteLength-1)&15
  return String((mac.getUint32(offset)&0x7fffffff)%10**a.digits).padStart(a.digits,'0')
}

export async function unlock(pass, record) {
  const salt=record ? decode(record.salt) : random(16)
  if(record && (record.version!==1 || salt.length!==16)) throw Error('Invalid backup')
  const material=await crypto.subtle.importKey('raw',bytes.encode(pass),'PBKDF2',false,['deriveKey'])
  const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},
    material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
  let accounts=[]
  if(record) {
    const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(record.iv)},key,decode(record.data))
    accounts=JSON.parse(new TextDecoder().decode(data)).map(validate)
  }
  return {accounts, async seal(list) {
    const iv=random(12)
    const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,bytes.encode(JSON.stringify(list)))
    return JSON.stringify({version:1,salt:encode(salt),iv:encode(iv),data:encode(new Uint8Array(cipher))})
  }}
}
