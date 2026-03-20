import { D1Database, D1PreparedStatement } from "@cloudflare/workers-types";
import { GroupEntity, groupMapper, GroupRow } from "../models/Group";

export function CreateGroupStatement(db: D1Database, params: GroupEntity): D1PreparedStatement {
  const groupRow = groupMapper.toRow(params)
  
  return db.prepare(`
    INSERT INTO layerGroup (id, project_id, name, collapsed, start_index, end_index)
      VALUES (?, ?, ?, ?, ?, ?)
  `).bind(
    groupRow.id,
    groupRow.project_id, 
    groupRow.name, 
    groupRow.collapsed,
    groupRow.start_index,
    groupRow.end_index,
  )
} 

export async function CreateGroup(db: D1Database, group: GroupEntity) {
  const groupRow = groupMapper.toRow(group)
  
  await db.prepare(`
    INSERT INTO layerGroup (id, project_id, name, collapsed, start_index, end_index)
      VALUES (?, ?, ?, ?, ?, ?)
  `)
  .bind(
    groupRow.id,
    groupRow.project_id,
    groupRow.name,
    groupRow.collapsed,
    groupRow.start_index,
    groupRow.end_index,
  )
  .run();

  const inserted = await db.prepare(`
  SELECT * FROM layerGroup WHERE project_id = ?
`)
.bind(group.projectId)
.all();
}

export async function GetGroupsFromProjectId(db: D1Database, projectId: string): Promise<GroupEntity[]> {
  const results = await db.prepare(`
    SELECT * FROM layerGroup
    WHERE project_id = ?
  `)
  .bind(
    projectId
  )
  .all<GroupRow>()

  return results.results.map((row) => groupMapper.fromRow(row))
}

export async function PushGroupIndexesDown(db: D1Database, projectId: string, index: number): Promise<void> {
  await db
    .prepare(`
      UPDATE layerGroup
      SET
        start_index = CASE
          WHEN start_index >= ? THEN start_index + 1
          ELSE start_index
        END,
        end_index = CASE
          WHEN end_index >= ? THEN end_index + 1
          ELSE end_index
        END
      WHERE project_id = ?
    `)
    .bind(index, index, projectId)
    .run();
}

export function UpdateGroupStartOrderStatement(db: D1Database, id: string, index: number) : D1PreparedStatement {
  return db
    .prepare(`
      UPDATE layerGroup
      SET start_index = ?
      WHERE id = ?
    `)
    .bind(index, id)
}

export function UpdateGroupEndOrderStatement(db: D1Database, id: string, index: number) : D1PreparedStatement {
  return db
    .prepare(`
      UPDATE layerGroup
      SET end_index = ?
      WHERE id = ?
    `)
    .bind(index, id)
}

export async function GetGroupFromGroupId(db: D1Database, id: string): Promise<GroupEntity | null> {
  const response = await db
    .prepare(`
      SELECT * FROM layerGroup 
      WHERE id = ?
    `)
    .bind(id)
    .first<GroupRow>()

  return response ? groupMapper.fromRow(response) : null;
}

export async function GetGroupsFromIndexRange(db: D1Database, projectId: string, startIndex: number, endIndex: number): Promise<GroupEntity[]> {
  const response = await db
    .prepare(`
        SELECT * FROM layerGroup 
        WHERE start_index >= ?
        AND end_index <= ?
        AND project_id = ?
    `)
    .bind(startIndex, endIndex, projectId)
    .all<GroupRow>()

  return response.results.map((gr) => groupMapper.fromRow(gr))
}

export async function DeleteGroup(db: D1Database, id: string): Promise<void> {
  await db
    .prepare(`
      DELETE FROM layerGroup
      WHERE id = ?
    `)
    .bind(id)
    .run();
}

export async function UpdateCollapseStatement(db: D1Database, id: string, collapsed: boolean): Promise<D1PreparedStatement> {
  return db
    .prepare(`
      UPDATE layerGroup
      SET collapsed = ?
      WHERE id = ?
    `)
    .bind(collapsed ? 1 : 0, id)
}

export async function UpdateGroupNameStatement(db: D1Database, id: string, name: string): Promise<D1PreparedStatement> {
  return db 
    .prepare(`
      UPDATE layerGroup
      SET name = ?
      WHERE id = ?
    `)
    .bind(name, id)
}