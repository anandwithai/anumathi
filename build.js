import {cpSync,copyFileSync,readFileSync,writeFileSync,rmSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
rmSync('dist',{force:true,recursive:true})
cpSync('public','dist',{recursive:true})
copyFileSync('node_modules/jsqr/dist/jsQR.js','dist/qr.js')
copyFileSync('node_modules/jsqr/LICENSE','dist/jsqr-LICENSE.txt')
writeFileSync('dist/icon.png',Buffer.from(readFileSync('icon.b64','utf8'),'base64'))
const hash=createHash('sha256')
for(const file of readdirSync('dist').sort())hash.update(readFileSync('dist/'+file))
writeFileSync('dist/sw.js',readFileSync('public/sw.js','utf8').replace('VERSION',hash.digest('hex')))
