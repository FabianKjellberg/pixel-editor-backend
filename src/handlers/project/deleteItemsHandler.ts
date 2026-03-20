import { Context } from "hono"
import { queries } from "../../queries";
import { GroupEntity } from "../../models/Group";
import { makeObjectUrl, makeSigner } from "../../util/blobUtil";
import { LayerEntity } from "../../models/Layer";
import { D1Database } from "@cloudflare/workers-types";

type DeleteItemRequestBody = {
  ids: string[], 
  shouldPreview: boolean
  projectId: string,
}

type DeleteItemsResponseBody = {
  previewUrl: string,
}

export const deleteItemsHandler = async (c:Context) => {
  try {
    const db = c.env.DB;
    const userId = await c.get("userId");
    const body = await c.req.json<DeleteItemRequestBody>();

    const project = await queries.project.GetProjectFromProjectId(db, userId, body.projectId)

    if(!project) {
      return c.json({message: "one or more items not found"}, 404);
    }

    await Promise.all(
      body.ids.map(async (id) => {
        const layer = await queries.layer.GetLayerFromLayerId(db, id);

        if(layer){
          await deleteLayer(layer, c, db);
        }else {
          const group: GroupEntity | null = await queries.group.GetGroupFromGroupId(db, id);

          if (group){
            await deleteGroup(group, c, db, project.id);
          }
        }
      })
    )

    let signedPreviewUlr = "";

    if (body.shouldPreview){
      const signer = makeSigner(c.env);

      const expiration = 60 * 2 // 2min;

      const previewUrl = makeObjectUrl(c.env, project.previewKey ?? "", expiration)

      const signedPreview = await signer.sign(
        new Request(previewUrl, {
          method: "PUT",
          headers: { "Content-Type": "image/webp" },
        }),
        { aws: { signQuery: true } },
      );

      signedPreviewUlr = signedPreview.url;
    }

    const responseBody: DeleteItemsResponseBody = {
      previewUrl: signedPreviewUlr
    }
     
    return c.json(responseBody, 200);

  } catch (error) {
    console.error('Error deleting items:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
} 

const deleteLayer = async (layer: LayerEntity, c: Context, db: D1Database) => {
  await c.env.BLOB.delete(layer.blobKey)

  await queries.layer.DeleteLayerFromId(db, layer.id);
}

const deleteGroup = async (group: GroupEntity, c: Context, db: D1Database, projectId: string) => {
  const layers: LayerEntity[] = await queries.layer.GetLayersFromIndexRange(db, projectId, group.startIndex, group.endIndex);

  console.log(layers, projectId, group.startIndex, group.endIndex)

  await Promise.all(layers.map(async (layer) => {
    await deleteLayer(layer, c, db);
  }))

  const groups: GroupEntity[] = await queries.group.GetGroupsFromIndexRange(db, projectId, group.startIndex, group.endIndex);

  await Promise.all(groups.map(async (group) => {
    await queries.group.DeleteGroup(db, group.id);
  }))
}

