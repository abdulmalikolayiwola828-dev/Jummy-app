const $ = id => document.getElementById(id);
const STORAGE = "jummy.v1.";
let messages = JSON.parse(localStorage.getItem(STORAGE+"messages") || "[]");
let attachments = [];
let recognition = null;

const settings = JSON.parse(localStorage.getItem(STORAGE+"settings") || "{}");
$("userName").value = settings.userName || "";
$("language").value = settings.language || "Auto / mix languages";
$("apiUrl").value = settings.apiUrl || "";
$("voiceReplies").checked = settings.voiceReplies !== false;

function persist(){ localStorage.setItem(STORAGE+"messages", JSON.stringify(messages)); }
function showWelcome(){ $("welcome").style.display = messages.length ? "none" : "block"; }
function addMessage(role, text, files=[]){
  const item={role,text,files:files.map(f=>({name:f.name,type:f.type,data:f.data||null}))};
  messages.push(item); persist(); renderMessage(item); showWelcome();
}
function renderMessage(item){
  const el=document.createElement("div"); el.className="message "+item.role;
  if(item.role==="assistant"){const tag=document.createElement("div");tag.className="speaker";tag.textContent="JUMMY";el.appendChild(tag);}
  const body=document.createElement("div");body.textContent=item.text;el.appendChild(body);
  (item.files||[]).forEach(f=>{
    if(f.type && f.type.startsWith("image/") && f.data){const img=document.createElement("img");img.src=f.data;img.alt=f.name;el.appendChild(img);}
    else {const pill=document.createElement("span");pill.className="file-pill";pill.textContent="📎 "+f.name;el.appendChild(pill);}
  });
  $("messages").appendChild(el); $("chat").scrollTop=$("chat").scrollHeight;
}
function renderAll(){ $("messages").innerHTML=""; messages.forEach(renderMessage); showWelcome(); }
function speak(text){
  if(!$("voiceReplies").checked || !("speechSynthesis" in window)) return;
  speechSynthesis.cancel(); const u=new SpeechSynthesisUtterance(text); u.lang="en-NG"; u.rate=1; speechSynthesis.speak(u);
}
function localReply(text){
  const t=text.toLowerCase();
  if(/^(hi|hello|hey|good morning|good evening)\b/.test(t)) return "Hello"+(settings.userName?", "+settings.userName:"")+"! 💜 I'm JUMMY. It's lovely to chat with you. What would you like us to work on today?";
  if(t.includes("pidgin")) return "No wahala! I fit yarn with you for Nigerian Pidgin. Wetin dey your mind?";
  if(t.includes("yoruba") || t.includes("yorùbá")) return "Ẹ káàbọ̀! Mo lè bá yín sọ̀rọ̀ ní Yorùbá. Kí ni ẹ fẹ́ kí a jíròrò?";
  if(t.includes("who are you")) return "I'm JUMMY, your AI personal assistant and companion. I can chat, help organise ideas and support your everyday tasks. My full AI connection is still to be configured.";
  return "I’m here with you. 💜 My chat interface is ready, but my live AI brain has not been connected yet. Once we connect a secure AI backend, I’ll be able to understand your messages deeply, research the web and help with your files. For now, you can test the chat, voice controls and saved conversation history.";
}
async function send(){
  const text=$("messageInput").value.trim(); if(!text && !attachments.length)return;
  const files=attachments.slice(); attachments=[]; renderAttachmentTray();
  $("messageInput").value=""; $("messageInput").style.height="auto";
  const displayFiles=await Promise.all(files.map(async f=>({name:f.name,type:f.type,data:f.type.startsWith("image/")?await readData(f):null})));
  addMessage("user",text,displayFiles);
  const url=(settings.apiUrl||"").trim();
  if(url){
    const pending=document.createElement("div");pending.className="message assistant";pending.textContent="JUMMY is thinking…";$("messages").appendChild(pending);
    try{
      const response=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:text,language:$("language").value,user_name:settings.userName||"",history:messages.slice(-20),files:displayFiles.map(f=>({name:f.name,type:f.type,data:f.data}))})});
      if(!response.ok) throw new Error("Server returned "+response.status);
      const data=await response.json(); const reply=data.reply||data.message||"I couldn't find a response from my AI service.";
      pending.remove(); addMessage("assistant",reply); speak(reply);
    }catch(err){pending.remove();addMessage("assistant","I couldn't reach my AI server. Please check the server address and internet connection. ("+err.message+")");}
  }else{
    const reply=localReply(text); addMessage("assistant",reply); speak(reply);
  }
}
function readData(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);});}
function renderAttachmentTray(){
  const tray=$("attachmentTray");tray.innerHTML="";tray.classList.toggle("hidden",!attachments.length);
  attachments.forEach((f,i)=>{const chip=document.createElement("span");chip.className="attachment-chip";chip.textContent="📎 "+f.name+" ×";chip.onclick=()=>{attachments.splice(i,1);renderAttachmentTray();};tray.appendChild(chip);});
}
$("sendButton").onclick=send;
$("messageInput").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send();}});
$("messageInput").addEventListener("input",e=>{e.target.style.height="auto";e.target.style.height=Math.min(e.target.scrollHeight,120)+"px";});
$("attachButton").onclick=()=>$("fileInput").click();
$("fileInput").onchange=e=>{attachments.push(...Array.from(e.target.files));renderAttachmentTray();e.target.value="";};
$("settingsButton").onclick=()=>$("settingsDialog").showModal();
$("saveSettings").onclick=()=>{settings.userName=$("userName").value.trim();settings.language=$("language").value;settings.apiUrl=$("apiUrl").value.trim();settings.voiceReplies=$("voiceReplies").checked;localStorage.setItem(STORAGE+"settings",JSON.stringify(settings));};
$("clearHistory").onclick=()=>{if(confirm("Delete all JUMMY conversation history stored on this phone?")){messages=[];persist();renderAll();$("settingsDialog").close();}};
document.querySelectorAll(".suggestion").forEach(b=>b.onclick=()=>{$("messageInput").value=b.dataset.prompt;send();});
$("micButton").onclick=()=>{
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){alert("Voice input is not supported in this browser. Try Chrome on Android.");return;}
  if(recognition){recognition.stop();recognition=null;$("micButton").textContent="🎙";return;}
  recognition=new SR();recognition.lang=$("language").value==="Yoruba"?"yo-NG":"en-NG";recognition.interimResults=false;
  recognition.onresult=e=>{$("messageInput").value=e.results[0][0].transcript;};
  recognition.onerror=()=>alert("I couldn't hear that clearly. Please try again.");
  recognition.onend=()=>{$("micButton").textContent="🎙";recognition=null;};
  $("micButton").textContent="■";recognition.start();
};
if("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("./sw.js").catch(()=>{});
renderAll();
