import { Context } from "hono";
import { queries } from "../../queries";
import { LayerEntity } from "../../models/Layer";
import { makeObjectUrl, makeSigner } from "../../util/blobUtil";
import { GroupEntity, LayerTreeItemEntity } from "../../models/Group";

type ProjectRequestBody = {
  id: string;
  name: string;
  width: number;
  height: number;
};

type LayerTreeItemBody = LayerRequestBody | GroupStartBody | GroupEndBody

type LayerRequestBody = {
  type: 'layer'
  id: string;
  name: string;
  width: number;
  height: number;
  x: number;
  y: number;
  zIndex: number;
  length: number;
  visible: boolean;
  opacity: number;
};

type GroupStartBody = {
  type: 'group-start';
  id: string;
  zIndex: number;
  name: string;
  collapsed: boolean;
}

type GroupEndBody = {
  type: 'group-end';
  id: string;
  zIndex: number;
}

type CreateProjectRequestBody = {
  project: ProjectRequestBody;
  layers: LayerTreeItemBody[];
};

export const createProjectHandler = async (c: Context) => {
  try {
    const db = c.env.DB;
    const userId = await c.get("userId");

    const body = await c.req.json<CreateProjectRequestBody>();

    // ensure project isnt already created
    const projAlreadyExists: boolean = await queries.project.EnsureProjectExist(
      db,
      body.project.id,
      userId,
    );

    if (projAlreadyExists) {
      return c.json("project already exists", 409);
    }

    //mapping
    const previewExt: string = "webp";
    const previewKey: string = `users/${userId}/projects/${body.project.id}/preview.${previewExt}`;
    const layerExt: string = "bin";

    const layers: LayerEntity[] = [];
    const groups: GroupEntity[] = [];

    for(let i : number = 0; i < body.layers.length; i++) {
      const item = body.layers[i];
      
      switch(item.type) {
        case 'layer':
          const layerKey = `users/${userId}/projects/${body.project.id}/layers/${item.id}.${layerExt}`;
          const layer: LayerEntity = {
            type: 'layer',
            id: item.id,
            blobKey: layerKey,
            projectId: body.project.id,
            name: item.name,
            width: item.width,
            height: item.height,
            x: item.x,
            y: item.y,
            length: item.length,
            zIndex: item.zIndex,
            opacity: item.opacity,
            visible: item.visible
          }
          
          layers.push(layer)
          break;
        case 'group-start': 
          const group : GroupEntity = {
            type: 'group',
            id: item.id,
            projectId: body.project.id,
            name: item.name,
            startIndex: item.zIndex,
            collapsed: item.collapsed,
            endIndex: -1,
          } 

          groups.push(group)
          break;

        case 'group-end':
          const originalGroup = groups.find(g => g.id === item.id);

          if(originalGroup) {
            originalGroup.endIndex = item.zIndex;
          }
        break;
      }
    }    

    //sign preview
    const signer = makeSigner(c.env);
    const expiration = 60 * 2; //2 min
    const previewUrl = makeObjectUrl(c.env, previewKey, expiration);

    const signedPreview = await signer.sign(
      new Request(previewUrl, {
        method: "PUT",
        headers: { "Content-Type": "image/webp" },
      }),
      { aws: { signQuery: true } },
    );

    const layerSigned = await Promise.all(
      layers.map(async (layer) => {
        const url = makeObjectUrl(c.env, layer.blobKey, expiration);

        const signedReq = await signer.sign(
          new Request(url, {
            method: "PUT",
            headers: { "Content-Type": "application/octet-stream" },
          }),
          { aws: { signQuery: true } },
        );

        return {
          layerId: layer.id,
          key: layer.blobKey,
          uploadUrl: signedReq.url,
          headers: { "Content-Type": "application/octet-stream" },
        };
      }),
    );

    layerSigned.filter((layer) => layer !== undefined)

    //upload to tables
    const preparedBatchStatement = [
      queries.project.CreateProjectStatement(db, {
        id: body.project.id,
        userId: userId,
        name: body.project.name,
        previewKey: previewKey,
        width: body.project.width,
        height: body.project.height,
      }),
      ...layers.map((layer) => queries.layer.CreateLayerStatement(db, layer)),
      ...groups.map((group) => queries.group.CreateGroupStatement(db, group))
    ];

    await db.batch(preparedBatchStatement);

    return c.json(
      {
        projectId: body.project.id,
        preview: {
          key: previewKey,
          uploadUrl: signedPreview.url,
          headers: { "Content-Type": "image/webp" },
        },
        layers: layerSigned,
        expiration: expiration,
      },
      200,
    );
  } catch (error) {
    console.error("Error creating project:", error);
    return c.json({ error: "Internal server error" }, 500);
  }
};
