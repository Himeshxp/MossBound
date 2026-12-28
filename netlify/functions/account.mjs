import { getStore } from "@netlify/blobs";
import { handle } from "../../server/account.mjs";
export default req=>handle(req, undefined, getStore, "https://stompwood.netlify.app");
