// Behaviour carried over unchanged from the original HTML page.
// Runs once after the JSX markup mounts; `document`, `window`, `parent` and timers are
// scoped shims provided by useLegacyScript (see src/legacy/useLegacyScript.js).
import {
  deleteAdminVideo,
  getAdminVideoPreview,
  loadAdminVideos,
} from '../../services/videoApi';
import { requestAdminConfirmation } from '../../services/adminConfirmation';
import { showAdminToast } from '../../services/adminToast';
import { navigate } from '../../routes';

export default function init(document, window, parent, setTimeout, setInterval) {
const uploadButton=document.getElementById('upload-video-button');
const openUpload=()=> {
 parent.postMessage({type:'fmge-page',label:'Upload Video'},'*');
};
uploadButton.addEventListener('click',openUpload);
const NS='http://www.w3.org/2000/svg',$=i=>document.getElementById(i);
const el=(p,t,a,x)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);if(x)e.textContent=x;p.appendChild(e);return e};
(function(){const s=$('c1'),L=44,R=600,T=6,B=138,H=B-T;
 const v=[1.2,1.8,2.3,2.7,3.1,2.4,2.8,3.4,2.5,3.2,4.4,3.0,3.8,4.0,3.1,3.4,4.5,3.3,4.2,4.0,4.8,4.0,5.2,5.6,6.4,5.0,5.6,6.2,7.2,7.0,6.8];
 const w=[200,220,250,280,300,310,340,300,310,330,320,310,330,330,340,350,390,400,420,380,410,420,440,430,440,490,520,500,470,450,480];
 const xs=i=>L+10+i*(R-L-20)/30;
 [0,2,4,6,8,10].forEach((t,i)=>{const y=B-t/10*H;el(s,'line',{x1:L,x2:R,y1:y,y2:y,stroke:'#e5eef5'});el(s,'text',{x:L-8,y:y+4,'text-anchor':'end'},t==0?'0':t+'K');el(s,'text',{x:R+12,y:y+4},t*50)});
 for(let i=0;i<31;i++)el(s,'line',{x1:xs(i),x2:xs(i),y1:T,y2:B,stroke:'#eef4f8'});
 v.forEach((a,i)=>{const h=a/10*H;el(s,'rect',{x:xs(i)-5,y:B-h,width:10,height:h,rx:1.5,fill:'#0f3f95'})});
 const pts=w.map((a,i)=>[xs(i),B-a/500*H]);
 el(s,'path',{d:pts.map((p,i)=>(i?'L':'M')+p[0]+' '+p[1]).join(''),fill:'none',stroke:'#1ea7e8','stroke-width':2.2});
 pts.forEach(p=>el(s,'circle',{cx:p[0],cy:p[1],r:3,fill:'#1ea7e8',stroke:'#fff','stroke-width':1}));
 [1,5,10,15,20,25,30].forEach(d=>el(s,'text',{x:xs(d-1),y:B+22,'text-anchor':'middle'},'Apr '+d));
})();
const TV=[['High Yield Anatomy Revision',12456,'#0a56a8','t1'],['Medicine Important Questions',8920,'#0b5cc4','t2'],['Surgery MCQs Discussion',6542,'#38aef5','t3'],['Pathology Quick Revision',5820,'#7ccaf7','t4'],['Pharmacology Essential Topics',4210,'#b9e1fa','t5']];
$('tp').innerHTML=TV.map(t=>`<div><span class="th ${t[3]}"><i class="bi bi-play-circle-fill"></i></span><span>${t[0]}</span><span class="bar"><i style="width:${t[1]/12456*205}px;background:${t[2]}"></i>${t[1].toLocaleString('en-US')} views</span></div>`).join('');
let active=true;
const rows=$('rows');
const previewDialog=$('video-preview-dialog');
const previewPlayer=$('video-preview-player');
const categoryDonut=$('video-category-donut');
const categoryTotal=$('video-category-total');
const categoryLegend=$('video-category-legend');
const statusDonut=$('video-status-donut');
const statusTotal=$('video-status-total');
const statusLegend=$('video-status-legend');
const sortButtons=Array.from(document.querySelectorAll('button[data-sort]'));
let videos=[];
let sortField='createdAt';
let sortDirection=-1;

function setEmptyRow(message){
 const row=document.createElement('tr');
 const cell=document.createElement('td');
 cell.colSpan=9;
 cell.textContent=message;
 row.appendChild(cell);
 rows.replaceChildren(row);
}

function formatDuration(seconds){
 if(!Number.isFinite(seconds)||seconds<=0)return '—';
 return `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
}

function formatDate(value){
 const date=new Date(value);
 return Number.isNaN(date.getTime())?'—':date.toLocaleDateString();
}

function getStatus(video){
 return video.uploadStatus==='uploaded'?video.publishingStatus:'Processing';
}

function setDonut(donut,totalElement,legend,entries,total){
 totalElement.textContent=total.toLocaleString('en-US');
 let offset=0;
 const segments=entries.filter(entry=>entry.count>0).map((entry,index)=>{
  const start=offset;
  offset+=entry.count/total*100;
  return `${entry.color} ${start}% ${index===entries.length-1?'100%':offset+'%'}`;
 });
 donut.style.background=segments.length?`conic-gradient(${segments.join(',')})`:'#e5eef5';
 legend.replaceChildren();
 if(!total){
  const empty=document.createElement('span');
  empty.textContent='No video data yet.';
  legend.appendChild(empty);
  return;
 }
 entries.forEach(entry=>{
  if(!entry.count)return;
  const item=document.createElement('div');
  const marker=document.createElement('i');
  marker.style.background=entry.color;
  const label=document.createElement('span');
  label.textContent=entry.label;
  const count=document.createElement('b');
  count.textContent=entry.count.toLocaleString('en-US');
  const percentage=document.createElement('span');
  percentage.textContent=`(${Math.round(entry.count/total*100)}%)`;
  item.append(marker,label,count,percentage);
  legend.appendChild(item);
 });
}

function renderDistributions(){
 const categoryCounts=new Map();
 const statusCounts=new Map([
  ['Published',0],
  ['Processing',0],
  ['Draft',0],
  ['Scheduled',0],
 ]);
 videos.forEach(video=>{
  const subject=video.subject||'Other';
  categoryCounts.set(subject,(categoryCounts.get(subject)||0)+1);
  const status=getStatus(video);
  statusCounts.set(status,(statusCounts.get(status)||0)+1);
 });

 const categoryColors=['#0a56a8','#2da6f0','#1fb57f','#f9a823','#f44f4f','#8b4fe0'];
 const categories=Array.from(categoryCounts,([label,count],index)=>({
  label,
  count,
  color:categoryColors[index%categoryColors.length],
 })).sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label));
 const statusColors={
  Published:'#12b27a',
  Processing:'#f9a823',
  Draft:'#2d88f0',
  Scheduled:'#8b4fe0',
 };
 const statuses=Array.from(statusCounts,([label,count])=>({
  label,
  count,
  color:statusColors[label]||'#7b8794',
 }));
 setDonut(categoryDonut,categoryTotal,categoryLegend,categories,videos.length);
 setDonut(statusDonut,statusTotal,statusLegend,statuses,videos.length);
}

function sortValue(video,field){
 if(field==='status')return getStatus(video);
 if(field==='durationSeconds')return Number(video.durationSeconds)||0;
 if(field==='views')return Number(video.views)||0;
 if(field==='createdAt')return Date.parse(video.createdAt)||0;
 return String(video[field]||'');
}

function renderVideos(){
 rows.replaceChildren();
 if(!videos.length){
  setEmptyRow('No videos uploaded yet.');
  return;
 }
 const sortedVideos=videos.slice().sort((left,right)=>{
  const a=sortValue(left,sortField);
  const b=sortValue(right,sortField);
  const comparison=typeof a==='number'&&typeof b==='number'
   ?a-b
   :String(a).localeCompare(String(b),undefined,{numeric:true,sensitivity:'base'});
  return comparison*sortDirection;
 });
 sortedVideos.forEach((video,index)=>{
  const row=document.createElement('tr');
  const values=[
   index+1,
   null,
   video.videoTitle,
   video.subject,
   formatDuration(video.durationSeconds),
   '—',
   formatDate(video.createdAt),
  ];
  values.forEach((value,columnIndex)=>{
   const cell=document.createElement('td');
   if(columnIndex===1){
    const thumbnail=document.createElement('span');
    thumbnail.className='th';
    thumbnail.style.cssText='width:50px;height:28px;margin:2px 0';
    const icon=document.createElement('i');
    icon.className='bi bi-play-circle-fill';
    thumbnail.appendChild(icon);
    cell.appendChild(thumbnail);
   }else{
    cell.textContent=String(value);
   }
   if(columnIndex===4)cell.className='m';
   row.appendChild(cell);
  });
  const statusCell=document.createElement('td');
  const status=document.createElement('span');
  const statusText=getStatus(video);
  const statusClass={
   Published:'ok',
   Processing:'pr',
   Draft:'draft',
   Scheduled:'scheduled',
  }[statusText]||'pr';
  status.className=`pl ${statusClass}`;
  status.textContent=statusText;
  statusCell.appendChild(status);
  row.appendChild(statusCell);
  const actions=document.createElement('td');
  actions.className='video-actions';
  [
   ['preview','bi-eye','Preview video',''],
   ['edit','bi-pencil','Edit video details',''],
   ['delete','bi-trash','Delete video','danger'],
  ].forEach(([action,icon,label,variant])=>{
   const button=document.createElement('button');
   button.type='button';
   button.className=`video-action${variant?' '+variant:''}`;
   button.dataset.videoAction=action;
   button.dataset.videoId=video.id;
   button.title=label;
   if(video.uploadStatus!=='uploaded'&&(action==='preview'||action==='edit')){
    button.disabled=true;
    button.title='Available after the upload finishes';
   }
   button.setAttribute('aria-label',`${label}: ${video.videoTitle}`);
   const iconElement=document.createElement('i');
   iconElement.className=`bi ${icon}`;
   iconElement.setAttribute('aria-hidden','true');
   button.appendChild(iconElement);
   actions.appendChild(button);
  });
  row.appendChild(actions);
  rows.appendChild(row);
 });
}

async function previewVideo(video,button){
 button.disabled=true;
 try{
  const preview=await getAdminVideoPreview(video.id,window);
  if(!active)return;
  previewPlayer.src=preview.url;
  previewPlayer.load();
  previewDialog.showModal();
 }catch(error){
  if(active)showAdminToast(`Unable to preview "${video.videoTitle}". ${error.message}`);
 }finally{
  button.disabled=false;
 }
}

async function removeVideo(video,button){
 let confirmed;
 try{
  confirmed=await requestAdminConfirmation(
   `Delete "${video.videoTitle}" and its stored video and thumbnail?`,
  );
 }catch(error){
  showAdminToast(error.message);
  return;
 }
 if(!confirmed)return;

 button.disabled=true;
 try{
  await deleteAdminVideo(video.id,window);
  if(!active)return;
  videos=videos.filter(item=>item.id!==video.id);
  renderDistributions();
  renderVideos();
  showAdminToast(`"${video.videoTitle}" was deleted.`, 'success');
 }catch(error){
  if(active)showAdminToast(`Unable to delete "${video.videoTitle}". ${error.message}`);
 }finally{
  button.disabled=false;
 }
}

function handleVideoAction(event){
 const button=event.target instanceof Element
  ?event.target.closest('button[data-video-action]')
  :null;
 if(!button||!rows.contains(button))return;
 const video=videos.find(item=>item.id===button.dataset.videoId);
 if(!video){
  showAdminToast('The selected video is no longer available.');
  return;
 }
 if(button.dataset.videoAction==='preview')void previewVideo(video,button);
 else if(button.dataset.videoAction==='edit')navigate(
  `fmge-upload-video?videoId=${encodeURIComponent(video.id)}`,
 );
 else if(button.dataset.videoAction==='delete')void removeVideo(video,button);
}

function closeVideoPreview(){
 previewPlayer.pause();
 previewPlayer.removeAttribute('src');
 previewPlayer.load();
}

function closePreviewDialog(){
 if(previewDialog.open)previewDialog.close();
}

function handleSort(event){
 const button=event.currentTarget;
 const field=button.dataset.sort;
 if(sortField===field)sortDirection*=-1;
 else{
  sortField=field;
  sortDirection=field==='createdAt'||field==='durationSeconds'?-1:1;
 }
 sortButtons.forEach(sortButton=>{
  const isActive=sortButton.dataset.sort===sortField;
  sortButton.dataset.direction=isActive?(sortDirection===1?'ascending':'descending'):'';
  sortButton.closest('th').setAttribute(
   'aria-sort',
   isActive?(sortDirection===1?'ascending':'descending'):'none',
  );
 });
 renderVideos();
}

sortButtons.forEach(button=>{
 button.addEventListener('click',handleSort);
 const isActive=button.dataset.sort===sortField;
 button.dataset.direction=isActive?'descending':'';
 button.closest('th').setAttribute('aria-sort',isActive?'descending':'none');
});
rows.addEventListener('click',handleVideoAction);
$('close-video-preview').addEventListener('click',closePreviewDialog);
previewDialog.addEventListener('close',closeVideoPreview);
loadAdminVideos(window)
 .then(result=>{if(active){videos=result;renderDistributions();renderVideos()}})
 .catch(error=>{
  if(!active)return;
  setEmptyRow(`Unable to load videos: ${error.message}`);
  renderDistributions();
 });
return ()=>{
 active=false;
 uploadButton.removeEventListener('click',openUpload);
 rows.removeEventListener('click',handleVideoAction);
 $('close-video-preview').removeEventListener('click',closePreviewDialog);
 previewDialog.removeEventListener('close',closeVideoPreview);
 sortButtons.forEach(button=>button.removeEventListener('click',handleSort));
};
}
