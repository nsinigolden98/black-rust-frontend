import type {ChangeEvent, FormEvent} from 'react';
import {useEffect, useRef, useState} from 'react';
import {useNavigate, useSearchParams} from 'react-router-dom';
import {ArrowLeft, Camera, ImagePlus, LoaderCircle, Trash2, X, CirclePlus} from 'lucide-react';
import {useAuth} from '@/app/AuthProvider';
import { ImageEditor } from '@/features/publishing/components/ImageEditor';
import {requireApi,apiRequest} from '@/lib/api';
import {uploadImage,deleteStoredImage} from '@/lib/data';

const intents = ['Share an idea','Request feedback','Find collaborators','Promote a business','Showcase a project','Ask a question','Share an opportunity','Seek mentorship','Founder update'];
type Preview = {file: File; url: string};

export function CreatePost({communityId: suppliedCommunityId}: {communityId?: string}) {
  const {user, profile} = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const communityId = suppliedCommunityId || params.get('community') || undefined;
  const [content,setContent]=useState('');
  const [intent,setIntent]=useState(intents[0]);
  const [files,setFiles]=useState<Preview[]>([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [cameraOpen,setCameraOpen]=useState(false);
  const [editingIndex,setEditingIndex]=useState<number|null>(null);
  const [cameraError,setCameraError]=useState('');
  const [mentionOpen,setMentionOpen]=useState(false);
  const [mentionSearch,setMentionSearch]=useState('');
  const [mentionResults,setMentionResults]=useState<Array<{id:string;username:string;display_name:string}>>([]);
  const videoRef=useRef<HTMLVideoElement>(null);
  const streamRef=useRef<MediaStream|null>(null);
  const previewUrls=useRef<string[]>([]);
  const galleryRef=useRef<HTMLInputElement>(null);
  const cameraFallbackRef=useRef<HTMLInputElement>(null);

  useEffect(()=>()=>{previewUrls.current.forEach(URL.revokeObjectURL);streamRef.current?.getTracks().forEach(track=>track.stop());},[]);
  useEffect(()=>{let active=true;const search=async()=>{const term=mentionSearch.trim().replace(/^@/,'');if(!mentionOpen||term.length<2){setMentionResults([]);return;}const{data,error}=await requireApi().from('profiles').select('id,username,display_name').ilike('username',`${term}%`).limit(6);if(active&&!error)setMentionResults((data||[]) as Array<{id:string;username:string;display_name:string}>);};void search();return()=>{active=false;};},[mentionSearch,mentionOpen]);
  function insertMention(username:string){setContent(current=>`${current}${current&&!current.endsWith(' ')?' ':''}@${username} `);setMentionSearch('');setMentionResults([]);setMentionOpen(false);}
  async function openCamera(){
    setCameraError('');
    if(!navigator.mediaDevices?.getUserMedia){cameraFallbackRef.current?.click();return;}
    try{
      const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
      streamRef.current=stream;setCameraOpen(true);
      requestAnimationFrame(()=>{if(videoRef.current){videoRef.current.srcObject=stream;void videoRef.current.play();}});
    }catch(err){setCameraError(err instanceof Error?`${err.message}. You can choose a photo from your device instead.`:'Camera permission was not granted.');cameraFallbackRef.current?.click();}
  }
  function closeCamera(){streamRef.current?.getTracks().forEach(track=>track.stop());streamRef.current=null;setCameraOpen(false);}
  function capturePhoto(){
    const video=videoRef.current;if(!video||!video.videoWidth)return;
    const canvas=document.createElement('canvas');canvas.width=video.videoWidth;canvas.height=video.videoHeight;
    const context=canvas.getContext('2d');if(!context)return;context.drawImage(video,0,0);
    canvas.toBlob(blob=>{if(!blob)return;const file=new File([blob],`black-camera-${Date.now()}.jpg`,{type:'image/jpeg'});addFiles([file]);closeCamera();},'image/jpeg',0.9);
  }
  function addFiles(chosen:File[]){
    const allowed=chosen.filter(file=>file.type.startsWith('image/')).slice(0,Math.max(0,4-files.length));
    const additions=allowed.map(file=>({file,url:URL.createObjectURL(file)}));previewUrls.current.push(...additions.map(item=>item.url));
    setFiles(current=>[...current,...additions].slice(0,4));
  }
  function chooseFiles(event:ChangeEvent<HTMLInputElement>){addFiles(Array.from(event.target.files||[]));event.target.value='';}
  function removeFile(index:number){const removed=files[index];if(removed){URL.revokeObjectURL(removed.url);previewUrls.current=previewUrls.current.filter(url=>url!==removed.url);}setFiles(current=>current.filter((_,i)=>i!==index));}
  async function submit(event:FormEvent){
    event.preventDefault();if(!user||(!content.trim()&&!files.length))return;
    setBusy(true);setError('');let postId:string|null=null;const uploadedPaths:string[]=[];
    try{
      const s=requireApi();
      const{data:post,error:postError}=await s.from('posts').insert({user_id:user.id,content:content.trim()||'Shared an image.',intent,category:null}).select('id').single();
      if(postError)throw postError;postId=post.id;
      const uploads=[] as Awaited<ReturnType<typeof uploadImage>>[];for(const item of files){const uploaded=await uploadImage(item.file,user.id,'posts');uploads.push(uploaded);uploadedPaths.push(uploaded.path);}
      if(uploads.length){for(const item of uploads){if(!item.mediaId)throw new Error('The media upload completed without a media ID.');await apiRequest(`/posts/${post.id}/media`,{method:'POST',body:JSON.stringify({media_id:item.mediaId})});}}
      if(communityId){const{error:communityError}=await s.from('community_posts').insert({community_id:communityId,post_id:post.id,created_by:user.id});if(communityError)throw communityError;}
      const mentionedHandles=[...new Set(Array.from(content.matchAll(/@([a-z0-9_]{3,24})/gi),match=>match[1].toLowerCase()))];
      if(mentionedHandles.length){const{error:mentionError}=await s.rpc('black_add_post_mentions',{p_post_id:post.id,p_usernames:mentionedHandles});if(mentionError)throw mentionError;}
      navigate(communityId?'/communities':'/',{replace:true});
    }catch(err){if(postId)await requireApi().from('posts').delete().eq('id',postId);if(uploadedPaths.length)await Promise.all(uploadedPaths.map(path=>deleteStoredImage(path).catch(()=>undefined)));setError(err instanceof Error?err.message:'Post could not be published.');}
    finally{setBusy(false);}
  }
  return <section className="create-page">
    <header className="page-header create-page-header"><button type="button" className="icon-button" onClick={()=>navigate(-1)} aria-label="Go back"><ArrowLeft/></button><div><p className="eyebrow">{communityId?'COMMUNITY CONTRIBUTION':'SHARE WITH THE BLACK NETWORK'}</p><h1>Create a post</h1></div><button type="button" className="secondary-button" onClick={()=>navigate("/home?createStory=1") }><CirclePlus size={15}/> Add a status</button><span className="create-step">01 / 01</span></header>
    <form className="create-workspace" onSubmit={submit}>
      <div className="create-editor-main">
        <div className="create-author"><div className="avatar">{profile?.display_name?.[0]||' '}</div><div><b>{profile?.display_name||'Your profile'}</b><small>@{profile?.username||'member'} · Public audience</small></div></div>
        <label className="create-intent-label">WHAT ARE YOU SHARING?<select value={intent} onChange={event=>setIntent(event.target.value)}>{intents.map(item=><option key={item}>{item}</option>)}</select></label>
        <textarea className="create-post-textarea" value={content} onChange={event=>setContent(event.target.value)} placeholder="Share an idea, a milestone, a challenge, a question or an opportunity…" rows={9} maxLength={12000}/>
        <div className="create-composer-tools"><button type="button" className="secondary-button" onClick={()=>setMentionOpen(value=>!value)}>@ Mention people</button>{mentionOpen&&<div className="mention-picker"><input value={mentionSearch} onChange={event=>setMentionSearch(event.target.value)} placeholder="Search username…" autoComplete="off"/>{mentionResults.map(person=><button type="button" key={person.id} onClick={()=>insertMention(person.username)}><b>{person.display_name}</b><span>@{person.username}</span></button>)}{mentionSearch.trim().length>=2&&!mentionResults.length&&<small>No matching accounts found.</small>}</div>}<span>Use @username to mention a person in your post.</span></div>
        <div className="create-character-count">{content.length.toLocaleString()} / 12,000</div>
        {files.length>0&&<div className="image-preview-grid">{files.map((item,index)=><div className="image-preview" key={item.url}><img src={item.url} alt={`Attachment ${index+1} preview`}/><button type="button" onClick={()=>setEditingIndex(index)} aria-label={`Edit image ${index+1}`}>Edit</button><button type="button" onClick={()=>removeFile(index)} aria-label="Remove image"><Trash2 size={15}/></button></div>)}</div>}
        {cameraOpen&&<div className="camera-capture"><video ref={videoRef} autoPlay playsInline muted/><div><button type="button" className="primary-button" onClick={capturePhoto}><Camera size={17}/> Capture photo</button><button type="button" className="secondary-button" onClick={closeCamera}><X size={16}/> Close camera</button></div></div>}
        {cameraError&&<p className="form-error">{cameraError}</p>}
        {error&&<p className="form-error">{error}</p>}
        <input ref={galleryRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple hidden onChange={chooseFiles}/>
        <input ref={cameraFallbackRef} type="file" accept="image/*" capture="environment" hidden onChange={chooseFiles}/>
        <div className="create-attachment-row"><button type="button" className="secondary-button" onClick={()=>galleryRef.current?.click()} disabled={files.length>=4}><ImagePlus size={17}/> Photo library</button><button type="button" className="secondary-button" onClick={()=>void openCamera()} disabled={files.length>=4}><Camera size={17}/> Use camera</button><span>Up to 4 images · compressed before upload</span></div>
      </div>
      <aside className="create-editor-side"><div className="create-side-card"><span className="eyebrow">YOUR VOICE MATTERS</span><h2>Build in public.</h2><p>Share progress, ask for feedback and let the right people discover what you're building.</p></div><div className="create-side-card tips-card"><b>Good posts start conversations</b><ul><li>Be clear about what you're building.</li><li>Ask a question when you need input.</li><li>Tag people with @username to mention them.</li></ul></div><button className="primary-button publish-button" disabled={busy||(!content.trim()&&!files.length)}>{busy?<><LoaderCircle className="spin" size={17}/> Publishing…</>:'Publish to BLACK'}</button><small className="publish-note">Your post will appear on your profile and in the relevant feed.</small></aside>
    </form>
    {editingIndex!==null&&files[editingIndex]&&<ImageEditor file={files[editingIndex].file} onClose={()=>setEditingIndex(null)} onSave={edited=>{const old=files[editingIndex];URL.revokeObjectURL(old.url);const url=URL.createObjectURL(edited);previewUrls.current.push(url);setFiles(current=>current.map((item,index)=>index===editingIndex?{file:edited,url}:item));}}/>}
  </section>;
}
