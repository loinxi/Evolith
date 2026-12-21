const $=s=>document.querySelector(s)
const paths={
 globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-8 10 0 20 8-10 0-20',
 book:'M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15',
 menu:'M3 6h18M3 12h18M3 18h18', close:'M5 5l14 14M19 5 5 19',
 play:'M6 4Q6 2 8 3l13 8q1 1 0 2L8 21q-2 1-2-1Z',pause:'M6 5h4v14H6zM14 5h4v14h-4z',
 layers:'M2 7 12 2l10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 terminal:'M4 5l7 7-7 7M12 19h9',reset:'M3 11a9 9 0 1 1 2 7M3 4v7h7',
 stack:'M3 5h18v14H3zM3 9h18M9 9v10',down:'M6 9l6 6 6-6',pulse:'M1 12h5l4-10 4 20 4-10h5',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3',more:'M4 12h.5m7.5 0h.5m7.5 0h.5',
 monitor:'M2 4h20v13H2zM12 17v4M8 21h8',expand:'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
 check:'M4 12l5 5L20 6',search:'M18 10A8 8 0 1 1 2 10a8 8 0 1 1 16 0m-2 6 6 6',
 page:'M5 2h10l5 5v15H5zM14 2v6h6M9 12h7m-7 4h5',plus:'M5 12h14M12 5v14',minus:'M5 12h14',
 spark:'M12 1v22M1 12h22M4 4l16 16M20 4 4 20M7 2l10 20M2 17 22 7M2 7l20 10M7 22 17 2',
 target:'M3 8V3h5m8 0h5v5M3 16v5h5m13-5v5h-5M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0'
}
const icon=(name,size=17)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${['play','pause'].includes(name)?'currentColor':'none'}" stroke="currentColor" stroke-width="${name==='more'?3:1.8}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`
document.querySelectorAll('[data-i]').forEach(n=>n.innerHTML=icon(n.dataset.i,({terminal:22,lock:13,more:19,close:21,menu:20})[n.dataset.i]))
const zh=true
const t=s=>s.split('|')[zh?1:0]||s.split('|')[0]
const tasks=[
 ['Research to spreadsheet|论文整理到表格','Search for AI papers|检索 AI 论文','Identify research results|定位搜索结果','Extract titles and years|提取标题与年份','Write to spreadsheet|写入桌面表格','Verify saved rows|核对保存结果'],
 ['Fill a web form|填写网页表单','Inspect the form|检查表单结构','Enter contact name|填写联系人','Enter email address|填写邮箱','Save draft|保存草稿','Verify saved values|检查草稿内容'],
 ['Read a canvas chart|识别图表峰值','Open analytics|打开分析页','Locate the canvas|定位画布','Inspect the highest bar|识别最高柱','Record the peak|记录峰值','Check the extracted value|复核提取值'],
 ['Confirm a message|发送前人工确认','Open a draft|打开草稿','Check recipient|检查收件人','Request confirmation|请求人工确认','Simulate sending|模拟发送','Verify sent status|核对发送状态']
]
const methodsCN=[
 ['网页 · 搜索','网页 · 结果列表','网页 · 提取字段','桌面 · 写入','桌面 · 回读'],
 ['网页 · 识别字段','网页 · 姓名','网页 · 邮箱','网页 · 保存','网页 · 回读'],
 ['网页 · 数据页','网页 · 图表区域','视觉 · 局部识别','桌面 · 记录','桌面 · 回读'],
 ['网页 · 草稿','网页 · 收件人','人工 · 确认','网页 · 发送','网页 · 状态']
]
const methods=[
 ['DOM · search','DOM · results','DOM · extract','UIA · write','UIA · read back'],
 ['DOM · inspect','DOM · name','DOM · email','DOM · save','DOM · read back'],
 ['DOM · analytics','DOM · canvas','Vision · crop','UIA · record','UIA · read back'],
 ['DOM · draft','DOM · recipient','Human · approval','DOM · send','DOM · sent']
]
const modes=['Hybrid|混合','DOM only|仅 DOM','Vision only|仅视觉']
const papers=[['Attention Is All You Need','Vaswani et al.','2017'],['LIMA: Less Is More for Alignment','Zhou et al.','2023'],['Scaling Laws for Neural Language Models','Kaplan et al.','2020']]
let task=0,mode=0,step=0,playing=false,approved=false,cancelled=false,timer,active=0
const label=(id,s)=>{const b=$(id);b.title=t(s);b.setAttribute('aria-label',b.title)}
function mock(){
 let pos=[71,34],url='papers.example/search',view=''
 const focus=n=>step===n?' focused':''
 const title=(s,i='spark')=>`<div class="sitehead"><i>${icon(i,23)}</i>${t(s)}</div>`
 const field=(n,s)=>`<div class="mockinput${focus(n)}">${t(s)}</div>`
 const saved='<div class="sheettitle"><i>'+icon('check')+'</i>'+t('Verified|核验通过')+'</div>'
 if(task===0&&(step<3||blocked())){
  view=`<div class="sitehead"><i>${icon('spark',24)}</i>Paperbase<div class="mockinput${focus(0)}"><i>${icon('search',16)}</i>${t('Language models|语言模型')}</div></div>`
  view+=papers.map(([name,author,year],i)=>`<div class="result${step===2||(i===0&&step===1)?' focused':''}"><i>${icon('page',19)}</i><div><b>${name}</b><small>${author} · ${year}</small></div>${icon(step===2?'check':'plus',16)}</div>`).join('')
  pos=[[68,24],[62,43],[64,75]][Math.min(step,2)]
 }else if(task===0||task===2&&step>=3){
  url=t('Desktop / Sheets|桌面 / 电子表格')
  const data=task===0?papers.map(p=>[p[0],p[2]]):[[t('Thursday|星期四'),'86']]
  view=`<div class="sheettitle">${icon('stack',19)}${t(task===0?'Research notes|论文笔记':'Weekly report|周报')}</div><table><tr><th>${t(task===0?'Title|标题':'Day|日期')}</th><th>${t(task===0?'Year|年份':'Peak|峰值')}</th></tr>${data.map(d=>'<tr><td>'+d[0]+'</td><td>'+d[1]+'</td></tr>').join('')}</table><br>${step===4?saved:''}`
  pos=[62,task===0?66:48]
 }else if(task===1){
  url='events.example/register'
  view='<div class="form">'+title('Workshop registration|工作坊报名','page')+field(1,step>0?'Alex Chen':'Full name|姓名')+field(2,step>=2?'alex@example.org':'Email|邮箱')+(step<3?'<span class="submit">'+t('Save draft|保存草稿')+'</span>':step===3?t('Draft saved|草稿已保存'):saved)+'</div>'
  pos=[51,[27,39,53,68,68][step]]
 }else if(task===2){
  url='analytics.example/weekly'
  view=title('Weekly orders|本周订单','pulse')+`<div class="chart${focus(1)}">${[41,58,32,86,62,50,72].map((n,i)=>'<div class="'+(step===2&&i===3&&!blocked()?'peak':'')+'" style="height:'+n+'%">'+n+'</div>').join('')}</div>`+t('Monday – Sunday|周一至周日')
  pos=[49,step===2?41:59]
 }else{
  url='mail.example/draft'
  view=title(step<4?'Project update|项目进展':'Message sent|已模拟发送','page')+field(1,'To · sam@example.org')+'<br><p>'+t('The workshop notes are ready to review.|工作坊记录已整理好，请查阅。')+'</p><br>'+(step>=4?saved:'<span class="submit">'+t('Send|发送')+'</span>')
  pos=step<=1?[59,38]:[15,68]
 }
 $('#address').textContent=url;$('#screen').innerHTML=view
 const pointer=$('#pointer');pointer.style.left=pos[0]+'%';pointer.style.top=pos[1]+'%'
 pointer.style.visibility=step===4||blocked()||cancelled?'hidden':'visible'
}
const limit=()=>mode===1?(task===0?3:task===2?2:4):4
const blocked=()=>limit()<4&&step>=limit()
const waiting=()=>task===3&&step===2&&!approved&&!cancelled
function draw(){
 clearTimeout(timer)
 if(waiting()||blocked()||step===4||cancelled)playing=false
 mock()
 let state=cancelled?'Cancelled|已取消':waiting()?'Approval needed|待确认':blocked()?'Blocked|已阻塞':step===4?'Completed|已完成':playing?'Running|运行中':'Paused|已暂停'
 $('#status').textContent=t(state);$('#status').className=playing||step===4?'':blocked()||waiting()?'wait':'idle'
 $('#confirm').style.display=waiting()?'flex':'none'
 const again=step===4||cancelled||blocked()
 $('#toggle').innerHTML=icon(again?'reset':playing?'pause':'play')
 label('#toggle',again?'Replay|重播':playing?'Pause|暂停':'Play|播放')
 $('#toggle').disabled=waiting()
 $('#trace').innerHTML=tasks[task].slice(1).map((s,i)=>{
  const done=i<step||step===4,now=i===step&&!done
  let detail=(zh?methodsCN:methods)[task][i]
  if(mode===2&&!(task===3&&i===2))detail=t('Vision · |视觉 · ')+detail.split(' · ')[1]
  if(now&&blocked())detail=t(task===0?'Desktop needs UIA or vision|桌面需要 UIA 或视觉':'Canvas needs vision|画布需要视觉识别')
  if(now&&cancelled)detail=t('No message sent|未发送消息')
  return `<button data-step="${i}" class="step ${done?'done':now?'current':''}"><i>${done?icon('check',13):''}</i><span>${t(s)}<small>${detail}</small></span></button>`
 }).join('')
 $('#seek').value=step;$('#counter').textContent=(step+1)+' / 5'
 document.querySelectorAll('[data-mode]').forEach((b,i)=>b.setAttribute('aria-pressed',i===mode))
 if(playing&&!document.hidden&&!$('#guide').open)timer=setTimeout(()=>move(step+1,true),step===1?4600:3400)
}
function move(n,run=false){
 if(n<=2||task!==3){approved=false;cancelled=false}
 step=Math.min(n,limit(),task===3&&!approved?2:4)
 playing=run;draw()
}
$('#trace').onclick=e=>{const b=e.target.closest('[data-step]');if(b)move(+b.dataset.step)}
$('#seek').oninput=e=>move(+e.target.value)
$('#toggle').onclick=()=>move(step===4||blocked()||cancelled?0:step,!playing)
$('#reset').onclick=()=>move(0,true)
$('#accept').onclick=()=>{approved=true;move(3,true)}
$('#cancel').onclick=()=>{cancelled=true;draw()}
$('#scenario').onchange=e=>{task=+e.target.value;move(0,true)}
$('#modes').onclick=e=>{const b=e.target.closest('[data-mode]');if(b){mode=+b.dataset.mode;move(0,true)}}
$('#try').onclick=()=>move(0,true)
document.querySelectorAll('[data-task]').forEach(a=>a.onclick=()=>{
 task=Number(a.dataset.task)
 $('#scenario').value=task
 mode=0
 move(0,true)
})
document.addEventListener('visibilitychange',draw)
function expand(){
 const full=document.body.classList.toggle('expanded')
 $('#expand').innerHTML=icon(full?'close':'expand')
 label('#expand',full?'Exit focus view|退出专注模式':'Focus view|专注模式')
 for(const n of document.querySelectorAll('header,.stage,.overview-panel,.detail,.demo-title,footer'))n.inert=full
 if(!full)$('#playground').scrollIntoView({block:'center'})
}
$('#expand').onclick=expand
function menu(open){
 $('#menu').classList.toggle('open',open)
 $('#hamburger').setAttribute('aria-expanded',open)
 $('#hamburger').innerHTML=icon(open?'close':'menu',20)
}
const sectionLinks=Array.from(document.querySelectorAll('#menu a'))
function markSection(){
 const activeLink=sectionLinks.find(a=>{
  const rect=$(a.hash).getBoundingClientRect()
  return rect.top<=120&&rect.bottom>120
 })
 for(const link of sectionLinks){
  if(link===activeLink)link.setAttribute('aria-current','location')
  else link.removeAttribute('aria-current')
 }
}
window.addEventListener('scroll',markSection,{passive:true})
window.addEventListener('resize',markSection)
window.addEventListener('load',markSection)
$('#hamburger').onclick=()=>menu(!$('#menu').classList.contains('open'))
document.addEventListener('click',e=>{
 if($('#menu').classList.contains('open')&&!e.composedPath().includes($('#hamburger')))menu(false)
})
document.addEventListener('keydown',e=>{if(e.key==='Escape'){menu(false);if(document.body.classList.contains('expanded'))expand()}})

const features=[
 ['Read the interface|读取界面结构','Find controls by their labels and roles. A browser exposes its DOM, while Windows provides an accessibility tree through UI Automation.|根据名称和角色找到控件。浏览器提供 DOM，Windows 则通过 UI Automation 提供无障碍树。',['Browser DOM + Windows UIA','Compact view|精简视图','Target control|目标控件']],
 ['Look closer when needed|按需识别局部图像','A canvas may expose a chart without its individual bars. Inspect just the chart region to identify the highest value.|网页结构可能只标记了图表的位置。单独查看这块画布，就能判断最高的柱子对应哪个数值。',['Canvas','Local vision|局部视觉','Thursday · 86|周四 · 86']],
 ['Ask before sending|发送前请求确认','Pause before a sensitive action. The message demo lets you review the recipient and cancel without changing anything.|遇到敏感操作先暂停。在消息演示里，你可以核对收件人，或取消发送。',['Draft|草稿','Human approval|人工确认','Send or cancel|发送或取消']],
 ['Check the result|核对执行结果','Read the saved rows and compare each title and year with the source. A click alone cannot confirm that the data was saved.|重新读取保存的行，逐条核对标题和年份。仅凭一次点击无法确认数据已经保存。',['Expected rows|预期数据','Read back|回读表格','Compare values|比对内容']]
]
function engine(){
 $('#mechanisms').innerHTML=features.map(([title,desc],i)=>`<button class="mechanism" data-id="${i}" aria-expanded="${i===active}"><strong>${t(title)}${icon(i===active?'minus':'plus')}</strong>${i===active?'<span>'+t(desc)+'</span>':''}</button>`).join('')
 $('#diagram').innerHTML=features[active][2].map((s,i)=>'<div class="node '+(i===1?'focus':'')+'">'+icon(['stack','target','check'][i])+t(s)+'</div>').join('<div class="wire"></div>')
}
$('#mechanisms').onclick=e=>{const b=e.target.closest('button');if(b){active=+b.dataset.id;engine();$('#mechanisms').children[active].focus({preventScroll:true})}}
const tests=[
 ['Task completion|任务完成率','Compare the final screen and saved data against a known result across 15–30 web and desktop tasks.|计划用 15–30 个网页和桌面任务，逐一对照最终界面、保存数据与预期结果。'],
 ['Time and model calls|耗时与模型调用','Time each step and the entire task. Count how many times the agent asks the model what to do next.|记录每一步和整个任务的耗时，以及模型参与决策的次数。'],
 ['Context usage|上下文占用','Compare full screenshots, structured snapshots and the hybrid approach under a 24K context limit.|在 24K 上下文限制下，比较全屏截图、结构化快照和混合方案的 Token 消耗。'],
 ['Human intervention|人工接管','Check whether the agent pauses before sensitive actions and count unnecessary interruptions on routine steps.|检查敏感操作前是否暂停，并记录普通操作被误拦截的次数。']
]
const docs=[
 ['Choose a scenario|选择场景','Pick a workflow from the playground menu. Select a trace step or drag the slider to inspect the simulated screen. Replay starts from the first step.|从演示菜单选择任务。点击执行轨迹或拖动滑块查看对应画面，重播会从第一步开始。'],
 ['Compare modes|比较模式','Try the canvas chart in DOM only mode. The chart is visible but the bars are unavailable to the DOM. Switch to Hybrid to see the local vision step. Vision only models a screenshot at every step.|用“仅 DOM”模式读取图表，演示会在无法识别柱形时停止。切换为“混合”可以看到局部视觉步骤。“仅视觉”则模拟每步都使用截图。'],
 ['Try human approval|体验人工接管','Choose Confirm a message and review the recipient. Approve or cancel to see the outcome. This is a scripted preview with sample data. It cannot access your desktop or send messages.|选择“发送前人工确认”，核对收件人后确认或取消。所有流程使用预设样例，不会访问你的桌面或实际发送消息。']
]
function localize(){
 document.documentElement.lang=zh?'zh-CN':'en'
 document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t))
 document.title=t('Axion — Computer & Browser Use|Axion · 桌面与浏览器混合执行引擎')
 label('#playground','Simulation|模拟演示')
 label('#hamburger','Menu|导航菜单')
 label('#close','Close|关闭')
 $('#scenario').innerHTML=tasks.map(([s],i)=>'<option value="'+i+'">'+t(s)+'</option>').join('')
 $('#scenario').value=task
 $('#modes').innerHTML=modes.map((s,i)=>'<button data-mode="'+i+'">'+t(s)+'</button>').join('')
 $('#criteria').innerHTML=tests.map(([h,p])=>'<div class="criterion"><h3>'+t(h)+'</h3><p>'+t(p)+'</p></div>').join('')
 label('#expand','Focus view|专注模式');label('#reset','Restart|从头开始');label('#seek','Execution step|执行步骤');label('#scenario','Scenario|场景')
 engine();draw()
}
const panels={
 developer:['开发文档',[
  ['技术方案','浏览器侧先读取 DOM，桌面侧通过 Windows UI Automation 定位控件。结构信息不足时，再对目标区域进行视觉识别。'],
  ['在演示中验证流程','选择“识别图表峰值”，切换到“仅 DOM”观察任务停在哪一步，再切换为“混合”查看局部识别和回读过程。'],
  ['接入进度','当前页面使用本地样例数据。MCP 服务和 SDK 仍在规划中，暂未提供安装包或可调用接口。']
 ],'#playground','查看交互演示'],
 repository:['GitHub 仓库',[['Axion','源代码与问题反馈都托管在 GitHub。当前页面是前端原型，欢迎查看项目并参与讨论。']],'https://github.com/loinxi/Axion','在 GitHub 查看'],
 guide:['演示使用指南',docs,'#playground','进入演示']
}
document.querySelectorAll('[data-panel],[data-doc]').forEach(b=>b.onclick=()=>{
 clearTimeout(timer)
 const [title,items,hash,action]=panels[b.dataset.panel||'guide']
 $('#dialogTitle').textContent=title
 const external=/^https?:/.test(hash)?' target="_blank" rel="noopener"':''
 $('#docText').innerHTML=items.map(([h,p])=>'<strong>'+t(h)+'</strong><p>'+t(p)+'</p>').join('')+'<a href="'+hash+'"'+external+'>'+action+'</a>'
 $('#docText a').onclick=()=>$('#guide').close()
 $('#guide').showModal()
})
$('#close').onclick=()=>$('#guide').close()
$('#guide').onclose=draw
$('#guide').onclick=e=>{
 const r=$('#guide').getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('#guide').close()
}
localize()
