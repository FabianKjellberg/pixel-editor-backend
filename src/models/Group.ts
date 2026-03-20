import { LayerEntity } from "./Layer"

export type GroupEntity = {
  type: 'group'
  id: string,
  projectId: string,
  name: string,
  collapsed: boolean,
  startIndex: number,
  endIndex: number,
}

export type GroupRow = {
  id: string,
  project_id: string,
  name: string,
  collapsed: number,
  start_index: number,
  end_index: number,
}

export type GroupEntityStart = {
  type: 'group-start'
  id: string,
  projectId: string,
  name: string,
  collapsed: boolean,
  zIndex: number,
}

export type GroupEntityEnd = {
  type: 'group-end'
  id: string,
  projectId: string,
  zIndex: number,
}

export type GroupEntityPart = GroupEntityEnd | GroupEntityStart

export const groupMapper = {
  fromRow: (group: GroupRow): GroupEntity => {
    return {
      type: 'group',
      id: group.id,
      projectId: group.project_id,
      name: group.name ?? undefined,
      collapsed: group.collapsed === 0 ? false: true,
      startIndex: group.start_index,
      endIndex: group.end_index,
    }
  },
  toRow: (group: GroupEntity): GroupRow => {
    return {
      id: group.id,
      project_id: group.projectId,
      name: group.name,
      collapsed: group.collapsed ? 1 : 0,
      start_index: group.startIndex,
      end_index: group.endIndex,
    }
  },
  toStartAndEnd: (group: GroupEntity): GroupEntityPart[] => {
    return [
      {
        type: 'group-start', 
        id: group.id, 
        projectId: group.projectId, 
        name: group.name, collapsed: 
        group.collapsed, 
        zIndex: group.startIndex
      },{
        type: 'group-end',
        id: group.id,
        projectId: group.projectId,
        zIndex: group.endIndex
      }
    ]
  }
}

export type LayerTreeItemEntity = LayerEntity | GroupEntity | undefined

