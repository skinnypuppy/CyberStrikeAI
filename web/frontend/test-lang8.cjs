const { firefox } = require('playwright');
async function test(){
 const browser=await firefox.launch({headless:true});
 const page=await (await browser.newContext()).newPage();
 await page.goto('http://localhost:8080/',{waitUntil:'domcontentloaded'});
 const info = await page.evaluate(()=>{
   return {
     navigatorLanguage: navigator.language,
     userAgent: navigator.userAgent,
     stored: localStorage.getItem('csai_lang'),
     ff: navigator.userAgent.includes('Firefox')
   };
 });
 console.log('=== BROWSER INFO (private window has clean localStorage) ===');
 console.log(JSON.stringify(info, null, 2));
 await browser.close();
}
test().catch(e=>{console.error(e);process.exit(1);});
