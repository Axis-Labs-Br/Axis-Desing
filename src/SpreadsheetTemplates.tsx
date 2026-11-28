import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { createSpreadsheetTemplateData, spreadsheetTemplateCategory, spreadsheetTemplates } from './spreadsheet';
import { SpreadsheetTemplatePreview } from './SpreadsheetTemplatePreview';

export function SpreadsheetTemplates({ onChoose }: { onChoose: (id: string) => void }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('Todos');
  const previews = useMemo(() => new Map(spreadsheetTemplates.map((template) => [template.id, createSpreadsheetTemplateData(template.id).sheets[0]])), []);
  const categories = ['Todos', ...new Set(spreadsheetTemplates.map(spreadsheetTemplateCategory))];
  const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const filtered = spreadsheetTemplates.filter((template) => (category === 'Todos' || spreadsheetTemplateCategory(template) === category) && normalize(`${template.title} ${template.description} ${spreadsheetTemplateCategory(template)}`).includes(normalize(query.trim())));
  return <div className="sheet-template-gallery">
    <label className="sheet-template-search"><Search size={16} /><input aria-label="Buscar modelos de planilha" placeholder="Buscar modelos" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
    <div className="sheet-template-categories" aria-label="Categorias de modelos">{categories.map((item) => <button type="button" key={item} aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>)}</div>
    <div className="sheet-template-result-count">{filtered.length} modelos para começar</div>
    <div className="sheet-template-list">{filtered.map((template) => {
      const sheet = previews.get(template.id)!;
      return <button type="button" className="sheet-template-card" key={template.id} aria-label={`Usar modelo ${template.title}`} onClick={() => onChoose(template.id)}>
        <div className={`sheet-template-preview${template.featured ? ' is-featured' : ''}`}><SpreadsheetTemplatePreview sheet={sheet} /></div>
        <strong>{template.title}</strong><small>{template.featured ? 'Modelo completo · ' : ''}{spreadsheetTemplateCategory(template)}</small>
      </button>;
    })}</div>
    {!filtered.length && <p className="sheet-template-empty">Nenhum modelo encontrado. Tente outro nome ou categoria.</p>}
  </div>;
}
