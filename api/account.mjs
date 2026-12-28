import {handle} from "../server/account.mjs";
import {accountStore} from "../server/storage.mjs";
import config from "../account-config.js";

export default {
  fetch(request) {
    const host=process.env.VERCEL_PROJECT_PRODUCTION_URL;
    return handle(request, undefined, accountStore, host ? "https://"+host : config.production);
  }
};
