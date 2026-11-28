export const youtubeIdPattern = /^[a-zA-Z0-9_-]{11}$/;
export const videoAssetPathPattern = /^\/api\/videos\/[0-9a-f-]{36}\/file(?:\?design=[0-9a-f-]{36}(?:&share=[a-zA-Z0-9_-]{32})?)?$/i;
export const videoDataPattern = /^(?:data:video\/(mp4|webm);base64,[a-z0-9+/=\s]+|\/api\/videos\/[0-9a-f-]{36}\/file(?:\?design=[0-9a-f-]{36}(?:&share=[a-zA-Z0-9_-]{32})?))$/i;
export const videoPosterPattern = /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=\s]+$/i;
