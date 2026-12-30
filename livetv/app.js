"use strict";
const $ = id => document.getElementById(id);
const providers = {
  samsungtvplus: {name:"Samsung TV Plus", regions:["all","us","gb","ca","in","de","fr","it","es","kr","at","ch"]},
  plutotv: {name:"Pluto TV", regions:["all","us","gb","ca","de","fr","it","es","br","mx","ar","cl","dk","no","se"]},
  plex: {name:"Plex", regions:["all","us","gb","ca","au","nz","fr","de","mx","es"]},
  roku: {name:"Roku Channel", regions:["all"]},
  tubi: {name:"Tubi", regions:["all"]}
};
const base = "https://raw.githubusercontent.com/piyushjaiswal94/app-m3u-generator/main/playlists/";
const regionNames = new Intl.DisplayNames([navigator.language || "en"], {type:"region"});
const video = $("video");
let channels = [], player = null, loadController = null, selected = null, installPrompt = null, visibleLimit = 150, playbackAttempt = 0;
const option = (text,value) => new Option(text,value);
const safeUrl = (value, relative) => {
  try { const u = new URL(value, relative); return ["https:","http:"].includes(u.protocol) ? u.href : null; }
  catch { return null; }
};
function status(id, message, error=false) {
  $(id).textContent = message; $(id).classList.toggle("error",error);
}
function parseM3U(text, baseUrl) {
  if (/#EXT-X-(?:TARGETDURATION|STREAM-INF|MEDIA-SEQUENCE)/i.test(text))
    throw Error("This is an HLS video stream. Enter it as a channel in an M3U playlist.");
  const entries = []; let info = null;
  const attr = (line,key) => {
    const match = line.match(new RegExp("(?:^|\\s)"+key+'="([^"]*)"',"i")); return match ? match[1] : "";
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith("#EXTINF:")) {
      const comma = line.indexOf(",");
      info = {name:comma >= 0 ? line.slice(comma+1).trim() : attr(line,"tvg-name"),
        group:attr(line,"group-title") || "Other", logo:attr(line,"tvg-logo")};
    } else if (line && !line.startsWith("#")) {
      const url = safeUrl(line,baseUrl);
      if (url) entries.push({name:info?.name || new URL(url).hostname,group:info?.group || "Other",
        logo:info?.logo ? safeUrl(info.logo,baseUrl) : null,url});
      info = null;
    }
  }
  return entries;
}
function regions() {
  $("region").replaceChildren(...providers[$("source").value].regions.map(code =>
    option(code === "all" ? "All regions" : regionNames.of(code.toUpperCase()),code)));
}
function setChannels(list, label) {
  channels = list; selected = null; visibleLimit = 150; $("search").value = "";
  const groups = [...new Set(list.map(c=>c.group))].sort((a,b)=>a.localeCompare(b));
  $("category").replaceChildren(option("All categories",""),...groups.map(g=>option(g,g)));
  status("listStatus",list.length ? label : "No channels found in this playlist.",!list.length);
  renderChannels();
}
function renderChannels() {
  const query = $("search").value.trim().toLocaleLowerCase(), category = $("category").value;
  const filtered = channels.filter(c=>(!category || c.group===category) && c.name.toLocaleLowerCase().includes(query));
  $("count").textContent = String(filtered.length);
  const fragment = document.createDocumentFragment();
  for (const c of filtered.slice(0,visibleLimit)) {
    const button = document.createElement("button"); button.className="channel"+(selected===c?" selected":"");
    const fallback = document.createElement("span"); fallback.className="fallback"; fallback.textContent=c.name.slice(0,2).toUpperCase();
    if(c.logo) {
      const img=document.createElement("img"); img.src=c.logo; img.alt=""; img.loading="lazy"; img.referrerPolicy="no-referrer";
      img.onerror=()=>img.replaceWith(fallback); button.append(img);
    } else button.append(fallback);
    const name=document.createElement("span"); name.textContent=c.name; button.append(name);
    button.onclick=()=>{selected=c; renderChannels(); play(c.url,c.name,c.group);};
    fragment.append(button);
  }
  $("channels").replaceChildren(fragment);
  $("moreChannels").hidden = filtered.length <= visibleLimit;
}
async function loadPlaylist(url, label) {
  loadController?.abort(); loadController = new AbortController();
  const controller = loadController;
  status("listStatus","Loading playlist…"); $("refresh").disabled=true;
  try {
    const response = await fetch(url,{signal:controller.signal,credentials:"omit",referrerPolicy:"no-referrer"});
    if(!response.ok) throw Error("Playlist returned HTTP "+response.status);
    const text = await response.text();
    if(text.length > 12000000) throw Error("Playlist is too large.");
    setChannels(parseM3U(text,url),label);
  } catch(error) {
    if(error.name !== "AbortError") status("listStatus",error.message+" · Check the URL and browser cross-origin permissions.",true);
  } finally { if(controller===loadController) $("refresh").disabled=false; }
}
function refresh() {
  const source=$("source").value, region=$("region").value;
  loadPlaylist(base+source+"_"+region+".m3u",providers[source].name+" · "+$("region").selectedOptions[0].text);
}
function resetPlayer() {
  playbackAttempt++;
  $("manualPlay").hidden=true;
  if(player) {player.destroy(); player=null;}
  video.pause(); video.removeAttribute("src"); video.load();
}
async function startVideo(attempt) {
  if(attempt!==playbackAttempt) return;
  try { await video.play(); }
  catch(error) {
    if(attempt!==playbackAttempt) return;
    if(error.name==="NotAllowedError") {
      $("manualPlay").hidden=false;
      status("playStatus","Your browser requires a tap to start playback.");
    } else if(error.name!=="AbortError") {
      $("manualPlay").hidden=false;
      status("playStatus","Playback could not start. Tap to retry or choose another channel.",true);
    }
  }
}
$("manualPlay").onclick=()=>startVideo(playbackAttempt);
async function play(url,title,detail="") {
  const valid=safeUrl(url);
  if(!valid) {status("playStatus","This stream URL is not supported.",true);return;}
  resetPlayer(); $("empty").hidden=true; video.hidden=false; $("stop").hidden=false;
  $("nowTitle").textContent=title; $("nowMeta").textContent=detail;
  status("playStatus","Loading stream…");
  const failed=()=>status("playStatus","Playback failed. The provider may restrict access, require cross-origin permission, or use an unsupported format.",true);
  const attempt=playbackAttempt;
  let streamUrl=valid;
  const parsed=new URL(valid);
  const shortLink=parsed.hostname==="jmp2.uk" &&
    /^\/(?:stvp-[A-Za-z0-9]+|(?:plu|rok)-[a-f0-9]{24,64}\.m3u8)$/.test(parsed.pathname);
  const plexLink=parsed.hostname==="epg.provider.plex.tv" &&
    /^\/library\/parts\/[A-Za-z0-9-]+\/?$/.test(parsed.pathname);
  if(shortLink || plexLink) {
    try {
      const response=await fetch("/api/resolve?url="+encodeURIComponent(valid),{cache:"no-store"});
      if(!response.ok) throw Error("Resolver unavailable");
      const data=await response.json();
      streamUrl=safeUrl(data.url);
      if(!streamUrl || !streamUrl.startsWith("https://")) throw Error("Invalid stream");
    } catch {
      if(attempt===playbackAttempt) status("playStatus","The provider link could not be resolved. It may be unavailable or restricted. Try another channel.",true);
      return;
    }
    if(attempt!==playbackAttempt) return;
  }
  const isHls=/\.m3u8(?:$|[?#])/i.test(streamUrl);
  if(isHls && window.Hls && Hls.isSupported()) {
    player=new Hls({enableWorker:true,backBufferLength:30,maxBufferLength:30});
    player.on(Hls.Events.ERROR,(_,data)=>{if(data.fatal && attempt===playbackAttempt){
      status("playStatus","Provider stream failed ("+data.details+"). Check availability or try another channel.",true);
      if(player){player.destroy();player=null;}
    }});
    player.loadSource(streamUrl); player.attachMedia(video);
    player.on(Hls.Events.MANIFEST_PARSED,()=>startVideo(attempt));
    return;
  } else if(!isHls || video.canPlayType("application/vnd.apple.mpegurl")) video.src=streamUrl;
  else { status("playStatus","This browser does not support HLS playback.",true); return; }
  startVideo(attempt);
}
video.addEventListener("playing",()=>{$("manualPlay").hidden=true;status("playStatus","");});
video.addEventListener("error",()=>{if(!video.hidden) status("playStatus","Playback failed. Check provider access and browser codec support.",true);});
$("stop").onclick=()=>{
  resetPlayer(); video.hidden=true; $("empty").hidden=false; $("stop").hidden=true;
  $("nowTitle").textContent="No channel selected"; $("nowMeta").textContent="Choose a channel to watch.";
  status("playStatus",""); selected=null; renderChannels();
};
for(const [key,p] of Object.entries(providers)) $("source").add(option(p.name,key));
regions();
$("source").onchange=()=>{regions();refresh();};
$("region").onchange=refresh; $("refresh").onclick=refresh;
$("search").oninput=()=>{visibleLimit=150;renderChannels();}; $("category").onchange=()=>{visibleLimit=150;renderChannels();};
$("moreChannels").onclick=()=>{visibleLimit+=150;renderChannels();};
$("customToggle").onclick=()=>{
  const open=$("customForm").hidden; $("customForm").hidden=!open;
  $("customToggle").setAttribute("aria-expanded",String(open));
};
$("customForm").onsubmit=e=>{
  e.preventDefault(); const url=safeUrl($("playlistUrl").value);
  if(!url) {status("listStatus","Enter a valid HTTP or HTTPS URL.",true);return;}
  loadPlaylist(url,"Custom playlist");
};
$("playlistFile").onchange=async e=>{
  const file=e.target.files[0]; if(!file)return;
  loadController?.abort(); loadController=null; $("refresh").disabled=false;
  try {if(file.size>12000000)throw Error("Playlist is too large.");
    setChannels(parseM3U(await file.text(),location.href),file.name);
  } catch(error){status("listStatus",error.message,true);}
};
function tab(stremio) {
  $("livePanel").hidden=stremio; $("stremioPanel").hidden=!stremio;
  $("liveTab").classList.toggle("active",!stremio); $("stremioTab").classList.toggle("active",stremio);
  $("liveTab").setAttribute("aria-current",stremio?"false":"page");
  $("stremioTab").setAttribute("aria-current",stremio?"page":"false");
}
$("liveTab").onclick=()=>tab(false); $("stremioTab").onclick=()=>tab(true);
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e;});
$("install").onclick=async()=>{
  if(installPrompt){await installPrompt.prompt();installPrompt=null;}
  else {const help=document.querySelector(".help details");help.open=true;help.scrollIntoView({behavior:"smooth"});}
};

// Stremio add-ons return JSON directly to the browser. No proxy or torrent service is hosted.
const cinemeta="https://v3-cinemeta.strem.io/manifest.json";
let addons=[cinemeta], addonCatalogs=[];
function manifestUrl(input) {
  let value=input.trim().replace(/^stremio:\/\//i,"https://");
  const url=new URL(value);
  if(!["https:","http:"].includes(url.protocol)||url.username||url.password) throw Error("Invalid manifest URL.");
  if(!url.pathname.endsWith("/manifest.json")) url.pathname=url.pathname.replace(/\/$/,"")+"/manifest.json";
  return url.href;
}
function resource(manifest,kind,type,id,search) {
  const url=new URL(manifest);
  url.pathname=url.pathname.replace(/\/manifest\.json$/,"")+"/"+encodeURIComponent(kind)+"/"+encodeURIComponent(type)+"/"+encodeURIComponent(id)
    +(search?"/search="+encodeURIComponent(search):"")+".json";
  return url.href;
}
async function json(url) {
  const r=await fetch(url,{credentials:"omit",referrerPolicy:"no-referrer"});
  if(!r.ok)throw Error("HTTP "+r.status); return r.json();
}
$("addonForm").onsubmit=async e=>{
  e.preventDefault(); status("stremioStatus","Checking manifest…");
  try {
    const url=manifestUrl($("addonUrl").value), manifest=await json(url);
    if(!manifest.name) throw Error("Invalid add-on manifest.");
    if(!addons.includes(url)) {
      addons.push(url);
      for(const catalog of manifest.catalogs||[]) if(catalog.type && catalog.id)
        addonCatalogs.push({url,type:catalog.type,id:catalog.id});
    }
    $("addonUrl").value=""; status("stremioStatus",manifest.name+" added for this session.");
  } catch(error){status("stremioStatus",error.message+" · Add-ons must permit browser access.",true);}
};
$("stremioSearch").onsubmit=async e=>{
  e.preventDefault();const query=$("movieQuery").value.trim();if(!query)return;
  status("stremioStatus","Searching…");$("results").replaceChildren();
  const found=await Promise.all(["movie","series"].map(async type=>{
    try {return (await json(resource(cinemeta,"catalog",type,"top",query))).metas||[];}catch{return [];}
  }));
  const extra=await Promise.all(addonCatalogs.map(async c=>{
    try{return (await json(resource(c.url,"catalog",c.type,c.id,query))).metas||[];}catch{return [];}
  }));
  const items=[...new Map([...found.flat(),...extra.flat()].filter(m=>m.id&&m.type).map(m=>[m.type+":"+m.id,m])).values()];
  status("stremioStatus",items.length?items.length+" results":"No results returned. Check your connection or try another search.",!items.length);
  for(const meta of items){
    const button=document.createElement("button");button.className="result";
    const poster=safeUrl(meta.poster);
    if(poster){const img=document.createElement("img");img.src=poster;img.alt="";img.loading="lazy";button.append(img);}
    const title=document.createElement("strong");title.textContent=meta.name;button.append(title);
    button.onclick=()=>showStreams(meta,button);
    $("results").append(button);
  }
};
async function showStreams(meta, button) {
  if(meta.type==="series" && !meta.videoId) {
    status("stremioStatus","Loading episodes for "+meta.name+"…");
    let detail;
    for(const addon of addons) {
      try {const data=await json(resource(addon,"meta",meta.type,meta.id));if(data.meta?.videos?.length){detail=data.meta;break;}}catch{}
    }
    if(!detail){status("stremioStatus","No episodes returned for this series.",true);return;}
    const episodes=document.createElement("div");episodes.className="streams";
    for(const episode of detail.videos){
      if(!episode.id)continue;
      const choice=document.createElement("button");choice.className="outline";
      choice.textContent=episode.title||episode.name||episode.id;
      choice.onclick=()=>showStreams({...meta,videoId:episode.id},choice);
      episodes.append(choice);
    }
    $("results").querySelector(".streams")?.remove();$("results").append(episodes);
    status("stremioStatus","Choose an episode for "+meta.name+".");return;
  }
  status("stremioStatus","Loading streams for "+meta.name+"…");
  const id=meta.videoId||meta.id;
  const responses=await Promise.all(addons.map(async addon=>{
    try{return (await json(resource(addon,"stream",meta.type,id))).streams||[];}catch{return [];}
  }));
  const area=document.createElement("div");area.className="streams";
  for(const stream of responses.flat()){
    const url=safeUrl(stream.url);
    if(!url)continue;
    const choice=document.createElement("button");choice.className="outline";
    choice.textContent=[stream.name,stream.title||stream.description].filter(Boolean).join(" · ")||"Play stream";
    choice.onclick=()=>{tab(false);selected=null;renderChannels();play(url,meta.name,"Stremio · "+(stream.name||"Stream"));$("screen").scrollIntoView({behavior:"smooth",block:"center"});};
    area.append(choice);
  }
  if(!area.childElementCount){status("stremioStatus","No browser-playable HTTP streams returned. Torrent-only results need a separate engine.",true);return;}
  status("stremioStatus","Choose a stream for "+meta.name+".");
  $("results").querySelector(".streams")?.remove();$("results").append(area);
}
if("serviceWorker" in navigator && location.protocol==="https:")
  window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
refresh();
