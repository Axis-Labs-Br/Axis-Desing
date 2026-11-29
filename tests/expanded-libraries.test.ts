import {expect,it} from 'vitest';
import {existsSync,readFileSync} from 'node:fs';
import stock from '../public/photos/stock-catalog.json';
import objects from '../public/elements/objects.json';
import {validVectorPaths} from '../src/vectorTypes';
it('ships 600 distinct credited photos and original transparent vector objects',()=>{
 expect(stock.length).toBeGreaterThanOrEqual(600);expect(new Set(stock.map(p=>p.source)).size).toBe(stock.length);
 for(const photo of stock){expect(photo.source).toMatch(/^https:\/\/commons.wikimedia.org\//);expect(photo.author.length).toBeGreaterThan(0);expect(photo.license).toMatch(/^(CC BY|CC0|Public domain)/);const file=`public/photos/${photo.id}.jpg`;expect(existsSync(file)).toBe(true);expect(readFileSync(file).subarray(0,2).toString('hex')).toBe('ffd8');}
 expect(objects.length).toBeGreaterThanOrEqual(30);for(const asset of objects)expect(validVectorPaths(asset.paths)).toBe(true);
},30000);
