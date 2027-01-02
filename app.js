"use strict";
const version="0.1.0-beta.1";
const apps=[
  {name:"GateLink",category:"VPN client",description:"A free Android VPN Gate client for phones and TV. ARM64 beta builds are available.",platforms:["Android","Android TV / Google TV"],version:"1.0.0-beta.1",direct:true},
  {name:"TaskLoom",category:"Automation",description:"Turn everyday prompts into reviewable workflows and reminders.",platforms:["Android","macOS · Apple silicon","Windows · x64"]},
  {name:"ForgeDesk",category:"Developer tools",description:"Inspect a workspace, review local AI code proposals and run project checks.",platforms:["Android","macOS · Apple silicon","Windows · x64"]},
  {name:"LocalModelDesk",category:"Local AI",description:"Chat with models on your own Ollama host from a lightweight mobile companion.",platforms:["Android"]}
];
const suffix={"Android":"android.apk","macOS · Apple silicon":"macos-arm64.zip","Windows · x64":"windows-x64.zip"};
const local=["localhost","127.0.0.1"].includes(location.hostname);
const $=id=>document.getElementById(id);
function option(value){return new Option(value,value);}
function download(app,platform){
  if(app.direct){const flavor=platform==="Android"?"mobile":"tv";return "https://github.com/piyushjaiswal94/GloriaIesu-Studio/releases/download/gatelink-v1.0.0-beta.1/GateLink-"+flavor+"-arm64-v1.0.0-beta.1.apk";}
  if(local)return "/preview-downloads/"+app.name+"/"+suffix[platform];
  return "https://github.com/piyushjaiswal94/GloriaIesu-"+app.name+"/releases/download/v"+version+"/"+app.name+"-"+version+"-"+suffix[platform];
}
function clearFeedbackStatus(){ $("feedbackStatus").replaceChildren(); }
function feedbackFor(app,platform){
  clearFeedbackStatus();
  $("feedbackApp").value=app.name; updatePlatforms(platform);
  $("feedbackVersion").value=app.version||version;
  $("feedback").scrollIntoView({behavior:"smooth"});
}
for(const app of apps){
  const card=document.createElement("article");card.className="card";
  const top=document.createElement("div");top.className="cardTop";
  const img=document.createElement("img");img.className="appIcon";img.src="assets/"+app.name+".svg";img.alt="";
  const title=document.createElement("div"), h=document.createElement("h3"), cat=document.createElement("span");
  h.textContent=app.name;cat.className="category";cat.textContent=app.category+" · Beta";
  title.append(h,cat);top.append(img,title);
  const description=document.createElement("p");description.textContent=app.description;
  const label=document.createElement("label");label.textContent="Platform";
  const select=document.createElement("select");select.setAttribute("aria-label",app.name+" platform");
  app.platforms.forEach(p=>select.add(option(p)));label.append(select);
  const link=document.createElement("a");link.className=app.pending?"textLink":"btn primary";link.style.marginTop="12px";if(app.direct)link.dataset.direct="true";link.textContent=app.pending?"Release details":"Download beta";
  const releaseIndex=!app.direct&&!local&&location.hostname.endsWith(".github.io");
  if(releaseIndex){link.textContent="View releases";link.className="textLink";link.removeAttribute("data-direct");}
  const change=()=>{link.href=releaseIndex?"https://github.com/piyushjaiswal94/GloriaIesu-"+app.name+"/releases":app.pending?"#gatelink-details":download(app,select.value);};select.onchange=change;change();
  const feedback=document.createElement("a");feedback.className="textLink";feedback.href="#feedback";feedback.textContent="Give build feedback";
  feedback.onclick=e=>{e.preventDefault();feedbackFor(app,select.value);};
  card.append(top,description,label,link,feedback);$("cards").append(card);
}
apps.forEach(a=>$("feedbackApp").add(option(a.name)));
function updatePlatforms(preferred){
  clearFeedbackStatus();
  const app=apps.find(a=>a.name===$("feedbackApp").value)||apps[0];
  $("feedbackVersion").value=app.version||version;
  $("feedbackPlatform").replaceChildren(...app.platforms.map(option));
  if(preferred&&app.platforms.includes(preferred))$("feedbackPlatform").value=preferred;
}
$("feedbackApp").onchange=()=>updatePlatforms();updatePlatforms();
$("feedbackForm").addEventListener("input",clearFeedbackStatus);
$("feedbackForm").addEventListener("change",clearFeedbackStatus);
$("feedbackForm").onsubmit=e=>{
  e.preventDefault();
  const app=$("feedbackApp").value,platform=$("feedbackPlatform").value,v=$("feedbackVersion").value.trim(),detail=$("feedbackText").value.trim();
  if(!v||!detail)return;
  const title="["+platform+" "+v+"] Feedback";
  const body="App: "+app+"\nPlatform: "+platform+"\nVersion: "+v+"\n\n"+detail;
  const repo=app==="GateLink"?"GloriaIesu-Studio":"GloriaIesu-"+app;
  const url="https://github.com/piyushjaiswal94/"+repo+"/issues/new?"+new URLSearchParams({title,body});
  const link=$("feedbackStatus");link.replaceChildren();
  const a=document.createElement("a");a.href=url;a.target="_blank";a.rel="noopener noreferrer";a.textContent="Open prepared GitHub issue";
  link.append("Your issue is ready. ",a);
};

// Cloudflare Pages mirrors large desktop archives in static parts.
if (location.hostname.endsWith(".pages.dev")) {
  for (const link of document.querySelectorAll(".card .btn:not([data-direct])")) {
    const card=link.closest(".card");
    const app=card.querySelector("h3").textContent;
    const select=card.querySelector("select");
    const update=()=>{link.href="/mirror/"+app+"/";};
    select.addEventListener("change",update);update();
    link.addEventListener("click",async e=>{
      e.preventDefault();
      const platform=select.value;
      const label=link.textContent;
      link.setAttribute("aria-disabled","true");
      try {
        const response=await fetch("/mirror-manifest.json");
        if(!response.ok) throw Error("Mirror unavailable");
        const entry=(await response.json())[app+"/"+suffix[platform]];
        if(!entry) throw Error("Build unavailable");
        const chunks=[];
        for(let i=0;i<entry.parts.length;i++){
          link.textContent="Downloading "+(i+1)+"/"+entry.parts.length;
          const r=await fetch(entry.parts[i]);if(!r.ok)throw Error("Download failed");
          chunks.push(await r.arrayBuffer());
        }
        const blob=new Blob(chunks,{type:"application/octet-stream"});
        const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await blob.arrayBuffer())),
          x=>x.toString(16).padStart(2,"0")).join("");
        if(hash!==entry.sha256)throw Error("Checksum mismatch");
        const url=URL.createObjectURL(blob),a=document.createElement("a");
        a.href=url;a.download=entry.filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
      } catch(err){alert(err.message+"; please try again.");}
      finally{link.textContent=label;link.removeAttribute("aria-disabled");}
    });
  }
}
