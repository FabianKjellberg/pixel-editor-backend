import { Context } from "hono";
import { queries } from "../../queries";

type Order = {
  id: string;
  type: 'layer' | 'group-start' | 'group-end';
  index: number;
}

type UpdateOrderRequestBody = {
  projectId: string,
  order: Order[]
}

export const updateOrderHandler = async (c: Context) => {
  try {
    const db = c.env.DB;
    const userId = await c.get("userId");
    const body = await c.req.json<UpdateOrderRequestBody>();

    const project = await queries.project.GetProjectFromProjectId(db, userId, body.projectId)

    if (!project) return c.json({message: 'unable to find project'}, 404)

    const batchStatements = 
      body.order.map((o) => {
        switch(o.type) {
          case 'layer':
            return queries.layer.UpdateLayerOrderStatement(db, o.id, o.index);
          case 'group-start':
            return queries.group.UpdateGroupStartOrderStatement(db, o.id, o.index);
          case 'group-end': 
            return queries.group.UpdateGroupEndOrderStatement(db, o.id, o.index);
        }
      })

    if(batchStatements.length === 0) return c.json({message: "nothing to order"}, 200);

    await db.batch(batchStatements);

    return c.json({message: "updated order successfully"}, 200);
  }
  catch (error) {
    console.error('Error updating order:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
}