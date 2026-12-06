import { httpServerHandler } from "cloudflare:node";
import { env } from "cloudflare:workers";
import app from "./index.js";

globalThis.__cfEnv = env;

app.listen(5000);
export default httpServerHandler({ port: 5000 });
