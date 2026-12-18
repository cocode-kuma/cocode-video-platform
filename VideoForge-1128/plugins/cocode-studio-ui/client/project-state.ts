import type { Message, Project, RenderRecord } from '../../../shared/contracts.js';
import { activeStatus } from '../../../shared/contracts.js';

type TimelineRecord = Message | RenderRecord;

function acceptsRecord(current: TimelineRecord, incoming: TimelineRecord, preferCurrentOnTie: boolean) {
  // A completed or failed job stays terminal. A manual resume has its own job id.
  if ('status' in current && 'status' in incoming) {
    const active = activeStatus(current.status);
    if (active !== activeStatus(incoming.status)) return active;
  }
  const before = current.revision ?? 0;
  const after = incoming.revision ?? 0;
  return after > before || (after === before && !preferCurrentOnTie);
}

function mergeTimeline<T extends TimelineRecord>(current: T[], incoming: T[], preferCurrentOnTie: boolean): T[] {
  const currentById = new Map(current.map(row => [row.id, row]));
  const merged = incoming.map(row => {
    const before = currentById.get(row.id);
    currentById.delete(row.id);
    return before && !acceptsRecord(before, row, preferCurrentOnTie) ? before : row;
  });
  merged.push(...currentById.values());
  if (currentById.size) merged.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return current.length === merged.length && current.every((row, index) => row === merged[index])
    ? current : merged;
}

export function mergeProjectSnapshot(current: Project | undefined, incoming: Project): Project {
  if (!current) return incoming;
  const preferCurrent = current.updatedAt >= incoming.updatedAt;
  const project = preferCurrent ? current : incoming;
  const messages = mergeTimeline(current.messages, incoming.messages, preferCurrent);
  const renders = mergeTimeline(current.renders, incoming.renders, preferCurrent);
  return project.messages === messages && project.renders === renders ? project : { ...project, messages, renders };
}

export function mergeProjectIndex(current: Project[], incoming: Project[], knownAtRequest: Set<string>) {
  const currentById = new Map(current.map(project => [project.id, project]));
  const merged = incoming.map(project => {
    const previous = currentById.get(project.id);
    currentById.delete(project.id);
    return mergeProjectSnapshot(previous, project);
  });
  return [...currentById.values()].filter(project => !knownAtRequest.has(project.id)).concat(merged);
}

export function applyJobUpdate(project: Project, job: RenderRecord, storyboard?: Project['storyboard']): Project {
  const current = project.renders.find(row => row.id === job.id);
  if (current && !acceptsRecord(current, job, false)) return project;
  const renders = current
    ? project.renders.map(row => row.id === job.id ? { ...row, ...job } : row)
    : [...project.renders, job].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return { ...project, renders, storyboard: storyboard ?? project.storyboard };
}
