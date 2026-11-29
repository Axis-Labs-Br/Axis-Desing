"""Local SAM 2.1 box segmentation bridge. Setup downloads explicit pinned weights; inference never downloads."""
import base64
import contextlib
import importlib.util
import io
import json
import math
import os
import pathlib
import sys

REPO = 'facebook/sam2.1-hiera-tiny'
REVISION = 'de431c4043854a71d8101e17995dfe596bf101a5'
ROOT = pathlib.Path(__file__).resolve().parents[1]
MODEL_PATH = pathlib.Path(os.environ.get('AXIS_SAM2_PATH', ROOT / '.axis-data' / 'models' / 'sam2-tiny'))
FILES = ['config.json', 'model.safetensors', 'preprocessor_config.json', 'processor_config.json']
_runtime = None

def load_runtime():
    global _runtime
    if _runtime is not None:
        return _runtime
    if not status()['available']:
        raise ValueError(status()['message'])
    import torch
    from transformers import Sam2Model, Sam2Processor
    automatic_cuda = torch.cuda.is_available() and torch.cuda.mem_get_info()[0] >= 1_610_612_736
    device = os.environ.get('AXIS_SEGMENTATION_DEVICE', 'cuda' if automatic_cuda else 'cpu')
    if device not in ['cuda', 'cpu']:
        raise ValueError('AXIS_SEGMENTATION_DEVICE deve ser cpu ou cuda.')
    processor = Sam2Processor.from_pretrained(str(MODEL_PATH), local_files_only=True)
    model = Sam2Model.from_pretrained(str(MODEL_PATH), local_files_only=True).to(device).eval()
    _runtime = (processor, model, device)
    return _runtime

def warmup():
    _, _, device = load_runtime()
    return {**status(), 'ready': True, 'device': device, 'pid': os.getpid()}

def status():
    installed = all((MODEL_PATH / name).is_file() for name in FILES)
    dependencies = all(importlib.util.find_spec(name) for name in ['torch', 'transformers', 'PIL', 'numpy'])
    return {'available': bool(installed and dependencies), 'installed': installed, 'message': 'SAM 2 local pronto para recortar objetos.' if installed and dependencies else 'Prepare o SAM 2 local com python scripts/segment_objects.py --setup. É necessário Python, PyTorch, Transformers, Pillow e NumPy.'}

def setup():
    from huggingface_hub import snapshot_download
    snapshot_download(REPO, revision=REVISION, local_dir=str(MODEL_PATH), allow_patterns=FILES + ['README.md'])
    return status()

def infer(request):
    if not status()['available']:
        raise ValueError(status()['message'])
    import numpy as np
    import torch
    from PIL import Image
    encoded = request.get('image', '')
    if not isinstance(encoded, str) or not encoded.startswith(('data:image/png;base64,', 'data:image/jpeg;base64,')):
        raise ValueError('Envie uma imagem PNG ou JPEG incorporada.')
    raw = base64.b64decode(encoded.split(',', 1)[1], validate=True)
    if len(raw) > 4 * 1024 * 1024:
        raise ValueError('A imagem de análise deve ter até 4 MB.')
    image = Image.open(io.BytesIO(raw))
    if image.width != request.get('width') or image.height != request.get('height') or max(image.size) > 4096:
        raise ValueError('As dimensões da imagem são inválidas.')
    image = image.convert('RGB')
    boxes = request.get('boxes', [])
    if not isinstance(boxes, list) or len(boxes) > 16:
        raise ValueError('Segmente no máximo 16 objetos por vez.')
    if not boxes:
        return {'masks': [], 'notes': ['Nenhuma camada de imagem foi indicada para segmentação.']}
    processor, model, device = load_runtime()
    pixel_inputs = processor(images=image, return_tensors='pt').to(device)
    masks = []
    notes = ['SAM 2 separa o objeto indicado pela caixa, mas pode juntar objetos próximos ou perder detalhes. Revise cada recorte. O fundo oculto não é reconstruído.']
    amp = torch.autocast('cuda', dtype=torch.bfloat16) if device == 'cuda' else contextlib.nullcontext()
    with torch.inference_mode(), amp:
        embeddings = model.get_image_embeddings(pixel_inputs['pixel_values'])
        for item in boxes:
            coords = [float(item[k]) for k in ['x', 'y', 'width', 'height']]
            if not all(math.isfinite(v) for v in coords) or min(coords) < 0 or coords[2] <= 0 or coords[3] <= 0 or coords[0] + coords[2] > 1000.01 or coords[1] + coords[3] > 1000.01:
                raise ValueError('Uma caixa de segmentação é inválida.')
            left = max(0, min(image.width - 1, math.floor(coords[0] / 1000 * image.width)))
            top = max(0, min(image.height - 1, math.floor(coords[1] / 1000 * image.height)))
            right = min(image.width, max(left + 1, math.ceil((coords[0] + coords[2]) / 1000 * image.width)))
            bottom = min(image.height, max(top + 1, math.ceil((coords[1] + coords[3]) / 1000 * image.height)))
            prompts = processor(images=image, input_boxes=[[[left, top, right, bottom]]], return_tensors='pt').to(device)
            outputs = model(image_embeddings=embeddings, input_boxes=prompts['input_boxes'], multimask_output=True)
            restored = processor.post_process_masks(outputs.pred_masks.cpu(), prompts['original_sizes'].cpu())[0]
            best = int(outputs.iou_scores[0, 0].argmax().item())
            mask = restored[0, best].numpy().astype(np.uint8) * 255
            alpha = Image.fromarray(mask, mode='L').crop((left, top, right, bottom))
            if alpha.getbbox() is None:
                notes.append(f'O objeto da camada {item["layerIndex"]} não pôde ser separado. O recorte retangular foi mantido.')
                continue
            rgba = Image.new('RGBA', alpha.size, (255, 255, 255, 255))
            rgba.putalpha(alpha)
            buffer = io.BytesIO()
            rgba.save(buffer, format='PNG', optimize=True)
            masks.append({'layerIndex': item['layerIndex'], 'mask': 'data:image/png;base64,' + base64.b64encode(buffer.getvalue()).decode('ascii'), 'score': float(outputs.iou_scores[0, 0, best].item())})
    return {'masks': masks, 'notes': notes, 'model': REPO, 'device': device, 'pid': os.getpid()}

def serve():
    # Only JSON replies go to stdout; framework diagnostics remain on stderr.
    while True:
        line = sys.stdin.buffer.readline(7_000_002)
        if not line:
            return
        request_id = None
        try:
            if len(line) > 7_000_001 or not line.endswith(b'\n'):
                raise ValueError('Solicitação muito grande.')
            request = json.loads(line)
            request_id = request.get('id')
            with contextlib.redirect_stdout(sys.stderr):
                action = request.get('action')
                result = warmup() if action == 'warmup' else status() if action == 'status' else infer(request['input'])
            reply = {'id': request_id, 'result': result}
        except Exception as error:
            reply = {'id': request_id, 'error': str(error)}
        print(json.dumps(reply, ensure_ascii=False), flush=True)

if __name__ == '__main__':
    try:
        if '--serve' in sys.argv:
            serve()
            sys.exit(0)
        if '--setup' in sys.argv:
            result = setup()
        elif '--status' in sys.argv:
            result = status()
        else:
            data = sys.stdin.buffer.read(7_000_001)
            if len(data) > 7_000_000:
                raise ValueError('Solicitação muito grande.')
            result = infer(json.loads(data))
        print(json.dumps(result, ensure_ascii=False))
    except Exception as error:
        print(json.dumps({'error': str(error)}, ensure_ascii=False))
        sys.exit(1)
