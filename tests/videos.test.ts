import { describe, expect, it } from 'vitest';
import { createDocument, element, parseDocument } from '../src/model';
import { youtubeElement, youtubeEmbedUrl, youtubeVideo } from '../src/video';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { Scene } from '../src/Scene';

describe('vídeos do YouTube e projetos portáteis', () => {
  it.each([
    ['https://www.youtube.com/watch?v=M7lc1UVf-VE&t=1m23s', 83],
    ['https://youtu.be/M7lc1UVf-VE?t=35', 35],
    ['youtube.com/shorts/M7lc1UVf-VE', 0],
    ['https://m.youtube.com/live/M7lc1UVf-VE', 0],
    ['https://www.youtube-nocookie.com/embed/M7lc1UVf-VE?start=12', 12],
  ])('interpreta o link %s', (link, start) => {
    expect(youtubeVideo(link)).toEqual({ id: 'M7lc1UVf-VE', start });
  });
  it.each(['https://youtube.com.evil.example/watch?v=M7lc1UVf-VE', 'https://youtube.com@evil.example/M7lc1UVf-VE', 'javascript:alert(1)', 'https://youtu.be/invalid', '<iframe src="https://example.com"></iframe>'])('rejeita links que não são vídeos seguros do YouTube: %s', link => {
    expect(youtubeVideo(link)).toBeNull();
  });
  it('mantém opções, capas e arquivos ao importar uma cópia editável', () => {
    const doc = createDocument('Com vídeos', 800, 600);
    const youtube = youtubeElement('https://youtu.be/M7lc1UVf-VE?t=45');
    youtube.video!.loop = true;
    const file = element('video', { src: 'data:video/webm;base64,AQID', video: { provider: 'file', poster: 'data:image/jpeg;base64,AQID', duration: 3, autoplay: true, muted: true, loop: false } });
    doc.pages[0].elements = [youtube, file];
    const copy = parseDocument(JSON.parse(JSON.stringify(doc)));
    expect(copy.pages[0].elements[0].video).toEqual(youtube.video);
    expect(copy.pages[0].elements[1].src).toBe(file.src);
    expect(copy.pages[0].elements[1].video).toEqual(file.video);
    expect(copy.pages[0].elements[1].id).not.toBe(file.id);
    const url = new URL(youtubeEmbedUrl(youtube.video!));
    expect(url.hostname).toBe('www.youtube-nocookie.com');
    expect(url.searchParams.get('playlist')).toBe('M7lc1UVf-VE');
    expect(url.searchParams.get('start')).toBe('45');
    expect(url.searchParams.get('controls')).toBe('0');
    expect(url.searchParams.get('enablejsapi')).toBe('1');
    expect(new URL(youtubeEmbedUrl({ ...youtube.video!, controls: true })).searchParams.get('controls')).toBe('1');
    const svg = renderToStaticMarkup(createElement(Scene, { page: doc.pages[0], width: 800, height: 600 }));
    expect(svg).toContain('data:image/jpeg;base64,AQID');
    expect(svg).not.toContain('data:video/');
    expect(svg).not.toContain('<iframe');
    expect(svg).not.toContain('<video');
  });
  it.each([
    { provider: 'youtube', youtubeId: '../arbitrary', autoplay: false, loop: false, muted: false },
    { provider: 'file', autoplay: 'yes', loop: false, muted: false },
    { provider: 'youtube', youtubeId: 'M7lc1UVf-VE', autoplay: false, loop: false, muted: false, controls: 'no' },
    { provider: 'file', autoplay: false, loop: false, muted: false, poster: 'https://external.example/image.jpg' },
  ])('valida o conteúdo dos vídeos importados', video => {
    const doc = createDocument();
    doc.pages[0].elements = [element('video', { src: 'data:video/webm;base64,AQID', video: video as NonNullable<ReturnType<typeof element>['video']> })];
    expect(() => parseDocument(doc)).toThrow('Vídeo inválido');
  });
});
