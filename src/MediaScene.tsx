import type { DesignElement, DesignPage } from './model';
import { Scene } from './Scene';
import { VideoPlayer } from './VideoPlayer';
import './presentation.css';

/** Keep media in the original layer order, with unscaled native playback controls. */
export function MediaScene({ page, width, height }: { page: DesignPage; width: number; height: number }) {
  const layers: Array<{ key: string; elements?: DesignElement[]; video?: DesignElement }> = [];
  for (const element of page.elements.filter(element => !element.hidden)) {
    if (element.kind === 'video') layers.push({ key: element.id, video: element });
    else {
      const last = layers.at(-1);
      if (last?.elements) last.elements.push(element);
      else layers.push({ key: element.id, elements: [element] });
    }
  }
  return <div className="media-scene" style={{ backgroundColor: page.background }}>
    {layers.map(layer => layer.video ? <div key={layer.key} className="media-scene-video"
      data-video-id={layer.video.id} style={{
        left: `${layer.video.x / width * 100}%`, top: `${layer.video.y / height * 100}%`,
        width: `${layer.video.width / width * 100}%`, height: `${layer.video.height / height * 100}%`,
        transform: `rotate(${layer.video.rotation}deg)`, opacity: layer.video.opacity,
        borderRadius: `${(layer.video.radius ?? 0) / layer.video.width * 100}% / ${(layer.video.radius ?? 0) / layer.video.height * 100}%`,
      }}><VideoPlayer element={layer.video} /></div> :
      <Scene key={layer.key} page={{ ...page, background: 'transparent', elements: layer.elements! }} width={width} height={height}
        className="media-scene-static" />)}
  </div>;
}
