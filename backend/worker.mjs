import { httpServerHandler } from "cloudflare:node";
import app from "./index.js";

app.listen(5000);
export default httpServerHandler({ port: 5000 });