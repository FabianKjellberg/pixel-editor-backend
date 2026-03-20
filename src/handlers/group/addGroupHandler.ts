import { Context } from 'hono'
import { queries } from '../../queries';
import { GroupEntity } from '../../models/Group';

type AddGroupRequestBody = {
  projectId: string,
  id: string,
  collapsed: boolean,
  name: string,
  startIndex: number,
  endIndex: number,
}

export const addGroupHandler = async (c: Context) => {
  try {
    const db = c.env.DB;
    const userId = await c.get("userId");
    const body = await c.req.json<AddGroupRequestBody>();

    const project = await queries.project.GetProjectFromProjectId(db, userId, body.projectId);

    if (!project) return c.json({message: "not found"}, 404)

    const group: GroupEntity = {
      type: 'group',
      id: body.id,
      collapsed: body.collapsed,
      name: body.name,
      startIndex: body.startIndex,
      endIndex: body.endIndex,
      projectId: project.id,
    }

    await queries.group.CreateGroup(db, group)

    queries.layer.PushLayerIndexesDown(db, project.id, body.startIndex);
    queries.layer.PushLayerIndexesDown(db, project.id, body.endIndex);
    queries.group.PushGroupIndexesDown(db, project.id, body.startIndex);
    queries.group.PushGroupIndexesDown(db, project.id, body.endIndex);

    return c.json({message: "successfully added group"},200)
  }
  catch (error) {
    console.error('error adding group:', error)
    return c.json({error: 'internal server error'}, 500);
  }
}
