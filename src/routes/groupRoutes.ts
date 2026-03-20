import { Hono } from "hono";
import { authMiddleware } from "../middlewares/authMiddleware";
import { addGroupHandler } from "../handlers/group/addGroupHandler";

const groupRoutes = new Hono();

groupRoutes.post('/create', authMiddleware, addGroupHandler);

export default groupRoutes;