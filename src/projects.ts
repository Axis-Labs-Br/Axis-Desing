import type { DesignDocument } from './model';

export interface ProjectSummary extends Pick<DesignDocument,
  'id' | 'title' | 'width' | 'height' | 'mode' | 'createdAt' | 'updatedAt' | 'favorite' | 'deletedAt' | 'ownerId' | 'visibility' | 'shareId'> {
  summary: true;
  pageCount: number;
  sheetCount: number;
  preview: DesignDocument;
}

export type ProjectItem = DesignDocument | ProjectSummary;
export type ProjectMetadata = Partial<Pick<DesignDocument, 'title' | 'favorite' | 'deletedAt'>>;
export const isProjectSummary = (project: ProjectItem): project is ProjectSummary => 'summary' in project && project.summary === true;
export const projectPreview = (project: ProjectItem) => isProjectSummary(project) ? project.preview : project;
