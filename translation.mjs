import {preview} from 'vite'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const server=process.env.URL_PF?null:await preview({preview:{port:5179}})
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:390,height:844}})
 p.setDefaultTimeout(5000)
 await p.goto(process.env.URL_PF||'http://localhost:5179')
 await p.waitForSelector('#timeline button')
 const click=id=>p.click('#'+id)
 await click('language')
 console.log((await p.innerText('body')).slice(0,620))
 await p.selectOption('#fit','Rellenar')
 await click('guide');await click('connect')
 assert.match(await p.innerText('#steps'),/Check supply voltage/)
 await click('close');await click('language')
 assert.equal(await p.inputValue('#fit'),'Rellenar')
 await click('language');await p.reload();await p.waitForSelector('#timeline button')
 assert.equal(await p.innerText('#guide'),'Connection guide')
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 console.log('Language OK')
}finally{await b.close();await server?.close()}
