import test from 'node:test'
import assert from 'node:assert/strict'
import {totp,parseURI,unlock} from './public/core.js'
const base='GEZDGNBVGY3TQOJQ'
const a=parseURI('otpauth://totp/Example:alice?secret='+base.repeat(2))
test('RFC 6238 Appendix B',async()=>{
  const times=[59,1111111109,1111111111,1234567890,2000000000,20000000000]
  for(const [algorithm,secret,expected] of [
    ['SHA1',base.repeat(2),'94287082 07081804 14050471 89005924 69279037 65353130'],
    ['SHA256',base.repeat(3)+'GEZA====','46119246 68084774 67062674 91819424 90698825 77737706'],
    ['SHA512',base.repeat(6)+'GEZDGNA=','90693936 25091201 99943326 93441116 38618901 47863826']
  ]) {
    for(const [i,t] of times.entries()) assert.equal(await totp({...a,secret,algorithm,digits:8},t),expected.split(' ')[i])
  }
  assert.equal(await totp(a,59),'287082')
})
test('QR parsing',()=>{
  assert.equal(a.issuer,'Example')
  assert.equal(a.name,'alice')
  for(const url of ['https://example.org','otpauth://hotp/test?secret='+base,'otpauth://totp/a?secret=bad','otpauth://totp/a?secret='+base+'&period=0'])assert.throws(()=>parseURI(url))
})
test('vault round trip, incorrect passphrase and modified ciphertext',async()=>{
  const v=await unlock('test only phrase')
  const data=JSON.parse(await v.seal([a]))
  assert.deepEqual((await unlock('test only phrase',data)).accounts,[a])
  await assert.rejects(unlock('wrong',data))
  await assert.rejects(unlock('test only phrase',{...data,data:data.data.slice(2)}))
})
