import { supabase } from '../../lib/supabase';
const bucket='lifeos-meals';
export function ownsPhoto(owner:string,path:string) {
  return !!owner && path.startsWith(owner+'/meals/') && /^[a-z0-9_-]+\.jpg$/i.test(path.slice(owner.length+7));
}

export async function compressMeal(file:File):Promise<Blob> {
  if (!/^image\/(jpeg|png|webp)$/i.test(file.type) || file.size>12*1024*1024)
    throw new Error('Choose a JPEG, PNG or WebP under 12 MB.');
  const image=await createImageBitmap(file);
  const canvas=document.createElement('canvas');
  try {
    const factor=Math.min(1,800/Math.max(image.width,image.height));
    canvas.width=Math.max(1,Math.round(image.width*factor));
    canvas.height=Math.max(1,Math.round(image.height*factor));
    const pen=canvas.getContext('2d',{alpha:false});
    if (!pen) throw new Error('Image processing unavailable.');
    pen.drawImage(image,0,0,canvas.width,canvas.height);
  } finally {image.close();}
  const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',.76));
  if (!blob || blob.type!=='image/jpeg' || blob.size>512*1024) throw new Error('Choose a smaller photo.');
  return blob;
}

export async function uploadMeal(owner:string,id:string,photo:Blob) {
  const path=owner+'/meals/'+id+'.jpg';
  if (!supabase || !ownsPhoto(owner,path)) throw new Error('Sign in again.');
  const result=await supabase.storage.from(bucket).upload(path,photo,{contentType:'image/jpeg',upsert:false});
  if (result.error) throw result.error;
  return path;
}

export async function downloadMeal(owner:string,path:string) {
  if (!supabase || !ownsPhoto(owner,path)) throw new Error('Unavailable photo');
  const result=await supabase.storage.from(bucket).download(path);
  if (result.error || !result.data) throw new Error('Unavailable photo');
  return result.data;
}

export async function removeMealPhoto(owner:string,path:string) {
  if (!supabase || !ownsPhoto(owner,path)) throw new Error('Unavailable photo');
  const result=await supabase.storage.from(bucket).remove([path]);
  if (result.error) throw result.error;
}
