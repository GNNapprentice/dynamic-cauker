const fs = require("fs");
const page = fs.readFileSync("public/index.html", "utf8");
fs.writeFileSync(
  "check.html",
  page
    .replace(
      "<head>",
      '<head><base href="./public/"><script>window.onerror=m=>document.title="ERROR "+m</script>',
    )
    .replace(
      "</body>",
      `<script>
async function run(){
 const click=s=>{let b=[...document.querySelectorAll('button')].find(b=>b.textContent===s);if(!b||b.disabled)throw Error(s);b.click()}
 const wait=async()=>{while(busy)await new Promise(r=>setTimeout(r,50))}
 click('Controller');click('Use in generator');click('Training');click('Train from scratch');await wait();click('Fine-tune');await wait();click('Inference →');click('New test draw');click('Phase map');click('Run 49 policies');await wait();click('Reward');click('Inspect policy');click('Study');click('Joinings');click('SCM case');click('Exact binary case');click('Transport');click('1 step');click('Full path');click('Observability');click('Early warning');click('UCR transfer');click('Identification');click('Event detection');click('Generator');click('Reset')
 if(!document.title.startsWith('ERROR'))document.title='PASS · Dynamic CauKer'
}
run().catch(e=>document.title='FAILED '+e)
</script></body>`,
    ),
);
