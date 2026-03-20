import { Context } from 'hono'
import { queries } from '../../queries';
import { D1PreparedStatement } from '@cloudflare/workers-types';

export type MetaChangeName = {
  type: 'name';
  name: string;
  id: string;
};

export type MetaChangeVisible = {
  type: 'visible';
  visible: boolean;
  id: string;
};

export type MetaChangeCollapse = {
  type: 'collapse';
  collapsed: boolean;
  id: string;
};

export type MetaChangeOpacity = {
  type: 'opacity';
  opacity: number;
  id: string;
};

export type MetaChangeValue =
  | MetaChangeName
  | MetaChangeVisible
  | MetaChangeCollapse
  | MetaChangeOpacity;

type UpdateMetadataRequestBody = {
  changes: MetaChangeValue[], 
  projectId: string
}

type UpdateMetadataResponseBody = {

}

export const updateMetadataHandler = async (c: Context) => {
  try {
    const db = c.env.DB;
    const userId = await c.get('userId');
    const body = await c.req.json<UpdateMetadataRequestBody>();

    const project = await queries.project.GetProjectFromProjectId(db, userId, body.projectId);

    if(!project) {
      return c.json({message: 'not found'}, 404);
    }

    const statements: D1PreparedStatement[] = 
      await Promise.all(body.changes.map( async (change) => {
        switch(change.type){
          case 'collapse':
            return queries.group.UpdateCollapseStatement(db, change.id, change.collapsed);
          case 'name':
            const isLayer = await queries.layer.EnsureLayerExist(db, change.id);

          return isLayer
            ? queries.layer.UpdateLayerNameStatement(db, change.id, change.name)
            : queries.group.UpdateGroupNameStatement(db, change.id, change.name);
          case 'opacity':
            return queries.layer.UpdateOpacityStatement(db, change.id, change.opacity)
          case 'visible':
            return queries.layer.UpdateVisibleStatement(db, change.id, change.visible)
        }
    }))

    await db.batch(statements)

    return c.json({message: 'successfully update metadata'}, 200);

  } catch (error) {
    console.error('error updating metadata:', error)
    return c.json({error: 'internal server error'}, 500);
  }  
}