// Configure with Supabase project URL and anon key. Never put service-role keys here.
window.SUPABASE_CONFIG={url:"https://aqtutjsubqplnjphinjq.supabase.co",anonKey:"sb_publishable__oSX4ddCVrL3SbHY1m_fEw_OOzfidzO"};
(function(){
const cfg=window.SUPABASE_CONFIG; if(!cfg.url.startsWith('http')){window.classAuth={configured:false,user:async()=>null,profile:async()=>null};return;}
const sb=window.supabase.createClient(cfg.url,cfg.anonKey);
const email=u=>u.toLowerCase().trim()+"@class54.invalid";
window.classAuth={
 signIn:async(u,p)=>sb.auth.signInWithPassword({email:email(u),password:p}),
 user:async()=>{let {data}=await sb.auth.getUser();return data.user},
 profile:async()=>{let {data:{user}}=await sb.auth.getUser();if(!user)return null;let {data,error}=await sb.from('class_profiles').select('*').eq('id',user.id).single();if(error)throw error;return data},
 signOut:async()=>sb.auth.signOut(),
 updateProfile:async(n,f)=>{let {data:{user}}=await sb.auth.getUser();let avatar=null;if(f){if(f.size>5*1024*1024)throw Error('size');let path=user.id+'/'+Date.now()+'_'+f.name.replace(/[^a-zA-Z0-9._-]/g,'_');let up=await sb.storage.from('avatars').upload(path,f,{upsert:true});if(up.error)throw up.error;avatar=sb.storage.from('avatars').getPublicUrl(path).data.publicUrl}let update={display_name:n};if(avatar)update.avatar_url=avatar;return sb.from('class_profiles').update(update).eq('id',user.id)},
 changePassword:async(oldp,newp)=>{let {data:{user}}=await sb.auth.getUser();let {error}=await sb.auth.signInWithPassword({email:user.email,password:oldp});if(error)return {error};return sb.auth.updateUser({password:newp})},
 createRoom:async()=>{let {data,error}=await sb.rpc('create_class_room');if(error)throw error;return data},
 enterRoom:async(code,pw)=>{let {data,error}=await sb.rpc('join_class_room',{p_code:code,p_password:pw||''});if(error)throw error;return data},
 room:async(code)=>sb.from('class_rooms').select('*').eq('room_code',code).single(),
 posts:async(code)=>sb.from('class_posts').select('*,class_profiles(display_name,avatar_url,username)').eq('room_code',code).order('created_at',{ascending:false}),
 post:async(code,body,files,format)=>{let {data:{user}}=await sb.auth.getUser();let uploaded=[];for(let f of files){if(f.size>20*1024*1024)throw Error('file-size');let path=user.id+'/'+Date.now()+'_'+f.name.replace(/[^a-zA-Z0-9._-]/g,'_');let up=await sb.storage.from('board-files').upload(path,f);if(up.error)throw up.error;uploaded.push({name:f.name,url:sb.storage.from('board-files').getPublicUrl(path).data.publicUrl,type:f.type})}return sb.from('class_posts').insert({room_code:code,body,attachments:uploaded,format:format||{}})},
 editPost:async(id,body)=>sb.from('class_posts').update({body}).eq('id',id),
 deletePost:async(id)=>sb.from('class_posts').delete().eq('id',id),
 like:async(id)=>sb.rpc('toggle_class_like',{p_post_id:id}),
 comments:async(id)=>sb.from('class_comments').select('*,class_profiles(display_name)').eq('post_id',id).order('created_at'),
 comment:async(id,text)=>sb.from('class_comments').insert({post_id:id,body:text}),
 setRoom:async(code,settings)=>sb.from('class_rooms').update(settings).eq('room_code',code),
 deleteRoom:async(code)=>sb.from('class_rooms').delete().eq('room_code',code),
 kick:async(code,uid)=>sb.rpc('remove_room_member',{p_code:code,p_user_id:uid}),
 members:async(code)=>sb.from('class_room_members').select('*,class_profiles(display_name,username)').eq('room_code',code)
};
})();
document.addEventListener('DOMContentLoaded',async()=>{if(!window.classAuth.configured)return;let u=await classAuth.user();let login=document.getElementById('loginLink'),board=document.getElementById('boardLink'),wrap=document.getElementById('profileWrap');if(login)login.style.display=u?'none':'';if(board)board.style.display=u?'':'none';if(wrap)wrap.style.display=u?'':'none';let btn=document.getElementById('profileButton'),menu=document.getElementById('profileMenu');if(btn&&menu)btn.onclick=()=>menu.style.display=menu.style.display==='block'?'none':'block';let logout=document.getElementById('logoutButton');if(logout)logout.onclick=async()=>{await classAuth.signOut();location.reload()};});
