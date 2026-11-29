use std::io::{self, Cursor, Read, Write};
use base64::{engine::general_purpose::STANDARD, Engine};
use sha2::{Digest, Sha256};
const MAX_BYTES: usize = 15 * 1024 * 1024;
const MAX_PIXELS: u64 = 40_000_000;
fn probe(b: &[u8]) -> Result<(&'static str, u32, u32), &'static str> {
    if b.len() >= 33 && b.starts_with(b"\x89PNG\r\n\x1a\n") && &b[12..16] == b"IHDR" {
        if b.windows(4).any(|part| part==b"eXIf"){return Err("unsupported");}
        return Ok(("image/png",u32::from_be_bytes(b[16..20].try_into().unwrap()),u32::from_be_bytes(b[20..24].try_into().unwrap())));
    }
    if b.len() >= 10 && (b.starts_with(b"GIF87a") || b.starts_with(b"GIF89a")) {
        return Ok(("image/gif",u16::from_le_bytes([b[6],b[7]]) as u32,u16::from_le_bytes([b[8],b[9]]) as u32));
    }
    if b.starts_with(&[255,216]) {
        let mut i=2; let mut dimensions=None;
        while i+3<b.len() {
            if b[i]!=255 {return Err("unsupported");} i+=1;
            while i<b.len() && b[i]==255 {i+=1;}
            if i>=b.len(){break;}
            let marker=b[i];i+=1;
            if marker==217 || marker==218 {break;}
            if marker==1 || (208..=215).contains(&marker){continue;}
            if i+2>b.len(){break;}
            let len=u16::from_be_bytes([b[i],b[i+1]]) as usize;
            if len<2 || i+len>b.len(){return Err("invalid");}
            // EXIF orientation is deliberately handled by the mature fallback.
            if marker==225 {return Err("unsupported");}
            if [192,193,194,195,197,198,199,201,202,203,205,206,207].contains(&marker) && len>=7 {
                dimensions=Some(("image/jpeg",u16::from_be_bytes([b[i+5],b[i+6]]) as u32,u16::from_be_bytes([b[i+3],b[i+4]]) as u32));
            }
            i+=len;
        }
        if let Some(size)=dimensions{return Ok(size);}
    }
    Err("unsupported")
}
fn process(b:&[u8])->serde_json::Value {
    let (mime,w,h)=match probe(b){Ok(v)=>v,Err(error)=>return serde_json::json!({"error":error})};
    if w==0 || h==0 || w as u64*h as u64>MAX_PIXELS || w>32767 || h>32767{return serde_json::json!({"error":"pixels"});}
    let mut reader=image::ImageReader::new(Cursor::new(b));
    reader=match reader.with_guessed_format(){Ok(r)=>r,Err(_)=>return serde_json::json!({"error":"invalid"})};
    let mut limits=image::Limits::default();limits.max_image_width=Some(32767);limits.max_image_height=Some(32767);limits.max_alloc=Some(256*1024*1024);reader.limits(limits);
    let decoded=match reader.decode(){Ok(v)=>v,Err(_)=>return serde_json::json!({"error":"invalid"})};
    let thumb=decoded.thumbnail(w.min(256),h.min(256));let mut png=Cursor::new(Vec::new());
    if thumb.write_to(&mut png,image::ImageFormat::Png).is_err(){return serde_json::json!({"error":"invalid"});}
    serde_json::json!({"mime":mime,"width":w,"height":h,"thumbnail":format!("data:image/png;base64,{}",STANDARD.encode(png.into_inner())),"sha256":format!("{:x}",Sha256::digest(b)),"engine":"rust","bytes":b.len()})
}
fn main()->io::Result<()> {
    let stdin=io::stdin();let mut input=stdin.lock();let stdout=io::stdout();let mut output=stdout.lock();
    loop {
        let mut header=[0;4];match input.read_exact(&mut header){Ok(())=>{},Err(e) if e.kind()==io::ErrorKind::UnexpectedEof=>return Ok(()),Err(e)=>return Err(e)};
        let len=u32::from_le_bytes(header) as usize;if len==0 || len>MAX_BYTES{return Ok(());}
        let mut bytes=vec![0;len];input.read_exact(&mut bytes)?;
        let response=serde_json::to_vec(&process(&bytes))?;
        output.write_all(&(response.len() as u32).to_le_bytes())?;output.write_all(&response)?;output.flush()?;
    }
}
#[cfg(test)]mod tests {
 use super::*;
 #[test]fn png_dimensions_and_alpha_preview(){let b=STANDARD.decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=").unwrap();let r=process(&b);assert_eq!(r["width"],1);assert_eq!(r["height"],1);assert!(r["thumbnail"].as_str().unwrap().starts_with("data:image/png;base64,"));assert_eq!(r["sha256"],format!("{:x}",Sha256::digest(&b)));}
 #[test]fn rejects_pixels(){let mut b=vec![0;33];b[..8].copy_from_slice(b"\x89PNG\r\n\x1a\n");b[12..16].copy_from_slice(b"IHDR");b[16..20].copy_from_slice(&100000u32.to_be_bytes());b[20..24].copy_from_slice(&100000u32.to_be_bytes());assert_eq!(process(&b)["error"],"pixels");}
 #[test]fn short_inputs_never_panic(){for n in 0..34{let b=vec![255;n];let _=process(&b);}}
}
